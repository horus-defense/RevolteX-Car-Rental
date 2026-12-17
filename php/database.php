<?php
session_start();
header("Content-Type: application/json; charset=utf-8");
ini_set("display_errors", "0");

function respond($data)
{
    echo json_encode($data);
    exit();
}
function reject($message)
{
    throw new DomainException($message);
}
set_exception_handler(function ($error) {
    global $database;
    if (isset($database) && $database->inTransaction()) {
        $database->rollBack();
    }
    $message = "Could not complete the operation. Check the database setup.";
    if ($error instanceof DomainException) {
        $message = $error->getMessage();
    } else {
        error_log($error->getMessage());
    }
    if ($error->getCode() == 23000) {
        $message = "Duplicate email, plate or payment, or invalid reference.";
    }
    http_response_code(400);
    respond(["error" => $message]);
});

$database = new PDO(
    "mysql:host=127.0.0.1;dbname=revoltex_rental;charset=utf8mb4",
    "root",
    "",
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ],
);

function query($sql, $parameters = [])
{
    global $database;
    $statement = $database->prepare($sql);
    $statement->execute($parameters);
    return $statement;
}
function field($name)
{
    $value = trim($_POST[$name] ?? "");
    if ($value === "") {
        reject("Please fill in " . $name);
    }
    return $value;
}
function requireRole($role)
{
    if (($_SESSION["user"]["role"] ?? "") !== $role) {
        reject("Please sign in as " . $role);
    }
}
$today = query("SELECT CURDATE()")->fetchColumn();
$action = $_POST["action"] ?? "";
