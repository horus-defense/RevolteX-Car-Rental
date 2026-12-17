let fleet = [];
let selectedReport = "period";
const reportTitles = {
    period: "Reservation period",
    status: "Car status by day",
    customer: "Customer history",
    payments: "Daily payments",
};

async function loadFleet() {
    fleet = await api("cars", "list");
    byId("fleet-total").textContent = fleet.length;
    byId("fleet-active").textContent = fleet.filter(
        (car) => car.status === "Active",
    ).length;
    byId("fleet-rented").textContent = fleet.filter(
        (car) => car.status === "Rented",
    ).length;
    byId("fleet-out").textContent = fleet.filter(
        (car) => car.status === "Out of service",
    ).length;
    renderFleet();
}

function renderFleet() {
    const keyword = byId("fleet-search").value.toLowerCase();
    const status = byId("fleet-filter").value;
    const filtered = fleet.filter(
        (car) =>
            [car.brand, car.model, car.plate, car.location]
                .join(" ")
                .toLowerCase()
                .includes(keyword) &&
            (!status || car.status === status),
    );
    renderTable(
        "fleet-table",
        [
            ["Plate", (car) => car.plate],
            ["Vehicle", (car) => car.brand + " " + car.model],
            ["Year", (car) => car.model_year],
            ["Office", (car) => car.location],
            [
                "Specs",
                (car) =>
                    car.body_type +
                    " · " +
                    car.transmission +
                    " · " +
                    car.fuel +
                    " · " +
                    car.seats +
                    " seats · " +
                    car.color,
            ],
            ["Daily rate", (car) => money(car.daily_rate)],
            ["Status", (car) => badge(car.status)],
            [
                "Action",
                (car) => {
                    if (car.status === "Rented")
                        return "Return via reservations";
                    const nextStatus =
                        car.status === "Active" ? "Out of service" : "Active";
                    return actionButton(
                        nextStatus === "Active" ? "Activate" : "Out of service",
                        async () => {
                            await api("cars", "status", {
                                car_id: car.id,
                                status: nextStatus,
                            });
                            await loadFleet();
                            notify("Car status updated.");
                        },
                    );
                },
            ],
        ],
        filtered,
        "fleet-empty",
    );
}

function chooseReport(report) {
    selectedReport = report;
    document
        .querySelectorAll("[data-report]")
        .forEach((button) =>
            button.classList.toggle("active", button.dataset.report === report),
        );
    const ranged = ["period", "payments"].includes(report);
    const groups = {
        "report-range": ranged,
        "report-day": report === "status",
        "report-customer": report === "customer",
    };
    Object.entries(groups).forEach(([id, visible]) => {
        byId(id).hidden = !visible;
        byId(id)
            .querySelectorAll("input,select")
            .forEach((input) => (input.disabled = !visible));
    });
    const form = byId("report-form");
    if (ranged)
        form.elements.to.value =
            report === "payments"
                ? session.today
                : dateOffset(session.today, 7);
    byId("report-title").textContent = reportTitles[report];
    byId("report-result").textContent = "Choose parameters to run the report.";
    byId("report-table").tHead.replaceChildren();
    byId("report-table").tBodies[0].replaceChildren();
    byId("report-empty").hidden = true;
}

// The period report includes every public customer and car attribute.
const periodColumns = [
    ["Reservation", "id"],
    ["Pickup date", "start_date"],
    ["Return date", "end_date"],
    ["State", "state"],
    ["Customer ID", "customer_id"],
    ["Full name", "full_name"],
    ["Email", "email"],
    ["Phone", "phone"],
    ["Country", "country"],
    ["Car ID", "car_id"],
    ["Plate", "plate"],
    ["Brand", "brand"],
    ["Model", "model"],
    ["Year", "model_year"],
    ["Body type", "body_type"],
    ["Transmission", "transmission"],
    ["Fuel", "fuel"],
    ["Seats", "seats"],
    ["Color", "color"],
    ["Office ID", "office_id"],
    ["Office", "location"],
    ["Daily rate ($)", "daily_rate"],
    ["Current car status", "current_status"],
    ["Total ($)", "total"],
    ["Payment method", "method"],
    ["Payment date", "paid_on"],
    ["Actual pickup", "picked_up_on"],
    ["Actual return", "returned_on"],
];
const customerColumns = [
    ["Customer ID", "customer_id"],
    ["Name", "full_name"],
    ["Email", "email"],
    ["Phone", "phone"],
    ["Country", "country"],
    ["Reservation", "reservation"],
    ["Brand", "brand"],
    ["Model", "model"],
    ["Plate", "plate"],
    ["Pickup", "start_date"],
    ["Return", "end_date"],
    ["State", "state"],
    ["Total ($)", "total"],
    ["Payment method", "method"],
];
const statusColumns = [
    ["Plate", "plate"],
    ["Brand", "brand"],
    ["Model", "model"],
    ["Office", "location"],
    ["End-of-day status", "closing_status"],
];
const paymentColumns = [
    ["Date", "paid_on"],
    ["Payments", "payments"],
    ["Cash ($)", "cash"],
    ["Card ($)", "card"],
    ["Total ($)", "total_usd"],
];

async function runReport(values) {
    const report = selectedReport;
    const rows = await api("reports", report, values);
    if (report !== selectedReport) return;
    const definitions = {
        period: periodColumns,
        customer: customerColumns,
        status: statusColumns,
        payments: paymentColumns,
    };
    const columns = definitions[report].map(([label, key]) => [
        label,
        (row) => row[key],
    ]);
    renderTable("report-table", columns, rows, "report-empty");
    byId("report-result").textContent =
        rows.length +
        " records" +
        (report === "payments"
            ? " · Total " +
              money(rows.reduce((sum, row) => sum + Number(row.total_usd), 0))
            : "");
}

function setupAdmin() {
    byId("fleet-search").addEventListener("input", renderFleet);
    byId("fleet-filter").addEventListener("change", renderFleet);
    byId("add-car-button").addEventListener("click", () =>
        byId("car-dialog").showModal(),
    );
    useForm("car-form", async (values) => {
        await api("cars", "add", values);
        byId("car-dialog").close();
        byId("car-form").reset();
        await loadFleet();
        notify("New car registered.");
    });
    useForm("payment-form", async (values) => {
        await api("reservations", "pay", values);
        byId("payment-dialog").close();
        await loadBookings();
        notify("Payment recorded.");
    });
    document
        .querySelectorAll("[data-report]")
        .forEach((button) =>
            button.addEventListener("click", () =>
                chooseReport(button.dataset.report),
            ),
        );
    useForm("report-form", runReport);
}
