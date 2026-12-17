<?php
// A rental uses [start, end). Two intervals overlap when each starts before the other ends.
function rentalDates()
{
    global $today;
    $start = field("start_date");
    $end = field("end_date");
    if ($start < $today || $end <= $start) {
        reject("Choose a valid pickup and a later return date.");
    }
    return [$start, $end];
}
function availableCars($start, $end, $carId = null)
{
    $sql = "SELECT * FROM fleet
          WHERE (status='Active' OR (status='Rented' AND EXISTS (
              SELECT 1 FROM reservations WHERE car_id=fleet.id
              AND state='Picked up' AND end_date<=? AND ?>CURDATE()
          )))
          AND NOT EXISTS (
              SELECT 1 FROM reservations WHERE car_id=fleet.id
              AND state IN ('Reserved','Picked up') AND start_date<? AND end_date>?
          )";
    $parameters = [$start, $start, $end, $start];
    if ($carId !== null) {
        $sql .= " AND id=?";
        $parameters[] = $carId;
    }
    return query($sql . " ORDER BY id", $parameters)->fetchAll();
}
function recordStatus($carId, $status)
{
    query(
        "INSERT INTO car_history(car_id,status,changed_on) VALUES(?,?,CURDATE())",
        [$carId, $status],
    );
}
