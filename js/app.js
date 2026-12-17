const byId = (id) => document.getElementById(id);
let session = { user: null, offices: [], customers: [], today: "" };
let accountMode = "login";
let toastTimer;

async function api(file, action, values = {}) {
    const body = new URLSearchParams(values);
    body.set("action", action);
    const response = await fetch("php/" + file + ".php", {
        method: "POST",
        body,
    });
    const result = await response.json();
    if (!response.ok || result.error)
        throw new Error(result.error || "Request failed.");
    return result;
}

function notify(message, error = false) {
    const messageBox = document.querySelector("dialog[open] .form-message");
    if (messageBox && error) {
        messageBox.textContent = message;
        messageBox.hidden = false;
        return;
    }
    const toast = byId("toast");
    toast.textContent = message;
    toast.classList.toggle("error", error);
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.hidden = true;
    }, 5000);
}

function formValues(form) {
    return Object.fromEntries(new FormData(form));
}

function money(value) {
    return "$" + Number(value).toFixed(2);
}

function dateOffset(date, days) {
    const changedDate = new Date(date + "T00:00:00Z");
    changedDate.setUTCDate(changedDate.getUTCDate() + days);
    return changedDate.toISOString().slice(0, 10);
}

function useForm(formId, handler) {
    const form = byId(formId);
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        const messageBox = form.querySelector(".form-message");
        if (messageBox) messageBox.hidden = true;
        try {
            await handler(formValues(form));
        } catch (error) {
            notify(error.message, true);
        } finally {
            button.disabled = false;
        }
    });
}

function safely(handler) {
    return async (...args) => {
        try {
            await handler(...args);
        } catch (error) {
            notify(error.message, true);
        }
    };
}

function fillSelect(select, records, labelKey, placeholder) {
    select.replaceChildren(new Option(placeholder, ""));
    records.forEach((record) =>
        select.add(new Option(record[labelKey], record.id)),
    );
}

function badge(value) {
    const status =
        byId("status-template").content.firstElementChild.cloneNode(true);
    status.textContent = value;
    status.classList.add(value.toLowerCase().replaceAll(" ", "-"));
    return status;
}

function actionButton(label, handler) {
    const button =
        byId("action-template").content.firstElementChild.cloneNode(true);
    button.textContent = label;
    button.addEventListener(
        "click",
        safely(async () => {
            button.disabled = true;
            try {
                await handler();
            } finally {
                button.disabled = false;
            }
        }),
    );
    return button;
}

function renderTable(tableId, columns, rows, emptyId) {
    const table = byId(tableId);
    const header = table.tHead.insertRow();
    table.tHead.replaceChildren(header);
    columns.forEach(([heading]) => {
        const cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = heading;
        header.append(cell);
    });
    const body = table.tBodies[0];
    body.replaceChildren();
    rows.forEach((row) => {
        const tableRow = body.insertRow();
        columns.forEach(([, getValue]) => {
            const cell = tableRow.insertCell();
            const value = getValue(row);
            if (value instanceof Node) cell.append(value);
            else cell.textContent = value ?? "—";
        });
    });
    byId(emptyId).hidden = rows.length !== 0;
}

function actions(...buttons) {
    const group = document.createElement("div");
    group.className = "action-cell";
    group.append(...buttons);
    return group;
}

function isAdmin() {
    return session.user?.role === "Admin";
}

