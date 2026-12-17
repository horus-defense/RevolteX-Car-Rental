let availableCars = [];
let searchedDates = {};
let bookings = [];

async function searchCars() {
    const form = byId("search-form");
    if (!form.reportValidity()) return;
    const dates = formValues(form);
    const cars = await api("cars", "search", dates);
    searchedDates = dates;
    availableCars = cars;
    renderCars();
}

function renderCars() {
    const keyword = byId("spec-keyword").value.trim().toLowerCase();
    const spec = byId("spec-field").value;
    const maxRate = byId("max-rate").value;
    const office = byId("search-form").elements.office_id.value;
    const sort = byId("sort-cars").value;
    const cars = availableCars.filter((car) => {
        const searchable = spec
            ? String(car[spec])
            : [
                  car.brand,
                  car.model,
                  car.model_year,
                  car.plate,
                  car.body_type,
                  car.transmission,
                  car.fuel,
                  car.seats,
                  car.color,
                  car.daily_rate,
                  car.location,
              ].join(" ");
        return (
            (!office || String(car.office_id) === office) &&
            searchable.toLowerCase().includes(keyword) &&
            (!maxRate || Number(car.daily_rate) <= Number(maxRate))
        );
    });
    if (sort === "low")
        cars.sort((first, second) => first.daily_rate - second.daily_rate);
    if (sort === "high")
        cars.sort((first, second) => second.daily_rate - first.daily_rate);
    const grid = byId("car-grid");
    grid.replaceChildren();
    cars.forEach((car) => {
        const card =
            byId("car-template").content.firstElementChild.cloneNode(true);
        const fields = {
            ".car-category": car.body_type,
            ".card-year": car.model_year,
            ".car-brand": car.brand,
            ".car-model": car.model,
            ".car-office": car.location,
            ".car-transmission": car.transmission,
            ".car-seats": car.seats + " seats",
            ".car-fuel": car.fuel,
            ".car-details": car.color + " · " + car.plate,
            ".car-rate": money(car.daily_rate),
        };
        Object.entries(fields).forEach(
            ([selector, value]) =>
                (card.querySelector(selector).textContent = value),
        );
        card.querySelector(".reserve-button").addEventListener("click", () =>
            openReservation(car),
        );
        grid.append(card);
    });
    byId("car-empty").hidden = cars.length > 0;
    byId("search-summary").textContent =
        cars.length +
        " cars · " +
        searchedDates.start_date +
        " to " +
        searchedDates.end_date;
}

function openReservation(car) {
    if (!session.user) {
        openAccount();
        notify("Sign in or create an account to book a car.");
        return;
    }
    const form = byId("reserve-form");
    form.elements.car_id.value = car.id;
    form.elements.start_date.value = searchedDates.start_date;
    form.elements.end_date.value = searchedDates.end_date;
    const days = Math.round(
        (Date.parse(searchedDates.end_date) -
            Date.parse(searchedDates.start_date)) /
            86400000,
    );
    byId("reserve-car-name").textContent = car.brand + " " + car.model;
    byId("reserve-office").textContent = "Pickup: " + car.location;
    byId("reserve-dates").textContent =
        searchedDates.start_date + " → " + searchedDates.end_date;
    byId("reserve-calculation").textContent =
        days + " day(s) × " + money(car.daily_rate);
    byId("reserve-total").textContent = money(days * car.daily_rate);
    byId("reserve-dialog").showModal();
}

async function loadBookings() {
    bookings = await api("reservations", "list");
    byId("booking-title").textContent = isAdmin()
        ? "Manage reservations"
        : "My reservations";
    byId("booking-subtitle").textContent = isAdmin()
        ? "Record payments, pickups and returns."
        : "Review rental details or cancel an unpaid booking.";
    byId("booking-stats").hidden = !isAdmin();
    byId("booking-total").textContent = bookings.length;
    byId("booking-reserved").textContent = bookings.filter(
        (trip) => trip.state === "Reserved",
    ).length;
    byId("booking-picked").textContent = bookings.filter(
        (trip) => trip.state === "Picked up",
    ).length;
    renderBookings();
}

