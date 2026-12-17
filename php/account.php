<?php
require "database.php";

if ($action === "session") {
    $admin = ($_SESSION["user"]["role"] ?? "") === "Admin";
    respond([
        "user" => $_SESSION["user"] ?? null,
        "today" => $today,
        "offices" => query("SELECT * FROM offices")->fetchAll(),
        "customers" => $admin
            ? query(
                "SELECT id,full_name,email FROM users WHERE role='Customer' ORDER BY full_name",
            )->fetchAll()
            : [],
    ]);
}
if ($action === "logout") {
    session_destroy();
    respond(true);
}
if (!in_array($action, ["login", "register"])) {
    reject("Unknown action.");
}
$email = field("email");
$password = $_POST["password"] ?? "";
if ($action === "register") {
    if (strlen($password) < 6 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        reject("Check email and password.");
    }
    query(
        "INSERT INTO users(full_name,email,phone,country,password_hash) VALUES(?,?,?,?,?)",
        [
            field("full_name"),
            $email,
            field("phone"),
            field("country"),
            password_hash($password, PASSWORD_DEFAULT),
        ],
    );
}
$user = query(
    "SELECT id,full_name,role,password_hash FROM users WHERE email=?",
    [$email],
)->fetch();
if (!$user || !password_verify($password, $user["password_hash"])) {
    reject("Incorrect email or password.");
}
unset($user["password_hash"]);
session_regenerate_id(true);
$_SESSION["user"] = $user;
respond(true);
