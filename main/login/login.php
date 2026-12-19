<?php
session_start();
include '../db.php';
include '../security.php';
sendSecurityHeaders();

// Initialize error message
$error_message = "";

// Check if form is submitted
if ($_SERVER["REQUEST_METHOD"] === "POST" && !verify_csrf()) {
    http_response_code(400);
    $error_message = "Your session expired or the form was tampered with. Please try again.";
} elseif ($_SERVER["REQUEST_METHOD"] === "POST") {
    // Collect user credentials
    $username = is_string($_POST['username'] ?? null) ? $_POST['username'] : '';
    $password = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';

    // Check student credentials
    $query = "SELECT StudentID, FirstName, LastName, Password FROM students WHERE Username = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("s", $username);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $row = $result->fetch_assoc();
        if (verifyPasswordCompatible($password, $row['Password'])) {
            if (needsLegacyUpgrade($row['Password'])) {
                $newHash = password_hash($password, PASSWORD_BCRYPT);
                $up = $conn->prepare("UPDATE students SET Password = ? WHERE StudentID = ?");
                $up->bind_param("si", $newHash, $row['StudentID']);
                $up->execute();
            }
            session_regenerate_id(true);
            $_SESSION['role'] = 'student';
            $_SESSION['student_id'] = $row['StudentID'];
            $_SESSION['name'] = $row['FirstName'] . ' ' . $row['LastName'];
            header("Location: ../Student/studentDashboard.php");
            exit();
        }
    }

    // Check teacher credentials
    $query = "SELECT TeacherID, FirstName, LastName, Password FROM teachers WHERE Username = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("s", $username);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $row = $result->fetch_assoc();
        if (verifyPasswordCompatible($password, $row['Password'])) {
            if (needsLegacyUpgrade($row['Password'])) {
                $newHash = password_hash($password, PASSWORD_BCRYPT);
                $up = $conn->prepare("UPDATE teachers SET Password = ? WHERE TeacherID = ?");
                $up->bind_param("si", $newHash, $row['TeacherID']);
                $up->execute();
            }
            session_regenerate_id(true);
            $_SESSION['role'] = 'teacher';
            $_SESSION['teacher_id'] = $row['TeacherID'];
            $_SESSION['name'] = $row['FirstName'] . ' ' . $row['LastName'];
            header("Location: ../Teacher/teacherDashboard.php");
            exit();
        }
    }

    // Check management credentials
    $query = "SELECT ManagementID, FirstName, LastName, Password FROM management WHERE Username = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("s", $username);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        $row = $result->fetch_assoc();
        if (verifyPasswordCompatible($password, $row['Password'])) {
            if (needsLegacyUpgrade($row['Password'])) {
                $newHash = password_hash($password, PASSWORD_BCRYPT);
                $up = $conn->prepare("UPDATE management SET Password = ? WHERE ManagementID = ?");
                $up->bind_param("si", $newHash, $row['ManagementID']);
                $up->execute();
            }
            session_regenerate_id(true);
            $_SESSION['role'] = 'management';
            $_SESSION['management_id'] = $row['ManagementID'];
            $_SESSION['name'] = $row['FirstName'] . ' ' . $row['LastName'];
            header("Location: ../Management/managementDashboard.php");
            exit();
        }
    }
    $error_message = "Invalid username or password. Please try again.";
}

$csrf = csrf_token();
$username_value = ($_SERVER["REQUEST_METHOD"] === "POST" && is_string($_POST['username'] ?? null)) ? $_POST['username'] : '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
   <meta charset="UTF-8">
   <meta http-equiv="X-UA-Compatible" content="IE=edge">
   <meta name="viewport" content="width=device-width, initial-scale=1.0">
   <title>Login | SmartAttend</title>
   <style>
*, *::before, *::after { box-sizing: border-box; }

body {
    margin: 0;
    padding: 24px 16px;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
    background: linear-gradient(135deg, #74ebd5 0%, #ACB6E5 100%);
    min-height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    color: #1f2937;
}

.form-container {
    background: #fff;
    padding: 32px 28px;
    border-radius: 16px;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.12);
    width: 100%;
    max-width: 420px;
    text-align: center;
}

.brand {
    margin: 0 0 4px;
    font-size: 0.85rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0a72b1;
}

h3 {
    margin: 0 0 20px;
    font-size: 1.6rem;
    color: #111827;
}

label {
    display: block;
    text-align: left;
    font-size: 0.9rem;
    font-weight: 600;
    margin: 14px 0 6px;
}

input[type="text"],
input[type="password"] {
    width: 100%;
    padding: 12px 14px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 1rem;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

input[type="text"]:focus,
input[type="password"]:focus {
    border-color: #4fb8c9;
    box-shadow: 0 0 0 3px rgba(116, 235, 213, 0.35);
    outline: none;
}

input[type="submit"] {
    width: 100%;
    margin-top: 22px;
    padding: 12px 14px;
    background: linear-gradient(135deg, #3fb5a3 0%, #6f7fd6 100%);
    border: none;
    border-radius: 8px;
    font-size: 1.05rem;
    font-weight: 600;
    color: #fff;
    cursor: pointer;
    transition: opacity 0.2s ease;
}

input[type="submit"]:hover { opacity: 0.9; }

.error-message {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    border-radius: 8px;
    padding: 10px 12px;
    margin-bottom: 8px;
    font-size: 0.92rem;
    text-align: left;
}

.security-notice {
    margin-top: 22px;
    padding: 12px 14px;
    background: #f0f9ff;
    border: 1px solid #bae6fd;
    border-radius: 8px;
    font-size: 0.85rem;
    line-height: 1.45;
    color: #075985;
    text-align: left;
}

.security-notice strong { display: block; margin-bottom: 4px; }

@media (max-width: 480px) {
    .form-container { padding: 24px 18px; }
    h3 { font-size: 1.35rem; }
}
   </style>
</head>
<body>

<section class="form-container">

   <form action="login.php" method="post" autocomplete="on">
      <p class="brand">SmartAttend</p>
      <h3>Login Now</h3>

      <?php if ($error_message !== ''): ?>
         <div class="error-message" role="alert"><?php echo htmlspecialchars($error_message, ENT_QUOTES, 'UTF-8'); ?></div>
      <?php endif; ?>

      <input type="hidden" name="csrf_token" value="<?php echo htmlspecialchars($csrf, ENT_QUOTES, 'UTF-8'); ?>">

      <label for="username">Username</label>
      <input type="text" id="username" name="username" required placeholder="Enter your username" class="box" maxlength="50"
             value="<?php echo htmlspecialchars($username_value, ENT_QUOTES, 'UTF-8'); ?>"
             oninput="this.value = this.value.replace(/\s/g, '')">

      <label for="password">Password</label>
      <input type="password" id="password" name="password" required placeholder="Enter your password" class="box" maxlength="50"
             oninput="this.value = this.value.replace(/\s/g, '')">

      <input type="submit" value="Login Now" name="submit" class="btn">
   </form>

   <div class="security-notice">
      <strong>Security upgrades in this build</strong>
      Attendance QR codes are HMAC-SHA256 signed and expire after 120 seconds, so screenshots cannot be reused.
      Passwords are stored with Bcrypt; legacy accounts are re-hashed automatically on next login.
      This form is protected by a per-session CSRF token.
   </div>

</section>

</body>
</html>
