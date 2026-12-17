# RevolteX Car Rental System

ANU Introduction to Database Systems final project. Plain HTML, CSS, JavaScript, PHP and MySQL/MariaDB. No frameworks, build tools, or external libraries are needed.

## Run with XAMPP

1. Extract the ZIP. Move the revoltex folder into `C:\xampp\htdocs\`.
2. Open XAMPP Control Panel and start Apache and MySQL.
3. Open http://localhost/phpmyadmin/ and import `revoltex/sql/setup.sql` using the Import tab. The script creates the revoltex_rental database, all tables, views and demo data. Import into a fresh database only once.
4. Visit http://localhost/revoltex/ in your browser.
5. If MySQL has a different port, username or password, update the PDO connection at the top of `php/database.php`.

## Demo accounts

| Account | Email | Password |
|---|---|---|
| Admin | admin@revoltex.test | Drive123 |
| Customer | amr@revoltex.test | Drive123 |
| Customer | maya@revoltex.test | Drive123 |
| Customer | adam@revoltex.test | Drive123 |

All records are sample data. Passwords are stored as hashes. Use the Sign in dialog or create a new customer account.

## Project files

| File | Purpose |
|---|---|
| index.html | All screens, forms, dialogs and card templates |
| css/style.css | Styling and responsive layout |
| js/app.js | API requests, account, navigation, shared UI functions |
| js/customer.js | Car search, filtering, booking and reservation display |
| js/admin.js | Fleet, payments and reports |
| php/database.php | Database connection, prepared statement helper, session and responses |
| php/account.php | Registration, password verification and logout |
| php/availability.php | Date availability and status history helpers |
| php/cars.php | Search, list, register car and change status |
| php/reservations.php | Create, cancel, pay, pick up and return reservations |
| php/reports.php | Four required SQL reports |
| sql/setup.sql | Database schema, views and demo data |
| docs/Project_Report.pdf | Required report, ERD and screen logic |
| docs/ERD.png | Standalone ERD |

## Quick demonstration

1. Explore cars. Search all offices or select one. Filter by any car specification, including brand, model, year, plate, color, seats, fuel, transmission, body type and daily rate.
2. Register a customer or sign in as Amr. Book an available car for today until tomorrow. The total is calculated on the server from days × daily rate. Overlapping reservations are rejected.
3. Sign in as Admin. From Fleet, register a test car with a unique plate. Set it out of service and then active again.
4. Open Reservations. Find the new booking. On its pickup date, use Pay, select Cash or Card, then Pick up. Car status becomes Rented. Click Return to mark it Active again.
5. In Reports, use Reservation period with a date range covering the previous month and today. Scroll horizontally to see all fields. Run Car status by day for today and a previous date. Select Amr in Customer history. Run Daily payments for the previous month to today.
6. Sign in as a customer again and verify that only this customer's bookings are displayed.

## Business rules

- Rental dates use the pickup date inclusive and return date exclusive. A three-day rental from the 10th to the 13th charges three days. A new pickup requires the car to have been physically returned.
- Cars belong to one office. Every office shares the system and customers can book any office. Pickup and return use that car's office.
- Admin manages the fleet and in-person operations. The Rented status is set automatically on pickup and cleared on return.
- Customers and admins can cancel an unpaid, reserved booking. Payments are recorded at pickup, and each reservation allows one full payment. Card and Cash are demo payment records. There is no bank integration.
- Availability uses the requested dates, status and existing bookings. The reservation period report includes every reservation overlapping the selected dates, even cancelled bookings. The status report is based on the last recorded status by the selected day (today or earlier). A car created after that day is shown as Not registered. Daily payments are grouped by actual payment date.
- This is a local course demo. It includes parameterized queries, password hashing and basic form checks with essential server-side checks. It is not configured for public deployment.

