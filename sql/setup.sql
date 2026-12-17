-- Import once into a fresh database.
CREATE DATABASE IF NOT EXISTS revoltex_rental CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE revoltex_rental;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(80) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(24) NOT NULL,
    country VARCHAR(60) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Customer','Admin') NOT NULL DEFAULT 'Customer'
) ENGINE=InnoDB;

CREATE TABLE offices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    location VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE cars (
    id INT AUTO_INCREMENT PRIMARY KEY,
    office_id INT NOT NULL,
    plate VARCHAR(20) NOT NULL UNIQUE,
    brand VARCHAR(40) NOT NULL,
    model VARCHAR(40) NOT NULL,
    model_year SMALLINT NOT NULL,
    body_type VARCHAR(24) NOT NULL,
    transmission VARCHAR(20) NOT NULL,
    fuel VARCHAR(20) NOT NULL,
    seats INT NOT NULL,
    color VARCHAR(30) NOT NULL,
    daily_rate DECIMAL(9,2) NOT NULL,
    FOREIGN KEY (office_id) REFERENCES offices(id)
) ENGINE=InnoDB;

-- Keep each change so a report can look back in time.
CREATE TABLE car_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    car_id INT NOT NULL,
    status ENUM('Active','Out of service','Rented') NOT NULL,
    changed_on DATE NOT NULL,
    FOREIGN KEY (car_id) REFERENCES cars(id),
    INDEX (car_id,changed_on,id)
) ENGINE=InnoDB;

CREATE TABLE reservations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    car_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total DECIMAL(12,2) NOT NULL,
    state ENUM('Reserved','Picked up','Returned','Cancelled') NOT NULL DEFAULT 'Reserved',
    picked_up_on DATE,
    returned_on DATE,
    FOREIGN KEY (customer_id) REFERENCES users(id),
    FOREIGN KEY (car_id) REFERENCES cars(id),
    CHECK (end_date > start_date),
    INDEX (car_id,state,start_date,end_date)
) ENGINE=InnoDB;

CREATE TABLE payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    reservation_id INT NOT NULL UNIQUE,
    amount DECIMAL(12,2) NOT NULL,
    method ENUM('Cash','Card') NOT NULL,
    paid_on DATE NOT NULL,
    FOREIGN KEY (reservation_id) REFERENCES reservations(id)
) ENGINE=InnoDB;

CREATE VIEW fleet AS
SELECT cars.*, offices.location,
    (SELECT status FROM car_history WHERE car_id = cars.id
     ORDER BY id DESC LIMIT 1) AS status
FROM cars JOIN offices ON offices.id = cars.office_id;

CREATE VIEW trips AS
SELECT reservations.*, users.full_name, users.email, users.phone, users.country,
       fleet.office_id, fleet.location, fleet.plate, fleet.brand, fleet.model,
       fleet.model_year, fleet.body_type, fleet.transmission, fleet.fuel,
       fleet.seats, fleet.color, fleet.daily_rate, fleet.status AS current_status,
       payments.method, payments.paid_on
FROM reservations
JOIN users ON users.id = reservations.customer_id
JOIN fleet ON fleet.id = reservations.car_id
LEFT JOIN payments ON payments.reservation_id = reservations.id;

-- Fictional demo records. Dates move with the import day.
SET @hash = '$2y$12$t19fTxSFu3KqsgjG39O5o.9eQgnTQA0QeIcDLF3RzZQfZ8wFQzy4q';
INSERT INTO users VALUES
(1,'Branch Manager','admin@revoltex.test','01000000000','Egypt',@hash,'Admin'),
(2,'Amr Adel','amr@revoltex.test','01000000001','Egypt',@hash,'Customer'),
(3,'Maya Ali','maya@revoltex.test','01000000002','UAE',@hash,'Customer'),
(4,'Adam Lee','adam@revoltex.test','01000000003','UK',@hash,'Customer');

INSERT INTO offices VALUES (1,'Alexandria, Egypt'),(2,'Cairo, Egypt'),(3,'Dubai, UAE'),(4,'London, UK');

INSERT INTO cars VALUES
(1,1,'ALX-381','BMW','M4',2024,'Coupe','Automatic','Petrol',4,'Blue',115),
(2,2,'CAI-742','Land Rover','Defender',2025,'SUV','Automatic','Diesel',7,'Green',140),
(3,3,'DXB-210','Porsche','911',2024,'Coupe','Automatic','Petrol',4,'Orange',210),
(4,4,'LON-882','Tesla','Model 3',2025,'Sedan','Automatic','Electric',5,'Silver',95),
(5,1,'ALX-217','Toyota','Corolla',2023,'Sedan','Manual','Petrol',5,'Red',39),
(6,2,'CAI-126','Kia','Sportage',2024,'SUV','Automatic','Hybrid',5,'Blue',65),
(7,3,'DXB-620','Audi','A6',2023,'Sedan','Automatic','Petrol',5,'Black',110),
(8,4,'LON-171','Ford','Mustang',2024,'Coupe','Manual','Petrol',4,'Red',130),
(9,1,'ALX-981','Jeep','Wrangler',2025,'SUV','Automatic','Petrol',5,'Green',90),
(10,2,'CAI-991','Honda','Civic',2022,'Sedan','Manual','Petrol',5,'White',45),
(11,3,'DXB-178','Nissan','Patrol',2023,'SUV','Automatic','Petrol',7,'Silver',120),
(12,4,'LON-441','BMW','X5',2025,'SUV','Automatic','Hybrid',5,'Black',155);

SET @today = CURDATE();
INSERT INTO car_history(car_id,status,changed_on)
SELECT id,'Active',@today - INTERVAL 90 DAY FROM cars;
INSERT INTO car_history(car_id,status,changed_on) VALUES
(1,'Rented',@today - INTERVAL 10 DAY),(1,'Active',@today - INTERVAL 7 DAY),
(4,'Rented',@today - INTERVAL 7 DAY),(4,'Active',@today - INTERVAL 5 DAY),
(6,'Rented',@today - INTERVAL 7 DAY),(6,'Active',@today - INTERVAL 4 DAY),
(12,'Out of service',@today - INTERVAL 3 DAY),(11,'Rented',@today - INTERVAL 1 DAY);

INSERT INTO reservations VALUES
(1,2,1,@today - INTERVAL 10 DAY,@today - INTERVAL 7 DAY,345,'Returned',@today - INTERVAL 10 DAY,@today - INTERVAL 7 DAY),
(2,4,4,@today - INTERVAL 7 DAY,@today - INTERVAL 5 DAY,190,'Returned',@today - INTERVAL 7 DAY,@today - INTERVAL 5 DAY),
(3,3,6,@today - INTERVAL 7 DAY,@today - INTERVAL 4 DAY,195,'Returned',@today - INTERVAL 7 DAY,@today - INTERVAL 4 DAY),
(4,3,11,@today - INTERVAL 1 DAY,@today + INTERVAL 2 DAY,360,'Picked up',@today - INTERVAL 1 DAY,NULL),
(5,2,10,@today,@today + INTERVAL 2 DAY,90,'Reserved',NULL,NULL),
(6,4,8,@today + INTERVAL 5 DAY,@today + INTERVAL 8 DAY,390,'Reserved',NULL,NULL);
INSERT INTO payments VALUES
(1,1,345,'Cash',@today - INTERVAL 10 DAY),(2,2,190,'Card',@today - INTERVAL 7 DAY),
(3,3,195,'Cash',@today - INTERVAL 7 DAY),(4,4,360,'Card',@today - INTERVAL 1 DAY);
