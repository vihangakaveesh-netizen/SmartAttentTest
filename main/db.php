<?php
// Database credentials
$host = getenv('DB_HOST') !== false ? getenv('DB_HOST') : 'localhost';
$db_name = getenv('DB_NAME') !== false ? getenv('DB_NAME') : 'smartattendtest';
$username = getenv('DB_USER') !== false ? getenv('DB_USER') : 'root';
$password = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';

// Create a connection to the MySQL database using MySQLi
$conn = new mysqli($host, $username, $password, $db_name);

// Check connection
if ($conn->connect_error) {
    die("Connection failed: " . $conn->connect_error);
}

// Connection was successful
// echo "Connected successfully";
?>
