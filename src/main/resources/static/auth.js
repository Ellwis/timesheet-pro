"use strict";
const $ = id => document.getElementById(id);

async function request(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        headers: {"Content-Type": "application/json", ...(options.headers || {})},
        ...options
    });
    const body = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.message || "عملیات ناموفق بود.");
    return body;
}

function applyTheme(theme) {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
}

applyTheme(localStorage.getItem("theme") === "dark" ? "dark" : "light");
$("authThemeBtn").addEventListener("click", () => applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark"));

document.querySelector(".password-toggle").addEventListener("click", event => {
    const input = $("password");
    input.type = input.type === "password" ? "text" : "password";
    event.currentTarget.textContent = input.type === "password" ? "نمایش" : "مخفی";
});

async function redirectAuthenticatedUser() {
    try {
        await request("/api/auth/me");
        location.replace("/dashboard.html");
    } catch (_) {
        // User is not authenticated. Stay on the current page.
    }
}

const loginForm = $("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();
        const button = $("submitButton");
        const error = $("authError");
        button.disabled = true;
        error.textContent = "";
        try {
            await request("/api/auth/login", {
                method: "POST",
                body: JSON.stringify({username: $("username").value.trim(), password: $("password").value})
            });
            location.replace("/dashboard.html");
        } catch (e) {
            error.textContent = e.message;
        } finally {
            button.disabled = false;
        }
    });
}

const registerForm = $("registerForm");
if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();
        const button = $("submitButton");
        const error = $("authError");
        button.disabled = true;
        error.textContent = "";
        try {
            await request("/api/auth/register", {
                method: "POST",
                body: JSON.stringify({
                    displayName: $("displayName").value.trim(),
                    username: $("username").value.trim(),
                    password: $("password").value
                })
            });
            location.replace("/login.html?registered=1");
        } catch (e) {
            error.textContent = e.message;
        } finally {
            button.disabled = false;
        }
    });
}

if (new URLSearchParams(location.search).get("registered") === "1" && $("authError")) {
    $("authError").classList.add("success");
    $("authError").textContent = "ثبت‌نام انجام شد. حالا وارد حساب شو.";
}

redirectAuthenticatedUser();
