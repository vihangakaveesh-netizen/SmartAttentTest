<?php
// generate-qr-code.php
session_start();

// Database connection & security helpers
include '../db.php';
include '../security.php';
require_once __DIR__ . '/../phpqrcode/qrlib.php';
sendSecurityHeaders();

const QR_TTL_SECONDS = 120;

/**
 * Render a QR code PNG for $text and return it as a data: URI.
 * Uses a private temp file so concurrent sessions never overwrite each other.
 */
function qrPngDataUri(string $text): string
{
    $tmp = tempnam(sys_get_temp_dir(), 'qr');
    if ($tmp === false) {
        return '';
    }
    QRcode::png($text, $tmp, QR_ECLEVEL_L, 10);
    $png = file_get_contents($tmp);
    @unlink($tmp);
    return $png === false ? '' : 'data:image/png;base64,' . base64_encode($png);
}

// Ensure the teacher is logged in
if (($_SESSION['role'] ?? '') !== 'teacher') {
    if (($_POST['action'] ?? '') === 'refresh') {
        http_response_code(403);
        header('Content-Type: application/json');
        echo json_encode(['ok' => false, 'error' => 'Access denied. Please sign in again.']);
        exit();
    }
    die("Access Denied");
}

// AJAX: re-sign the QR for an existing session (no new Sessions row is created)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'refresh') {
    header('Content-Type: application/json');
    header('Cache-Control: no-store');

    if (!verify_csrf()) {
        http_response_code(403);
        echo json_encode(['ok' => false, 'error' => 'Invalid CSRF token. Reload the page.']);
        exit();
    }

    $refresh_session_id = filter_var($_POST['session_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $meta = ($refresh_session_id !== false) ? ($_SESSION['qr_sessions'][$refresh_session_id] ?? null) : null;

    if (!is_array($meta)) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Session not found for this teacher.']);
        exit();
    }

    $qr_data = signQrPayload([
        'module_id' => $meta['module_id'],
        'lab_id' => $meta['lab_id'],
        'session_id' => $refresh_session_id,
        'timestamp' => date('Y-m-d H:i:s'),
    ], QR_TTL_SECONDS);

    $dataUri = qrPngDataUri(json_encode($qr_data));
    if ($dataUri === '') {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'Could not render QR code.']);
        exit();
    }

    echo json_encode([
        'ok' => true,
        'image' => $dataUri,
        'expires_in' => max(0, (int) $qr_data['exp'] - time()),
    ]);
    exit();
}

// Get module and lab selections
$module_id = $_POST['module_id'] ?? null;
$lab_id = $_POST['lab_id'] ?? null;
$teacher_id = $_SESSION['teacher_id'];

if (filter_var($module_id, FILTER_VALIDATE_INT) === false || filter_var($lab_id, FILTER_VALIDATE_INT) === false) {
    die("Please select a module and a lab first.");
}

// Fetch the lab's location
$query = "SELECT Latitude, Longitude FROM Labs WHERE LabID = ?";
$stmt = $conn->prepare($query);
$stmt->bind_param("i", $lab_id);
$stmt->execute();
$lab_result = $stmt->get_result()->fetch_assoc();

if (!$lab_result) {
    die("Lab not found.");
}

// Insert session details into the Sessions table
$query = "INSERT INTO Sessions (TeacherID, ModuleID, LabID) VALUES (?, ?, ?)";
$stmt = $conn->prepare($query);
$stmt->bind_param("iii", $teacher_id, $module_id, $lab_id);