function renderBookings() {
    const status = byId("booking-filter").value;
    const columns = [
        ["Booking", (trip) => "#" + trip.id],
        [
            "Vehicle",
            (trip) => trip.brand + " " + trip.model + " · " + trip.plate,
        ],
        ["Office", (trip) => trip.location],
        ["Pickup", (trip) => trip.start_date],
        ["Return", (trip) => trip.end_date],
        ["Total", (trip) => money(trip.total)],
        ["Payment", (trip) => badge(trip.method ? "Paid" : "Unpaid")],
        ["Status", (trip) => badge(trip.state)],
        ["Actions", bookingActions],
    ];
    if (isAdmin()) columns.splice(1, 0, ["Customer", (trip) => trip.full_name]);
    renderTable(
        "booking-table",
        columns,
        bookings.filter((trip) => !status || trip.state === status),
        "booking-empty",
    );
}

function bookingActions(trip) {
    const buttons = [];
    if (trip.state === "Reserved" && !trip.method) {
        buttons.push(
            actionButton("Cancel", async () => {
                if (confirm("Cancel reservation #" + trip.id + "?"))
                    await updateBooking("cancel", trip.id);
            }),
        );
    }
    if (
        isAdmin() &&
        trip.state === "Reserved" &&
        trip.start_date <= session.today &&
        trip.end_date > session.today
    ) {
        buttons.push(
            trip.method
                ? actionButton("Pick up", () =>
                      updateBooking("pickup", trip.id),
                  )
                : actionButton("Pay", () => {
                      byId("payment-form").elements.reservation_id.value =
                          trip.id;
                      byId("payment-total").textContent =
                          "Total: " + money(trip.total);
                      byId("payment-dialog").showModal();
                  }),
        );
    }
    if (isAdmin() && trip.state === "Picked up") {
        buttons.push(
            actionButton("Return", () => updateBooking("return", trip.id)),
        );
    }
    return buttons.length ? actions(...buttons) : "—";
}

async function updateBooking(action, id) {
    await api("reservations", action, { reservation_id: id });
    await loadBookings();
    notify("Reservation updated.");
}

function setupCustomer() {
    useForm("search-form", searchCars);
    const search = byId("search-form");
    search.elements.office_id.addEventListener("change", renderCars);
    search.elements.start_date.addEventListener("change", () => {
        const start = search.elements.start_date.value;
        if (!start) return;
        search.elements.end_date.min = dateOffset(start, 1);
        if (search.elements.end_date.value <= start)
            search.elements.end_date.value = dateOffset(start, 1);
    });
    // Hide old results after dates change until the user searches again.
    [search.elements.start_date, search.elements.end_date].forEach((input) =>
        input.addEventListener("change", () => {
            availableCars = [];
            byId("car-grid").replaceChildren();
            byId("search-summary").textContent =
                "Click Search availability to check the new dates.";
            byId("car-empty").hidden = true;
        }),
    );
    ["spec-keyword", "max-rate"].forEach((id) =>
        byId(id).addEventListener("input", renderCars),
    );
    ["spec-field", "sort-cars"].forEach((id) =>
        byId(id).addEventListener("change", renderCars),
    );
    byId("clear-filters").addEventListener("click", () => {
        ["spec-keyword", "max-rate", "spec-field"].forEach(
            (id) => (byId(id).value = ""),
        );
        renderCars();
    });
    useForm("reserve-form", async (values) => {
        await api("reservations", "reserve", values);
        byId("reserve-dialog").close();
        await showPage("bookings");
        notify("Your reservation is confirmed.");
    });
    byId("booking-filter").addEventListener("change", renderBookings);
    byId("reload-bookings").addEventListener("click", safely(loadBookings));
}
