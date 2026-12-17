<?php
require "database.php";
require "availability.php";

$user = $_SESSION["user"] ?? null;
if (!$user) {
    reject("Sign in first.");
}
if ($action === "list") {
    if ($user["role"] === "Admin") {
        respond(query("SELECT * FROM trips ORDER BY id DESC")->fetchAll());
    }
    respond(
        query("SELECT * FROM trips WHERE customer_id=? ORDER BY id DESC", [
            $user["id"],
        ])->fetchAll(),
    );
}

$database->beginTransaction();
if ($action === "reserve") {
    requireRole("Customer");
    [$start, $end] = rentalDates();
    $carId = field("car_id");
    query("SELECT id FROM cars WHERE id=? FOR UPDATE", [$carId]);
    $car = availableCars($start, $end, $carId)[0] ?? null;
    if (!$car) {
        reject("This car is no longer available for these dates.");
    }
    query(
        'INSERT INTO reservations(customer_id,car_id,start_date,end_date,total)
           VALUES(?,?,?,?,DATEDIFF(?,?)*?)',
        [$user["id"], $carId, $start, $end, $end, $start, $car["daily_rate"]],
    );
} else {
    $reservationId = field("reservation_id");
    $trip = query("SELECT * FROM reservations WHERE id=? FOR UPDATE", [
        $reservationId,
    ])->fetch();
    if (!$trip) {
        reject("Reservation not found.");
    }
    $carId = $trip["car_id"];
    query("SELECT id FROM cars WHERE id=? FOR UPDATE", [$carId]);
    $paid = query("SELECT id FROM payments WHERE reservation_id=?", [
        $reservationId,
    ])->fetch();

    if ($action === "cancel") {
        if (
            $user["role"] === "Customer" &&
            $trip["customer_id"] != $user["id"]
        ) {
            reject("Access denied.");
        }
        if ($trip["state"] !== "Reserved" || $paid) {
            reject("Only unpaid reservations can be cancelled.");
        }
        query("UPDATE reservations SET state='Cancelled' WHERE id=?", [
            $reservationId,
        ]);
    } else {
        requireRole("Admin");
        if ($action === "return" && $trip["state"] === "Picked up") {
            query(
                "UPDATE reservations SET state='Returned', returned_on=CURDATE() WHERE id=?",
                [$reservationId],
            );
            recordStatus($carId, "Active");
        } elseif (
            $trip["state"] === "Reserved" &&
            $trip["start_date"] <= $today &&
            $today < $trip["end_date"]
        ) {
            if ($action === "pay" && !$paid) {
                $method = field("method");
                if (!in_array($method, ["Cash", "Card"])) {
                    reject("Invalid payment method.");
                }
                query(
                    "INSERT INTO payments(reservation_id,amount,method,paid_on) VALUES(?,?,?,CURDATE())",
                    [$reservationId, $trip["total"], $method],
                );
            } elseif ($action === "pickup" && $paid) {
                $status = query("SELECT status FROM fleet WHERE id=?", [
                    $carId,
                ])->fetchColumn();
                if ($status !== "Active") {
                    reject("Car has not been returned yet.");
                }
                query(
                    "UPDATE reservations SET state='Picked up',picked_up_on=CURDATE() WHERE id=?",
                    [$reservationId],
                );
                recordStatus($carId, "Rented");
            } else {
                reject("Check the payment status.");
            }
        } else {
            reject("Check the rental dates and state.");
        }
    }
}
$database->commit();
respond(true);
