<?php
require "database.php";
require "availability.php";

if ($action === "search") {
    [$start, $end] = rentalDates();
    respond(availableCars($start, $end));
}
requireRole("Admin");
if ($action === "list") {
    respond(query("SELECT * FROM fleet ORDER BY id DESC")->fetchAll());
}

$database->beginTransaction();
if ($action === "add") {
    if (field("daily_rate") <= 0 || field("seats") < 1) {
        reject("Check price and seats.");
    }
    query(
        'INSERT INTO cars(office_id,plate,brand,model,model_year,body_type,transmission,fuel,seats,color,daily_rate)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        [
            field("office_id"),
            field("plate"),
            field("brand"),
            field("model"),
            field("model_year"),
            field("body_type"),
            field("transmission"),
            field("fuel"),
            field("seats"),
            field("color"),
            field("daily_rate"),
        ],
    );
    recordStatus($database->lastInsertId(), "Active");
} elseif ($action === "status") {
    $carId = field("car_id");
    query("SELECT id FROM cars WHERE id=? FOR UPDATE", [$carId]);
    $status = field("status");
    if (!in_array($status, ["Active", "Out of service"])) {
        reject("Use pickup to rent a car.");
    }
    $openTrip = query(
        "SELECT id FROM reservations WHERE car_id=? AND
        (state='Picked up' OR (state='Reserved' AND end_date>CURDATE()))",
        [$carId],
    )->fetch();
    if ($openTrip) {
        reject("Finish or cancel open reservations first.");
    }
    recordStatus($carId, $status);
} else {
    reject("Unknown action.");
}
$database->commit();
respond(true);
