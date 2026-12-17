# SmartAttendTest

A PHP and MySQL web app for managing university attendance with QR codes. Teachers generate a QR code for a session. Students scan it to mark attendance. The app also covers assignments, lecture materials, notices, and analytics.

## Features

**Login.** One login page for students, teachers and management (`main/login/login.php`).

**Teacher** (`main/Teacher/`)
- Generate a session QR code that records time, location (latitude and longitude) and subject
- Upload assignments and lecture materials
- View student submissions
- Session attendance analysis

**Student** (`main/Student/`)
- Scan a QR code to mark attendance (`qr-scanner.html`, `process-qr-scan.php`)
- Download lecture materials, view and submit assignments
- Notice board, profile and personal analysis

**Management** (`main/Management/`)
- Add and manage students, teachers, modules and labs
- Post notices
- Attendance, module attendance and marks analysis
- Bulk email to students

## Tech stack

PHP, MySQL (through `mysqli`), HTML/CSS/JavaScript, [PHPMailer](https://github.com/PHPMailer/PHPMailer) for email, and [PHP QR Code](http://phpqrcode.sourceforge.net/) for QR generation. Both libraries are bundled in `main/`.

## Setup

1. Install a PHP and MySQL stack such as XAMPP or WAMP.
2. Copy the `main` folder into your web root, for example `htdocs/SmartAttendTest/main`.
3. Create a database named `smartattendtest` and import `new database` (a SQL dump) into it. It contains the table definitions only, with no data.
4. Check the database settings in `main/db.php`. The default is host `localhost`, user `root`, empty password. Several pages under `main/Management/` also set their own connection details at the top of the file, so update them as well if yours differ.
5. Set SMTP credentials as environment variables for the email features:

   | Variable | Value |
   |---|---|
   | `SMTP_USERNAME` | Gmail address used to send mail |
   | `SMTP_PASSWORD` | A Gmail app password |

6. Make `main/qrcodes/`, `main/Student/submissions/`, `main/Teacher/lecture_materials/`, `main/Teacher/uploads/` and `main/Management/notices/` writable by the web server. They are empty in the repository, and uploaded files are git-ignored.
7. Open `http://localhost/SmartAttendTest/main/login/login.php`.

The database dump has no users. Insert a management user into the `management` table to log in the first time.

## Project layout

```
main/
  db.php               shared database connection
  login/               login for all roles
  Management/          admin pages and analytics
  Teacher/             teacher dashboard, QR generation, uploads
  Student/             student dashboard, QR scanning, submissions
  phpmailer/, phpqrcode/   bundled libraries
new database           MySQL schema dump
5.9.2024               early design notes
```

## Security notes

This is a coursework prototype. Before any real deployment:
- Passwords are compared in the SQL query (`WHERE Username = ? AND Password = ?`). Hash them with `password_hash()` and verify them with `password_verify()`.
- Use a dedicated MySQL user with a password instead of `root` with no password.
- The attendance location check runs on data sent by the browser, so it can be spoofed.
