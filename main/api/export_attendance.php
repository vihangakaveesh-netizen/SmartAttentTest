<?php
session_start();
require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../security.php';
sendSecurityHeaders();

if (!isset($_SESSION['role']) || !in_array($_SESSION['role'], ['management', 'teacher'], true)) {
    http_response_code(403);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Forbidden: management or teacher session required']);
    exit();
}

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="attendance-export.csv"');

$out = fopen('php://output', 'w');
fputcsv($out, ['AttendanceID', 'StudentID', 'FirstName', 'LastName', 'SessionID', 'ModuleID', 'AttendanceTime']);

$sql = "SELECT a.AttendanceID, a.StudentID, s.FirstName, s.LastName, a.SessionID, se.ModuleID, a.AttendanceTime
        FROM Attendance a
        LEFT JOIN Students s ON a.StudentID = s.StudentID
        LEFT JOIN Sessions se ON a.SessionID = se.SessionID
        ORDER BY a.AttendanceTime DESC";

$result = $conn->query($sql);
if ($result) {
    while ($row = $result->fetch_assoc()) {
        fputcsv($out, [
            $row['AttendanceID'] ?? '',
            $row['StudentID'] ?? '',
            $row['FirstName'] ?? '',
            $row['LastName'] ?? '',
            $row['SessionID'] ?? '',
            $row['ModuleID'] ?? '',
            $row['AttendanceTime'] ?? '',
        ]);
    }
}
fclose($out);
?>
