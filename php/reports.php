<?php
require "database.php";
requireRole("Admin");

if ($action === "customer") {
    respond(
        query(
            'SELECT full_name,email,phone,country,customer_id,id AS reservation,brand,model,plate,
        start_date,end_date,state,total,method FROM trips WHERE customer_id=? ORDER BY start_date DESC',
            [field("customer_id")],
        )->fetchAll(),
    );
}
if ($action === "status") {
    $day = field("day");
    if ($day > $today) {
        reject("Choose today or an earlier date.");
    }
    respond(
        query(
            "SELECT plate,brand,model,location,
        COALESCE((SELECT status FROM car_history WHERE car_id=fleet.id AND changed_on<=?
            ORDER BY changed_on DESC,id DESC LIMIT 1),'Not registered') AS closing_status
        FROM fleet ORDER BY plate",
            [$day],
        )->fetchAll(),
    );
}
$start = field("from");
$end = field("to");
if ($end < $start) {
    reject("Check the date range.");
}
if ($action === "period") {
    respond(
        query(
            "SELECT * FROM trips WHERE start_date<=? AND end_date>? ORDER BY start_date DESC",
            [$end, $start],
        )->fetchAll(),
    );
}
if ($action === "payments") {
    respond(
        query(
            "SELECT paid_on, COUNT(*) AS payments,
        SUM(IF(method='Cash',amount,0)) AS cash, SUM(IF(method='Card',amount,0)) AS card,
        SUM(amount) AS total_usd FROM payments WHERE paid_on BETWEEN ? AND ?
        GROUP BY paid_on ORDER BY paid_on",
            [$start, $end],
        )->fetchAll(),
    );
}
reject("Unknown report.");
