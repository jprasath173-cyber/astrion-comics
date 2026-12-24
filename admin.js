const supabaseClient = window.supabase.createClient(
  window.ASTRION_CONFIG.SUPABASE_URL,
  window.ASTRION_CONFIG.SUPABASE_KEY
);

const ADMIN_UID = "a9f8c288-7c30-4152-b671-8d0feb1a4338";

const loginBox = document.getElementById("login");
const dashboard = document.getElementById("dashboard");
const message = document.getElementById("message");

async function checkAdmin() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    message.textContent = error.message;
    return;
  }

  showAdmin(data.session);
}

function showAdmin(session) {
  if (session && session.user.id === ADMIN_UID) {
    loginBox.hidden = true;
    dashboard.hidden = false;
    message.textContent = "Admin authentication successful.";
  } else {
    loginBox.hidden = false;
    dashboard.hidden = true;
  }
}

async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  message.textContent = "Signing in...";

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  if (data.user.id !== ADMIN_UID) {
    await supabaseClient.auth.signOut();
    message.textContent = "This account is not authorized.";
    return;
  }

  showAdmin(data.session);
}

async function logout() {
  await supabaseClient.auth.signOut();
  showAdmin(null);
  message.textContent = "You have logged out.";
}

supabaseClient.auth.onAuthStateChange((event, session) => {
  showAdmin(session);
});

checkAdmin();
