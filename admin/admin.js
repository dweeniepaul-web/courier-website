const supabaseConfig = window.SUPABASE_CONFIG;
const sessionStorageKey = "dswift-admin-session";

const loginView = document.getElementById("adminLogin");
const panelView = document.getElementById("adminPanel");
const loginForm = document.getElementById("adminLoginForm");
const loginButton = document.getElementById("adminLoginButton");
const loginMessage = document.getElementById("adminMessage");
const identity = document.getElementById("adminIdentity");
const dashboardStatus = document.getElementById("dashboardStatus");
const refreshButton = document.getElementById("refreshDashboard");
const bookingRows = document.getElementById("bookingRows");
const bookingsEmpty = document.getElementById("bookingsEmpty");

const statusLabels = {
  received: "Received",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  exception: "Exception"
};

let currentSession = null;

function showLogin(message = "") {
  currentSession = null;
  panelView.hidden = true;
  loginView.hidden = false;
  loginMessage.textContent = message;
}

function showDashboardError(message) {
  dashboardStatus.textContent = message;
  dashboardStatus.classList.add("error");
  bookingRows.replaceChildren();
  bookingsEmpty.hidden = true;
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 5;
  cell.textContent = message;
  row.appendChild(cell);
  bookingRows.appendChild(row);
}

function setCount(id, count) {
  document.getElementById(id).textContent = String(count);
}

function formatBookingDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function renderDashboard(data) {
  const countFields = [
    "total_bookings",
    "received",
    "in_transit",
    "out_for_delivery",
    "delivered",
    "exception"
  ];

  if (
    !data ||
    countFields.some((field) => !Number.isFinite(Number(data[field]))) ||
    !Array.isArray(data.recent_bookings)
  ) {
    throw new Error("Supabase returned dashboard data in an unexpected format.");
  }

  setCount("totalBookings", Number(data.total_bookings));
  setCount("receivedBookings", Number(data.received));
  setCount("inTransitBookings", Number(data.in_transit));
  setCount("outForDeliveryBookings", Number(data.out_for_delivery));
  setCount("deliveredBookings", Number(data.delivered));
  setCount("exceptionBookings", Number(data.exception));
  bookingRows.replaceChildren();

  for (const booking of data.recent_bookings) {
    const row = document.createElement("tr");
    const values = [
      { text: booking.tracking_number || "—" },
      { text: booking.sender_name || "—" },
      {
        text: `${booking.pickup_location || "—"} to ${booking.destination || "—"}`,
        className: "route"
      }
    ];

    for (const value of values) {
      const cell = document.createElement("td");
      cell.textContent = value.text;
      if (value.className) {
        cell.className = value.className;
      }
      row.appendChild(cell);
    }

    const statusCell = document.createElement("td");
    const statusBadge = document.createElement("span");
    const status = Object.prototype.hasOwnProperty.call(
      statusLabels,
      booking.status
    )
      ? booking.status
      : "received";
    statusBadge.className = `status-badge ${status}`;
    statusBadge.textContent = statusLabels[status];
    statusCell.appendChild(statusBadge);
    row.appendChild(statusCell);

    const dateCell = document.createElement("td");
    dateCell.textContent = formatBookingDate(booking.created_at);
    row.appendChild(dateCell);
    bookingRows.appendChild(row);
  }

  bookingsEmpty.hidden = data.recent_bookings.length !== 0;
  dashboardStatus.classList.remove("error");
  dashboardStatus.textContent =
    `Showing ${data.recent_bookings.length} recent booking(s).`;
}

