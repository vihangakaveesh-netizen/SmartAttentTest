<?php
if (!function_exists('getDbConnection')) {
    function getDbConnection(): mysqli
    {
        $host = getenv('DB_HOST') !== false ? getenv('DB_HOST') : 'localhost';
        $port = getenv('DB_PORT') !== false ? (int) getenv('DB_PORT') : 3306;
        $dbName = getenv('DB_NAME') !== false ? getenv('DB_NAME') : 'smartattendtest';
        $username = getenv('DB_USER') !== false ? getenv('DB_USER') : 'root';
        $password = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';
        $useSsl = strtolower((string) getenv('DB_SSL')) === 'true';

        $conn = mysqli_init();
        if ($conn === false) {
            die('Database initialization failed.');
        }

        $flags = 0;
        if ($useSsl) {
            $conn->ssl_set(null, null, null, null, null);
            $flags = MYSQLI_CLIENT_SSL;
        }

        if (!$conn->real_connect($host, $username, $password, $dbName, $port, null, $flags)) {
            die('Connection failed: ' . $conn->connect_error);
        }

        return $conn;
    }
}

$conn = getDbConnection();
?>
