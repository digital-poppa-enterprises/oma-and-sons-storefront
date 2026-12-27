/**
 * login.js — Oma & Sons · Sign In Page
 * =======================================
 * Authenticates against POST /api/accounts/login/.
 * Stores token in localStorage (remember me) or sessionStorage.
 * Redirects to index.html or back to a saved product on success.
 *
 * URL params handled:
 *   ?reason=save&product=<slug>  — user came here to save a product
 *   ?registered=1                — show "account created" notice
 */

import { api, setToken, showToast, WHATSAPP_NUMBER } from "./app.js";

document.getElementById("forgot-btn")?.addEventListener("click", () => {
  const text = encodeURIComponent("Hello Oma & Sons, I forgot my account password. Please help me reset it.");
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${text}`, "_blank");
});

// ============================================================
// READ URL PARAMS
// ============================================================

const params      = new URLSearchParams(location.search);
const saveProduct = params.get("reason") === "save" ? params.get("product") : null;
const registered  = params.get("registered") === "1";

// Update the Sign Up link to preserve context
const signupLink = document.getElementById("signup-link");
if (signupLink && saveProduct) {
  signupLink.href = `signup.html?reason=save&product=${saveProduct}`;
}

// Show notice from previous step
if (registered) {
  setTimeout(() => showToast("Account created! Please log in to continue.", "success"), 100);
} else if (saveProduct) {
  setTimeout(() => showToast("Sign in to save this product.", "success"), 100);
}

// ============================================================
// PASSWORD TOGGLE
// ============================================================

const pwInput   = document.getElementById("password");
const toggleBtn = document.getElementById("toggle-pw");
const eyeIcon   = document.getElementById("eye-icon");

// Eye-off SVG path (shown when password is visible)
const EYE_OFF = `
  <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
  <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
  <line x1="1" y1="1" x2="23" y2="23"/>`;

const EYE_ON = `
  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
  <circle cx="12" cy="12" r="3"/>`;

toggleBtn?.addEventListener("click", () => {
  const show = pwInput.type === "password";
  pwInput.type = show ? "text" : "password";
  eyeIcon.innerHTML = show ? EYE_OFF : EYE_ON;
  toggleBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
});

// ============================================================
// FORM SUBMIT
// ============================================================

const emailInput  = document.getElementById("email");
const rememberChk = document.getElementById("remember");
const loginBtn    = document.getElementById("login-btn");
const errorEl     = document.getElementById("login-error");

function showError(msg) {
  errorEl.textContent   = msg;
  errorEl.style.display = "";
}
function clearError() {
  errorEl.style.display = "none";
}

async function handleLogin() {
  clearError();
  const email    = emailInput?.value.trim();
  const password = pwInput?.value;
  const remember = rememberChk?.checked ?? true;

  if (!email || !password) {
    showError("Please enter your email and password.");
    return;
  }

  loginBtn.disabled    = true;
  loginBtn.textContent = "Signing in…";

  try {
    const payload = await api.login({ email, password });
    const token   = payload?.token || payload?.key || payload?.access;
    if (!token) throw new Error("The server did not return an authentication token.");
    setToken(token, remember);

    // Redirect back to saved product or home
    location.href = saveProduct
      ? `product.html?slug=${saveProduct}&autosave=1`
      : "index.html";
  } catch (err) {
    showError(err.message || "Login failed. Please check your email and password.");
    loginBtn.disabled    = false;
    loginBtn.textContent = "Log In";
  }
}

loginBtn?.addEventListener("click", handleLogin);

// Allow Enter key on the password field
pwInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleLogin();
});