async function fetchDashboard(accessToken) {
  return fetch(`${supabaseConfig.url}/rest/v1/rpc/admin_dashboard`, {
    method: "POST",
    headers: {
      apikey: supabaseConfig.anonKey,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: "{}"
  });
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function refreshSession(session) {
  if (!session.refresh_token) {
    throw new Error("Your session expired. Sign in again to continue.");
  }

  let response;
  try {
    response = await fetch(
      `${supabaseConfig.url}/auth/v1/token?grant_type=refresh_token`,
      {
        method: "POST",
        headers: {
          apikey: supabaseConfig.anonKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ refresh_token: session.refresh_token })
      }
    );
  } catch {
    throw new Error("Couldn't connect to Supabase to refresh your session.");
  }

  const refreshedSession = await readJson(response);
  if (!response.ok || !refreshedSession?.access_token) {
    throw new Error("Your session expired. Sign in again to continue.");
  }

  refreshedSession.user = refreshedSession.user || session.user;
  return refreshedSession;
}

async function getDashboardData(session) {
  let activeSession = session;
  let response;

  try {
    response = await fetchDashboard(activeSession.access_token);
  } catch {
    throw new Error("Couldn't connect to Supabase to load dashboard data.");
  }

  if (response.status === 401) {
    activeSession = await refreshSession(activeSession);
    currentSession = activeSession;
    localStorage.setItem(sessionStorageKey, JSON.stringify(activeSession));
    try {
      response = await fetchDashboard(activeSession.access_token);
    } catch {
      throw new Error("Couldn't connect to Supabase to load dashboard data.");
    }
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(
        "The dashboard service isn't installed in Supabase yet. Apply the admin dashboard migration."
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "Supabase denied dashboard access. Sign in again and confirm this account has the admin role."
      );
    }
    throw new Error(`Dashboard data request failed (HTTP ${response.status}).`);
  }

  return readJson(response);
}

async function loadDashboard(session) {
  dashboardStatus.classList.remove("error");
  dashboardStatus.textContent = "Loading dashboard data...";
  refreshButton.disabled = true;

  try {
    const data = await getDashboardData(session);
    renderDashboard(data);
  } catch (error) {
    showDashboardError(
      error instanceof Error ? error.message : "Couldn't load dashboard data."
    );
  } finally {
    refreshButton.disabled = false;
  }
}

async function showAdminPanel(session) {
  if (session?.user?.app_metadata?.role !== "admin") {
    localStorage.removeItem(sessionStorageKey);
    showLogin("This account does not have admin access.");
    return;
  }

  currentSession = session;
  localStorage.setItem(sessionStorageKey, JSON.stringify(session));
  identity.textContent = session.user.email || "";
  loginView.hidden = true;
  panelView.hidden = false;
  loginMessage.textContent = "";
  await loadDashboard(session);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginButton.disabled = true;
  loginMessage.textContent = "";

  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  try {
    const response = await fetch(
      `${supabaseConfig.url}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: {
          apikey: supabaseConfig.anonKey,
          Authorization: `Bearer ${supabaseConfig.anonKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ email, password })
      }
    );

    const session = await readJson(response);
    if (!response.ok) {
      loginMessage.textContent = response.status === 400 || response.status === 401
        ? "Invalid email or password."
        : `Sign-in failed (HTTP ${response.status}).`;
      return;
    }

    if (!session?.access_token || !session.user) {
      loginMessage.textContent = "Supabase returned an incomplete sign-in response.";
      return;
    }

    if (session.user.app_metadata?.role !== "admin") {
      loginMessage.textContent = "This account does not have admin access.";
      return;
    }

    await showAdminPanel(session);
  } catch {
    loginMessage.textContent = "Couldn't connect to Supabase. Check your connection and try again.";
  } finally {
    loginButton.disabled = false;
  }
});

document.getElementById("adminLogout").addEventListener("click", () => {
  localStorage.removeItem(sessionStorageKey);
  showLogin();
  loginForm.reset();
});

refreshButton.addEventListener("click", () => {
  if (currentSession) {
    loadDashboard(currentSession);
  }
});

const storedSession = localStorage.getItem(sessionStorageKey);
if (storedSession) {
  try {
    showAdminPanel(JSON.parse(storedSession));
  } catch {
    localStorage.removeItem(sessionStorageKey);
    showLogin("Your saved session was invalid. Please sign in again.");
  }
}