async function refreshSession() {
    session = await api("account", "session");
    const admin = isAdmin();
    document
        .querySelectorAll(".admin-nav")
        .forEach((link) => (link.hidden = !admin));
    document
        .querySelectorAll(".customer-nav")
        .forEach((link) => (link.hidden = admin));
    byId("bookings-nav").hidden = !session.user || admin;
    byId("login-button").hidden = !!session.user;
    byId("logout-button").hidden = !session.user;
    byId("user-name").hidden = !session.user;
    byId("user-name").textContent = session.user?.full_name || "";
    document.querySelectorAll(".office-select").forEach((select) => {
        fillSelect(
            select,
            session.offices,
            "location",
            select.required ? "Select office" : "All offices",
        );
    });
    fillSelect(
        byId("customer-select"),
        session.customers.map((customer) => ({
            id: customer.id,
            label: customer.full_name + " (" + customer.email + ")",
        })),
        "label",
        "Choose a customer",
    );
    const search = byId("search-form");
    search.elements.start_date.min = session.today;
    search.elements.end_date.min = dateOffset(session.today, 1);
    search.elements.start_date.value = session.today;
    search.elements.end_date.value = dateOffset(session.today, 3);
    const report = byId("report-form");
    report.elements.from.value = dateOffset(session.today, -30);
    report.elements.to.value = dateOffset(session.today, 7);
    report.elements.day.value = session.today;
    report.elements.day.max = session.today;
}

async function showPage(page) {
    if (["fleet", "reports"].includes(page) && !isAdmin()) page = "browse";
    if (page === "bookings" && !session.user) page = "browse";
    if (page === "browse" && isAdmin()) page = "fleet";
    document
        .querySelectorAll(".page")
        .forEach((section) => (section.hidden = section.id !== page + "-page"));
    document
        .querySelectorAll(".nav-link")
        .forEach((link) =>
            link.classList.toggle("active", link.dataset.page === page),
        );
    if (page === "browse") await searchCars();
    if (page === "bookings") await loadBookings();
    if (page === "fleet") await loadFleet();
    if (page === "reports") chooseReport("period");
}

function openAccount(mode = "login") {
    accountMode = mode;
    const registering = mode === "register";
    byId("account-title").textContent = registering
        ? "Create your account"
        : "Welcome back";
    byId("account-submit").textContent = registering
        ? "Create account"
        : "Sign in";
    byId("register-fields").hidden = !registering;
    byId("register-fields")
        .querySelectorAll("input")
        .forEach((input) => (input.disabled = !registering));
    byId("account-switch-text").textContent = registering
        ? "Already registered?"
        : "New to revoltex?";
    byId("account-switch").textContent = registering
        ? "Sign in"
        : "Create account";
    byId("account-form").elements.password.autocomplete = registering
        ? "new-password"
        : "current-password";
    if (!byId("account-dialog").open) byId("account-dialog").showModal();
}

document.addEventListener("DOMContentLoaded", async () => {
    document.querySelectorAll("[data-page]").forEach((link) =>
        link.addEventListener(
            "click",
            safely(() => showPage(link.dataset.page)),
        ),
    );
    document
        .querySelectorAll("[data-close]")
        .forEach((button) =>
            button.addEventListener("click", () =>
                byId(button.dataset.close).close(),
            ),
        );
    byId("home-button").addEventListener(
        "click",
        safely(() => showPage(isAdmin() ? "fleet" : "browse")),
    );
    byId("login-button").addEventListener("click", () => openAccount());
    byId("account-switch").addEventListener("click", () =>
        openAccount(accountMode === "login" ? "register" : "login"),
    );
    useForm("account-form", async (values) => {
        await api("account", accountMode, values);
        byId("account-dialog").close();
        byId("account-form").reset();
        await refreshSession();
        await showPage(isAdmin() ? "fleet" : "browse");
        notify("Signed in successfully.");
    });
    byId("logout-button").addEventListener(
        "click",
        safely(async () => {
            await api("account", "logout");
            await refreshSession();
            await showPage("browse");
            notify("Signed out.");
        }),
    );
    document.querySelectorAll("dialog").forEach((dialog) =>
        dialog.addEventListener("close", () => {
            dialog.querySelector(".form-message").hidden = true;
        }),
    );
    setupCustomer();
    setupAdmin();
    try {
        await refreshSession();
        await showPage(isAdmin() ? "fleet" : "browse");
    } catch (error) {
        notify(
            "Could not connect to the database.",
            true,
        );
    }
});