if ($stmt->execute()) {
    $session_id = $stmt->insert_id; // Get the newly created SessionID

    // Generate HMAC-signed rotating QR code data (120s TTL)
    $qr_data = signQrPayload([
        'module_id' => $module_id,
        'lab_id' => $lab_id,
        'session_id' => $session_id,
        'timestamp' => date('Y-m-d H:i:s'),
    ], QR_TTL_SECONDS);

    // Log QR data for debugging
    error_log("QR Data for Code: " . json_encode($qr_data));

    // Remember which sessions this teacher owns so the refresh endpoint can re-sign them.
    if (!isset($_SESSION['qr_sessions']) || !is_array($_SESSION['qr_sessions'])) {
        $_SESSION['qr_sessions'] = [];
    }
    $_SESSION['qr_sessions'][$session_id] = ['module_id' => $module_id, 'lab_id' => $lab_id];
    // Keep only the 10 most recent sessions
    $_SESSION['qr_sessions'] = array_slice($_SESSION['qr_sessions'], -10, null, true);

    // Set the path where the QR code will be saved (kept for backwards compatibility)
    $qrCodeFilePath = '../qrcodes/qr-code.png';

    // Generate the QR code image
    QRcode::png(json_encode($qr_data), $qrCodeFilePath, QR_ECLEVEL_L, 10);

    $qr_expires_in = max(0, (int) $qr_data['exp'] - time());
    $csrf = csrf_token();
} else {
    die("Error recording session: " . $stmt->error);
}
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700&display=swap" rel="stylesheet">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generate QR Code</title>
    <style>
        /* General Styling */
        body {
            font-family: 'Roboto', sans-serif;
            background-color: #4CAF50;
            color: #4CAF50;
            margin: 0;
            padding: 20px;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            height: 100vh;
            box-sizing: border-box;
        }

        /* Card Container for QR Code */
        .qr-container {
            background-color: #fff;
            border-radius: 12px;
            box-shadow: 0px 8px 16px rgba(0, 0, 0, 0.1);
            padding: 20px;
            text-align: center;
            max-width: 400px;
            width: 100%;
            margin: 0 auto;
        }

        .qr-container img {
            width: 100%;
            max-width: 250px;
            height: auto;
            margin-bottom: 20px;
        }

        .qr-container h1 {
            font-size: 1.5rem;
            margin-bottom: 10px;
            color: #0a72b1;
        }

        .qr-container p {
            font-size: 1rem;
            color: #666;
            margin-bottom: 20px;
        }

        /* Button Styles */
        .qr-container button {
            background-color: #0a72b1;
            color: #fff;
            border: none;
            border-radius: 8px;
            padding: 12px 24px;
            font-size: 1rem;
            cursor: pointer;
            transition: background-color 0.3s ease;
        }

        .qr-container button:hover {
            background-color: #055a88;
        }

        .qr-container button:disabled {
            opacity: 0.6;
            cursor: wait;
        }

        /* Countdown + auto-refresh controls */
        .qr-timer {
            margin: 0 0 8px;
            font-size: 1.1rem;
            font-weight: 700;
            color: #0a72b1;
        }

        .qr-timer.warning { color: #c2410c; }
        .qr-timer.expired { color: #b91c1c; }

        .qr-progress {
            width: 100%;
            height: 8px;
            background: #e5e7eb;
            border-radius: 999px;
            overflow: hidden;
            margin-bottom: 14px;
        }

        .qr-progress-bar {
            height: 100%;
            width: 100%;
            background: #0a72b1;
            transition: width 1s linear, background-color 0.3s ease;
        }

        .qr-controls {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            justify-content: center;
            align-items: center;
            margin-bottom: 14px;
        }

        .qr-toggle {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 0.95rem;
            color: #374151;
            cursor: pointer;
        }

        .qr-container .qr-status {
            min-height: 1.2em;
            font-size: 0.85rem;
            margin: 0 0 12px;
        }

        .qr-status.error { color: #b91c1c; }

        .qr-container img.stale { opacity: 0.35; }

        /* Mobile Responsiveness */
        @media (max-width: 600px) {
            body {
                padding: 10px;
            }

            .qr-container {
                padding: 15px;
            }

            .qr-container h1 {
                font-size: 1.2rem;
            }

            .qr-container p {
                font-size: 0.9rem;
            }

            .qr-container button {
                padding: 10px 20px;
                font-size: 0.9rem;
            }
        }

        /* Sidebar Styling */
        .hamburger {
            font-size: 2rem;
            cursor: pointer;
            margin: 10px;
            position: absolute;
            top: 10px;
            left: 10px;
            z-index: 2000;
        }

        .sidebar {
            position: fixed;
            top: 0;
            left: -100%;
            height: 100%;
            width: 100vw;
            background-color: #4CAF50;
            display: flex;
            justify-content: center;
            align-items: center;
            flex-direction: column;
            transition: left 0.4s ease;
            z-index: 1500;
        }

        .sidebar.active {
            left: 0;
        }

        .nav-links a {
            color: white;
            padding: 20px;
            margin: 10px 0;
            text-decoration: none;
            font-weight: 500;
            font-size: 1.5rem;
            text-align: center;
            width: 100%;
            transition: background 0.3s, padding 0.3s, transform 0.3s ease;
            position: relative;
        }

        .nav-links a::before {
            content: '';
            position: absolute;
            top: 100%;
            left: 0;
            width: 100%;
            height: 3px;
            background: #fff;
            transform: scaleX(0);
            transform-origin: right;
            transition: transform 0.3s ease;
        }

        .nav-links a:hover::before {
            transform: scaleX(1);
            transform-origin: left;
        }

        .nav-links a:hover {
            background-color: #388E3C;
            border-radius: 5px;
            transform: translateY(-5px);
        }
    </style>
</head>
<body>

    <!-- Hamburger Icon -->
    <div class="hamburger">
        <i class="fas fa-bars"></i>
    </div>

    <!-- Sidebar Menu -->
    <div class="sidebar">
        <div class="nav-links">
            <a href="teacher_profile.php">Profile</a><br><br><br><br><br>
            <a href="Teacher-qr-generator.php">QR Code</a><br><br><br><br><br>
            <a href="Assignments-upload.php">Upload Assignments</a><br><br><br><br><br>
            <a href="sessionAnalysis.php">Session Analysis</a><br><br><br><br><br>
            <a href="lecture_material_upload.php">Lecture Materials</a><br><br><br><br><br>
            <a href="../login/login.php">Logout</a>
        </div>
    </div>

    <!-- QR Code Display Section -->
    <div class="qr-container">
        <h1>Session QR Code</h1>
        <img id="qrImage"
             src="<?php echo htmlspecialchars($qrCodeFilePath . '?v=' . time(), ENT_QUOTES, 'UTF-8'); ?>"
             alt="Attendance QR Code" />

        <p class="qr-timer" id="qrTimer" aria-live="polite">Expires in <span id="qrSeconds"><?php echo (int) $qr_expires_in; ?></span>s</p>
        <div class="qr-progress" aria-hidden="true"><div class="qr-progress-bar" id="qrProgress"></div></div>

        <div class="qr-controls">
            <label class="qr-toggle">
                <input type="checkbox" id="autoRefresh" checked>
                Auto-refresh QR
            </label>
            <button type="button" id="refreshNow">Refresh QR now</button>
        </div>

        <p class="qr-status" id="qrStatus"></p>
        <p>Session recorded successfully! The signed QR is valid for <?php echo (int) QR_TTL_SECONDS; ?> seconds.</p>
        <button type="button" onclick="window.location.href='teacherDashboard.php'">Back to Dashboard</button>
    </div>

    <!-- Script to toggle sidebar -->
    <script>
        const hamburger = document.querySelector('.hamburger');
        const sidebar = document.querySelector('.sidebar');

        hamburger.addEventListener('click', function() {
            sidebar.classList.toggle('active');
        });
    </script>

    <!-- Live countdown + auto-refresh for the HMAC-signed rotating QR -->
    <script>
        (function () {
            const TTL = <?php echo (int) QR_TTL_SECONDS; ?>;
            const REFRESH_BEFORE = 10; // seconds before expiry to fetch a new QR
            const SESSION_ID = <?php echo (int) $session_id; ?>;
            const CSRF_TOKEN = <?php echo json_encode($csrf, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>;

            const img = document.getElementById('qrImage');
            const timerEl = document.getElementById('qrTimer');
            const secondsEl = document.getElementById('qrSeconds');
            const progressEl = document.getElementById('qrProgress');
            const autoToggle = document.getElementById('autoRefresh');
            const refreshBtn = document.getElementById('refreshNow');
            const statusEl = document.getElementById('qrStatus');

            let expiresAt = Date.now() + <?php echo (int) $qr_expires_in; ?> * 1000;
            let refreshing = false;
            let failures = 0;

            function setStatus(message, isError) {
                statusEl.textContent = message;
                statusEl.classList.toggle('error', !!isError);
            }

            function render() {
                const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
                secondsEl.textContent = String(remaining);
                progressEl.style.width = Math.min(100, (remaining / TTL) * 100) + '%';

                timerEl.classList.toggle('warning', remaining > 0 && remaining <= 20);
                timerEl.classList.toggle('expired', remaining === 0);
                progressEl.style.backgroundColor = remaining === 0 ? '#b91c1c' : (remaining <= 20 ? '#c2410c' : '#0a72b1');
                img.classList.toggle('stale', remaining === 0);

                if (remaining === 0) {
                    timerEl.firstChild.textContent = 'Expired ';
                } else {
                    timerEl.firstChild.textContent = 'Expires in ';
                }
                return remaining;
            }

            async function refreshQr() {
                if (refreshing) return;
                refreshing = true;
                refreshBtn.disabled = true;
                setStatus('Refreshing QR...', false);

                try {
                    const body = new URLSearchParams();
                    body.set('action', 'refresh');
                    body.set('session_id', String(SESSION_ID));
                    body.set('csrf_token', CSRF_TOKEN);

                    const res = await fetch(window.location.pathname, {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: { 'X-CSRF-Token': CSRF_TOKEN },
                        body: body
                    });
                    const data = await res.json();
                    if (!res.ok || !data.ok) {
                        throw new Error(data && data.error ? data.error : 'Refresh failed (' + res.status + ')');
                    }

                    img.src = data.image;
                    expiresAt = Date.now() + Number(data.expires_in) * 1000;
                    failures = 0;
                    setStatus('New signed QR issued at ' + new Date().toLocaleTimeString() + '.', false);
                } catch (err) {
                    failures += 1;
                    setStatus(err && err.message ? err.message : 'Could not refresh QR.', true);
                } finally {
                    refreshing = false;
                    refreshBtn.disabled = false;
                    render();
                }
            }

            refreshBtn.addEventListener('click', refreshQr);

            autoToggle.addEventListener('change', function () {
                failures = 0;
                setStatus(autoToggle.checked ? 'Auto-refresh on.' : 'Auto-refresh off. The QR will expire.', false);
            });

            render();
            setInterval(function () {
                const remaining = render();
                // Stop auto-retrying after 3 consecutive failures to avoid hammering the server.
                if (autoToggle.checked && remaining <= REFRESH_BEFORE && failures < 3) {
                    refreshQr();
                }
            }, 1000);
        })();
    </script>

</body>
</html>
