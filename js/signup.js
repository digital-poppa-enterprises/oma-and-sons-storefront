/**
 * signup.js — Oma & Sons · Create Account Page
 * ===============================================
 * Registers via POST /api/accounts/register/.
 * On success redirects to login.html?registered=1
 *
 * URL params handled:
 *   ?reason=save&product=<slug>  — preserve context back to login
 */

import { api } from "./app.js";

// ============================================================
// URL PARAMS
// ============================================================

const params      = new URLSearchParams(location.search);
const saveProduct = params.get("reason") === "save" ? params.get("product") : null;

// Update the Log In link to preserve context
const loginLink = document.getElementById("login-link");
if (loginLink && saveProduct) {
  loginLink.href = `login.html?reason=save&product=${saveProduct}`;
}

// ============================================================
// PASSWORD TOGGLE
// ============================================================

const pwInput   = document.getElementById("password");
const toggleBtn = document.getElementById("toggle-pw");
const eyeIcon   = document.getElementById("eye-icon");

const EYE_OFF = `
  <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
  <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
  <line x1="1" y1="1" x2="23" y2="23"/>`;

const EYE_ON = `
  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
  <circle cx="12" cy="12" r="3"/>`;

toggleBtn?.addEventListener("click", () => {
  const show = pwInput.type === "password";
  pwInput.type    = show ? "text" : "password";
  eyeIcon.innerHTML = show ? EYE_OFF : EYE_ON;
  toggleBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
});

// ============================================================
// TERMS CHECKBOX — gates the submit button
// ============================================================

const agreeChk  = document.getElementById("agree-terms");
const signupBtn = document.getElementById("signup-btn");

agreeChk?.addEventListener("change", () => {
  signupBtn.disabled = !agreeChk.checked;
});

// ============================================================
// FORM SUBMIT
// ============================================================

const errorEl = document.getElementById("signup-error");

function showError(msg) {
  errorEl.textContent   = msg;
  errorEl.style.display = "";
}
function clearError() {
  errorEl.style.display = "none";
}

async function handleSignup() {
  clearError();

  const firstName = document.getElementById("first-name")?.value.trim();
  const lastName  = document.getElementById("last-name")?.value.trim();
  const email     = document.getElementById("email")?.value.trim();
  const phone     = document.getElementById("phone")?.value.trim();
  const password  = pwInput?.value;

  if (!firstName || !lastName) { showError("Please enter your first and last name."); return; }
  if (!email)                   { showError("Please enter your email address."); return; }
  if (!password || password.length < 6) { showError("Password must be at least 6 characters."); return; }
  if (!agreeChk?.checked) { showError("Please agree to the Terms of Service."); return; }

  signupBtn.disabled    = true;
  signupBtn.textContent = "Creating account…";

  try {
    await api.register({
      first_name   : firstName,
      last_name    : lastName,
      email,
      phone_number : phone,
      password,
    });
    // Redirect to login with the registered flag + context
    location.href = saveProduct
      ? `login.html?registered=1&reason=save&product=${saveProduct}`
      : "login.html?registered=1";
  } catch (err) {
    showError(err.message || "Registration failed. Please try again.");
    signupBtn.disabled    = false;
    signupBtn.textContent = "Create Account →";
  }
}

signupBtn?.addEventListener("click", handleSignup);
pwInput?.addEventListener("keydown", (e) => { if (e.key === "Enter") handleSignup(); });
