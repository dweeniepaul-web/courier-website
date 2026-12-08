const supabaseConfig = window.SUPABASE_CONFIG;
const sessionStorageKey = "dswift-admin-session";

const loginView = document.getElementById("adminLogin");
const panelView = document.getElementById("adminPanel");
const loginForm = document.getElementById("adminLoginForm");
const loginButton = document.getElementById("adminLoginButton");
const message = document.getElementById("adminMessage");
const identity = document.getElementById("adminIdentity");

async function showAdminPanel(session) {
  const role = session?.user?.app_metadata?.role;

  if (role !== "admin") {
    localStorage.removeItem(sessionStorageKey);
    loginView.hidden = false;
    panelView.hidden = true;
    message.textContent = "This account does not have admin access.";
    return;
  }

  identity.textContent = session.user.email || "";
  loginView.hidden = true;
  panelView.hidden = false;
  message.textContent = "";
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginButton.disabled = true;
  message.textContent = "";

  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;

  let data;
  let error;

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

    data = await response.json();
    if (!response.ok) {
      error = data;
    }
  } catch (requestError) {
    error = requestError;
  }

  loginButton.disabled = false;

  if (error) {
    localStorage.removeItem(sessionStorageKey);
    message.textContent = "Invalid email or password.";
    return;
  }

  localStorage.setItem(sessionStorageKey, JSON.stringify(data));
  await showAdminPanel(data);
});

document.getElementById("adminLogout").addEventListener("click", async () => {
  localStorage.removeItem(sessionStorageKey);
  panelView.hidden = true;
  loginView.hidden = false;
  loginForm.reset();
});

const storedSession = localStorage.getItem(sessionStorageKey);
if (storedSession) {
  try {
    showAdminPanel(JSON.parse(storedSession));
  } catch {
    localStorage.removeItem(sessionStorageKey);
  }
}
