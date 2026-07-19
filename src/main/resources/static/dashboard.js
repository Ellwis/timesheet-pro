"use strict";

const $ = id => document.getElementById(id);
const state = {
    me: null,
    calendarJalali: null,
    calendarDays: [],
    report: null,
    clockTimer: null
};

const pad = value => String(value).padStart(2, "0");
const persianDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const persianNumber = new Intl.NumberFormat("fa-IR");
const localIso = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const today = () => localIso(new Date());
const toPersianDigits = value => String(value ?? "").replace(/\d/g, digit => persianDigits[Number(digit)]);
const toEnglishDigits = value => String(value ?? "").replace(/[۰-۹]/g, digit => String(persianDigits.indexOf(digit)));
const formatTime = value => value ? toPersianDigits(value) : "—";
const formatJalaliDate = (value, options = {year: "numeric", month: "long", day: "numeric"}) => {
    const date = typeof value === "string" ? new Date(`${value}T12:00:00`) : value;
    return date.toLocaleDateString("fa-IR-u-ca-persian", options);
};
const formatJalaliCompact = iso => formatJalaliDate(iso, {year: "numeric", month: "2-digit", day: "2-digit"});
const formatJalaliMonthTitle = iso => formatJalaliDate(iso, {year: "numeric", month: "long"});
const jalaliToGregorian = (jy, jm, jd) => {
    let year = jy - 979;
    let month = jm - 1;
    let day = jd - 1;
    let jDayNo = 365 * year + Math.floor(year / 33) * 8 + Math.floor(((year % 33) + 3) / 4);
    for (let i = 0; i < month; i++) jDayNo += i < 6 ? 31 : 30;
    jDayNo += day;
    let gDayNo = jDayNo + 79;
    let gy = 1600 + 400 * Math.floor(gDayNo / 146097);
    gDayNo %= 146097;
    let leap = true;
    if (gDayNo >= 36525) {
        gDayNo--;
        gy += 100 * Math.floor(gDayNo / 36524);
        gDayNo %= 36524;
        if (gDayNo >= 365) gDayNo++;
        else leap = false;
    }
    gy += 4 * Math.floor(gDayNo / 1461);
    gDayNo %= 1461;
    if (gDayNo >= 366) {
        leap = false;
        gDayNo--;
        gy += Math.floor(gDayNo / 365);
        gDayNo %= 365;
    }
    const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let gm = 0;
    while (gm < 12 && gDayNo >= monthDays[gm]) {
        gDayNo -= monthDays[gm];
        gm++;
    }
    return {gy, gm: gm + 1, gd: gDayNo + 1};
};
const gregorianToJalali = (gy, gm, gd) => {
    const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let year = gy - 1600;
    let month = gm - 1;
    let day = gd - 1;
    let gDayNo = 365 * year + Math.floor((year + 3) / 4) - Math.floor((year + 99) / 100) + Math.floor((year + 399) / 400);
    for (let i = 0; i < month; i++) gDayNo += monthDays[i];
    if (month > 1 && ((gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0)) gDayNo++;
    gDayNo += day;
    let jDayNo = gDayNo - 79;
    const jNp = Math.floor(jDayNo / 12053);
    jDayNo %= 12053;
    let jy = 979 + 33 * jNp + 4 * Math.floor(jDayNo / 1461);
    jDayNo %= 1461;
    if (jDayNo >= 366) {
        jy += Math.floor((jDayNo - 1) / 365);
        jDayNo = (jDayNo - 1) % 365;
    }
    const jMonthDays = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];
    let jm = 0;
    while (jm < 11 && jDayNo >= jMonthDays[jm]) {
        jDayNo -= jMonthDays[jm];
        jm++;
    }
    return {jy, jm: jm + 1, jd: jDayNo + 1};
};
const getJalaliPartsFromIso = iso => {
    const [gy, gm, gd] = iso.split("-").map(Number);
    return gregorianToJalali(gy, gm, gd);
};
const jalaliMonthLength = (jy, jm) => {
    const firstDay = jalaliToGregorian(jy, jm, 1);
    const nextMonth = jm === 12 ? {jy: jy + 1, jm: 1} : {jy, jm: jm + 1};
    const nextFirst = jalaliToGregorian(nextMonth.jy, nextMonth.jm, 1);
    const firstDate = new Date(firstDay.gy, firstDay.gm - 1, firstDay.gd);
    const nextDate = new Date(nextFirst.gy, nextFirst.gm - 1, nextFirst.gd);
    return Math.round((nextDate - firstDate) / 86400000);
};
const jalaliToIso = (jy, jm, jd) => {
    const {gy, gm, gd} = jalaliToGregorian(jy, jm, jd);
    return `${gy}-${pad(gm)}-${pad(gd)}`;
};
const normalizeWorkPeriod = fromIso => {
    const [year, month, day] = fromIso.split("-").map(Number);
    const start = day >= 20 ? new Date(year, month - 1, 20) : new Date(year, month - 2, 20);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 20);
    return {from: localIso(start), to: localIso(end)};
};
const parseJalaliInput = value => {
    const normalized = toEnglishDigits(value).replaceAll("-", "/").trim();
    const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (!match) return null;
    const jy = Number(match[1]);
    const jm = Number(match[2]);
    const jd = Number(match[3]);
    if (jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;
    if (jm > 6 && jd > 30) return null;
    if (jm === 12 && jd > 30) return null;
    const {gy, gm, gd} = jalaliToGregorian(jy, jm, jd);
    const iso = `${gy}-${pad(gm)}-${pad(gd)}`;
    return formatJalaliCompact(iso) === `${toPersianDigits(match[1])}/${toPersianDigits(pad(jm))}/${toPersianDigits(pad(jd))}` ? iso : null;
};
const setJalaliInputValue = (id, iso) => {
    $(id).value = iso ? formatJalaliCompact(iso) : "";
};
const getJalaliInputValue = id => parseJalaliInput($(id).value);
const addMinutesToTime = (time, minutesToAdd) => {
    if (!time) return null;
    const [hours, minutes] = time.split(":").map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
    const total = hours * 60 + minutes + minutesToAdd;
    const normalized = ((total % 1440) + 1440) % 1440;
    return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
};
const formatMinutes = minutes => {
    const safe = Math.max(0, Number(minutes) || 0);
    return toPersianDigits(`${Math.floor(safe / 60)}:${pad(safe % 60)}`);
};

async function api(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        headers: {"Content-Type": "application/json", ...(options.headers || {})},
        ...options
    });
    const body = response.status === 204 ? null : await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 401) {
            location.replace("/login.html");
        }
        throw new Error(body?.message || `خطای ${response.status}`);
    }
    return body;
}

function applyTheme(theme) {
    const dark = theme === "dark";
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
    const button = $("themeBtn");
    if (button) button.textContent = dark ? "حالت روشن" : "حالت تاریک";
    if (state.report) requestAnimationFrame(() => drawCharts(state.report));
}

function toggleTheme() {
    applyTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
}

function card(label, value, tone = "") {
    return `<article class="metric-card ${tone}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`;
}

function toast(message, type = "") {
    const element = $("toast");
    element.textContent = message;
    element.className = type ? `show ${type}` : "show";
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { element.className = ""; }, 3200);
}

function escapeHtml(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function setButtonBusy(button, busy, busyText) {
    if (!button) return;
    button.dataset.label ||= button.textContent;
    button.disabled = busy;
    button.textContent = busy ? busyText : button.dataset.label;
}

function initializeShell() {
    applyTheme(localStorage.getItem("theme") === "dark" ? "dark" : "light");
    $("themeBtn").addEventListener("click", toggleTheme);
    $("logoutBtn").addEventListener("click", async () => {
        try {
            await api("/api/auth/logout", {method: "POST"});
        } finally {
            location.replace("/login.html");
        }
    });

    document.querySelectorAll("[data-page]").forEach(button => {
        button.addEventListener("click", async () => {
            document.querySelectorAll("[data-page]").forEach(item => item.classList.toggle("active", item === button));
            document.querySelectorAll(".page").forEach(page => { page.hidden = page.id !== button.dataset.page; });
            $("pageTitle").textContent = button.dataset.title || button.textContent.trim();
            if (button.dataset.page === "report") await loadReport();
            if (button.dataset.page === "timesheet") await loadCalendar();
        });
    });

    const updateClock = () => {
        $("clock").textContent = new Date().toLocaleTimeString("fa-IR", {hour: "2-digit", minute: "2-digit"});
    };
    updateClock();
    state.clockTimer = setInterval(updateClock, 1000);
    $("todayDate").textContent = formatJalaliDate(new Date(), {weekday: "long", year: "numeric", month: "long", day: "numeric"});
    setJalaliInputValue("leaveDate", today());
    state.calendarJalali = getJalaliPartsFromIso(today());
}

async function quickAction(url, button) {
    setButtonBusy(button, true, "در حال ثبت...");
    try {
        await api(url, {method: "POST"});
        toast("با موفقیت ثبت شد.", "success");
        await Promise.all([loadToday(), loadCalendar()]);
    } catch (error) {
        toast(error.message, "error");
    } finally {
        setButtonBusy(button, false, "");
    }
}

async function loadToday() {
    const day = await api(`/api/timesheet/${today()}`);
    $("todayCards").innerHTML = [
        card("ساعت ورود", formatTime(day.checkIn), "primary"),
        card("ساعت خروج", formatTime(day.checkOut)),
        card("کارکرد امروز", formatMinutes(day.workedMinutes), "green"),
        card("اضافه‌کار", formatMinutes(day.overtimeMinutes), "amber"),
        card("کسری کار", formatMinutes(day.shortageMinutes), "red")
    ].join("");

    $("todayProgressText").textContent = `${formatMinutes(day.creditedMinutes)} از ۸:۴۸`;
    const percent = Math.min(100, Math.round((day.creditedMinutes / Math.max(1, day.requiredMinutes)) * 100));
    $("todayProgressBar").style.width = `${percent}%`;
    $("todayStatusText").textContent = day.checkIn && day.checkOut
        ? "ثبت امروز کامل شده است."
        : day.checkIn
            ? "ورود ثبت شده؛ خروج را فراموش نکن."
            : "هنوز ورود امروز ثبت نشده است.";
    const leaveBy = day.checkIn ? addMinutesToTime(day.checkIn, day.requiredMinutes || 0) : null;
    $("leaveByText").textContent = day.checkIn
        ? day.checkOut
            ? formatTime(day.checkOut)
            : formatTime(leaveBy)
        : "—";
    $("leaveByHint").textContent = day.checkIn
        ? day.checkOut
            ? "خروج امروز ثبت شده است."
            : "اگر بدون مرخصی ادامه بدهی، این زمان برای خروج پیشنهاد می‌شود."
        : "بعد از ثبت ورود، زمان تقریبی خروج اینجا نمایش داده می‌شود.";
}

function calendarBounds() {
    const {jy, jm} = state.calendarJalali;
    const daysInMonth = jalaliMonthLength(jy, jm);
    const firstIso = jalaliToIso(jy, jm, 1);
    const lastIso = jalaliToIso(jy, jm, daysInMonth);
    const firstDate = new Date(`${firstIso}T12:00:00`);
    return {jy, jm, daysInMonth, firstIso, lastIso, firstDate};
}

async function loadCalendar() {
    if (!state.me) return;
    const {jy, jm, daysInMonth, firstIso, lastIso, firstDate} = calendarBounds();
    state.calendarDays = await api(`/api/timesheet?from=${firstIso}&to=${lastIso}`);
    $("calendarTitle").textContent = formatJalaliMonthTitle(firstIso);
    renderCalendar({jy, jm, daysInMonth, firstDate});
}

function renderCalendar({jy, jm, daysInMonth, firstDate}) {
    const grid = $("calendarGrid");
    const byDate = new Map(state.calendarDays.map(day => [day.date, day]));
    const saturdayIndex = (firstDate.getDay() + 1) % 7;
    let html = "";

    for (let index = 0; index < saturdayIndex; index++) {
        html += '<button class="calendar-day outside" disabled></button>';
    }

    for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
        const iso = jalaliToIso(jy, jm, dayNumber);
        const day = byDate.get(iso) || {};
        const classes = [];
        if (day.leaveMinutes > 0) classes.push("leave-state");
        else if (day.checkIn && day.checkOut) classes.push("complete");
        else if (day.checkIn || day.checkOut) classes.push("partial");
        if (iso === today()) classes.push("today");
        const jalaliLabel = `${toPersianDigits(String(dayNumber))} ${formatJalaliDate(iso, {month: "short"})}`;

        const status = day.checkIn && day.checkOut
            ? `کارکرد ${formatMinutes(day.workedMinutes)}`
            : day.leaveMinutes
                ? `مرخصی ${formatMinutes(day.leaveMinutes)}`
                : day.checkIn ? "ورود ثبت شده" : "بدون ثبت";

        html += `<button class="calendar-day ${classes.join(" ")}" data-date="${iso}">
            <span class="day-number">${persianNumber.format(dayNumber)}</span>
            <span class="day-label">${escapeHtml(jalaliLabel)}</span>
            <span class="day-times">${escapeHtml(formatTime(day.checkIn))} تا ${escapeHtml(formatTime(day.checkOut))}</span>
            <span class="day-status">${escapeHtml(status)}</span>
        </button>`;
    }

    grid.innerHTML = html;
    grid.querySelectorAll("[data-date]").forEach(button => {
        button.addEventListener("click", () => openDayModal(button.dataset.date));
    });
}

async function openDayModal(date) {
    try {
        const day = await api(`/api/timesheet/${date}`);
        $("modalDate").value = date;
        $("modalDateTitle").textContent = formatJalaliDate(date, {weekday: "long", year: "numeric", month: "long", day: "numeric"});
        $("modalCheckIn").value = day.checkIn || "";
        $("modalCheckOut").value = day.checkOut || "";
        $("modalNote").value = day.note || "";
        $("modalDaySummary").innerHTML = card("کارکرد", formatMinutes(day.workedMinutes)) + card("اضافه‌کار", formatMinutes(day.overtimeMinutes)) + card("کسری", formatMinutes(day.shortageMinutes));
        $("dayModal").hidden = false;
    } catch (error) {
        toast(error.message, "error");
    }
}

async function saveModalDay() {
    const button = $("saveModalDay");
    setButtonBusy(button, true, "در حال ذخیره...");
    try {
        const date = $("modalDate").value;
        await api(`/api/timesheet/${date}`, {
            method: "PUT",
            body: JSON.stringify({
                checkIn: $("modalCheckIn").value || null,
                checkOut: $("modalCheckOut").value || null,
                note: $("modalNote").value.trim()
            })
        });
        $("dayModal").hidden = true;
        toast("کارکرد روز ذخیره شد.", "success");
        await loadCalendar();
        if (date === today()) await loadToday();
    } catch (error) {
        toast(error.message, "error");
    } finally {
        setButtonBusy(button, false, "");
    }
}

function syncLeaveFields() {
    const hourly = $("leaveType").value === "HOURLY";
    document.querySelectorAll(".hourly").forEach(element => { element.hidden = !hourly; });
}

async function saveLeave() {
    const button = $("saveLeaveBtn");
    setButtonBusy(button, true, "در حال ثبت...");
    try {
        const leaveDate = getJalaliInputValue("leaveDate");
        if (!leaveDate) throw new Error("تاریخ مرخصی را به صورت جلالی و معتبر وارد کن.");
        await api("/api/leaves", {
            method: "POST",
            body: JSON.stringify({
                date: leaveDate,
                type: $("leaveType").value,
                startTime: $("leaveStart").value || null,
                endTime: $("leaveEnd").value || null,
                description: $("leaveDesc").value.trim()
            })
        });
        toast("مرخصی ثبت شد.", "success");
        $("leaveDesc").value = "";
        await Promise.all([loadLeaves(), loadCalendar(), loadToday()]);
    } catch (error) {
        toast(error.message, "error");
    } finally {
        setButtonBusy(button, false, "");
    }
}

async function loadLeaves() {
    if (!state.me) return;
    const fromDate = new Date();
    fromDate.setFullYear(fromDate.getFullYear() - 1);
    const list = await api(`/api/leaves?from=${localIso(fromDate)}&to=${today()}`);
    $("leaveTable").innerHTML = list.length
        ? `<table><thead><tr><th>تاریخ</th><th>نوع</th><th>مدت</th><th>توضیح</th><th></th></tr></thead><tbody>${list.map(leave => `<tr><td>${escapeHtml(formatJalaliCompact(leave.date))}</td><td>${leave.type === "DAILY" ? "روزانه" : "ساعتی"}</td><td>${formatMinutes(leave.minutes)}</td><td>${escapeHtml(leave.description || "—")}</td><td><button class="table-action danger" data-delete-leave="${leave.id}">حذف</button></td></tr>`).join("")}</tbody></table>`
        : '<div class="empty-panel">هنوز مرخصی ثبت نشده است.</div>';
    $("leaveTable").querySelectorAll("[data-delete-leave]").forEach(button => {
        button.addEventListener("click", () => deleteLeave(button.dataset.deleteLeave));
    });
}

async function deleteLeave(id) {
    try {
        await api(`/api/leaves/${id}`, {method: "DELETE"});
        toast("مرخصی حذف شد.", "success");
        await Promise.all([loadLeaves(), loadCalendar(), loadToday()]);
    } catch (error) {
        toast(error.message, "error");
    }
}

async function setCurrentPeriod() {
    if (!state.me) return;
    const period = await api("/api/reports/current-period");
    setJalaliInputValue("reportFrom", period.from);
    setJalaliInputValue("reportTo", period.to);
    $("periodLabel").textContent = `دوره ${formatJalaliCompact(period.from)} تا ${formatJalaliCompact(period.to)}`;
}

async function loadReport() {
    const fromInput = getJalaliInputValue("reportFrom");
    const toInput = getJalaliInputValue("reportTo");
    if (!fromInput || !toInput) return;
    const normalized = normalizeWorkPeriod(fromInput);
    if (normalized.to !== toInput) {
        toast("بازه گزارش باید از روز ۲۰ تا ۲۰ ماه بعد باشد.", "error");
        return;
    }
    const {from, to} = normalized;
    if (!from || !to) return;
    try {
        const report = await api(`/api/reports/summary?from=${from}&to=${to}`);
        state.report = report;
        setJalaliInputValue("reportFrom", from);
        setJalaliInputValue("reportTo", to);
        $("periodLabel").textContent = `بازه گزارش: ${formatJalaliCompact(from)} تا ${formatJalaliCompact(to)}`;
        $("reportCards").innerHTML = [
            card("کارکرد", formatMinutes(report.workedMinutes), "primary"),
            card("مرخصی", formatMinutes(report.leaveMinutes), "green"),
            card("اضافه‌کار", formatMinutes(report.overtimeMinutes), "amber"),
            card("کسری", formatMinutes(report.shortageMinutes), "red"),
            card("تأخیر", formatMinutes(report.lateMinutes))
        ].join("");
        $("reportTable").innerHTML = `<table><thead><tr><th>تاریخ</th><th>ورود</th><th>خروج</th><th>کارکرد</th><th>مرخصی</th><th>اضافه‌کار</th><th>کسری</th></tr></thead><tbody>${report.days.map(day => `<tr><td>${escapeHtml(formatJalaliCompact(day.date))}</td><td>${escapeHtml(formatTime(day.checkIn))}</td><td>${escapeHtml(formatTime(day.checkOut))}</td><td>${formatMinutes(day.workedMinutes)}</td><td>${formatMinutes(day.leaveMinutes)}</td><td>${formatMinutes(day.overtimeMinutes)}</td><td>${formatMinutes(day.shortageMinutes)}</td></tr>`).join("")}</tbody></table>`;
        requestAnimationFrame(() => drawCharts(report));
    } catch (error) {
        toast(error.message, "error");
    }
}

function setupCanvas(id) {
    const canvas = $(id);
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(300, rect.width);
    canvas.width = width * ratio;
    canvas.height = 240 * ratio;
    const context = canvas.getContext("2d");
    context.scale(ratio, ratio);
    context.clearRect(0, 0, width, 240);
    return {context, width, height: 240};
}

function colors() {
    const style = getComputedStyle(document.documentElement);
    return {
        ink: style.getPropertyValue("--ink").trim(),
        muted: style.getPropertyValue("--muted").trim(),
        line: style.getPropertyValue("--line").trim(),
        primary: style.getPropertyValue("--primary").trim(),
        green: style.getPropertyValue("--green").trim(),
        amber: style.getPropertyValue("--amber").trim(),
        red: style.getPropertyValue("--red").trim()
    };
}

function drawCharts(report) {
    drawBars(report.days);
    drawDonut(report);
    drawBalance(report.days);
    renderChartMeta(report);
}

function drawBars(days) {
    const {context, width, height} = setupCanvas("workedChart");
    const palette = colors();
    const data = days.map(day => day.workedMinutes / 60);
    const max = Math.max(9, ...data);
    const padding = 30;
    const barWidth = (width - padding * 2) / Math.max(1, data.length);
    context.strokeStyle = palette.line;
    context.beginPath();
    context.moveTo(padding, 12);
    context.lineTo(padding, height - 30);
    context.lineTo(width - 10, height - 30);
    context.stroke();
    data.forEach((value, index) => {
        const barHeight = (height - 58) * value / max;
        context.fillStyle = palette.primary;
        context.fillRect(padding + index * barWidth + 2, height - 30 - barHeight, Math.max(3, barWidth - 5), barHeight);
        if (barWidth > 24) {
            context.fillStyle = palette.muted;
            context.font = "11px sans-serif";
            context.textAlign = "center";
            context.fillText(toPersianDigits(String(index + 1)), padding + index * barWidth + (barWidth / 2), height - 12);
        }
    });
    context.textAlign = "start";
}

function drawDonut(report) {
    const {context, width} = setupCanvas("summaryChart");
    const palette = colors();
    const values = [report.workedMinutes, report.leaveMinutes, report.overtimeMinutes, report.shortageMinutes];
    const chartColors = [palette.primary, palette.green, palette.amber, palette.red];
    const total = Math.max(1, values.reduce((sum, value) => sum + value, 0));
    const centerX = width / 2;
    const centerY = 105;
    let start = -Math.PI / 2;
    values.forEach((value, index) => {
        const end = start + Math.PI * 2 * value / total;
        context.beginPath();
        context.strokeStyle = chartColors[index];
        context.lineWidth = 24;
        context.arc(centerX, centerY, 72, start, end);
        context.stroke();
        start = end;
    });
    context.fillStyle = palette.ink;
    context.textAlign = "center";
    context.font = "bold 17px sans-serif";
    context.fillText(formatMinutes(report.workedMinutes), centerX, 110);
    context.font = "11px sans-serif";
    context.fillStyle = palette.muted;
    context.fillText("کارکرد کل", centerX, 129);
    context.textAlign = "start";
}

function drawBalance(days) {
    const {context, width, height} = setupCanvas("balanceChart");
    const palette = colors();
    const padding = 32;
    const max = Math.max(60, ...days.flatMap(day => [day.overtimeMinutes, day.shortageMinutes]));
    const barWidth = (width - padding * 2) / Math.max(1, days.length);
    context.strokeStyle = palette.line;
    context.beginPath();
    context.moveTo(padding, height / 2);
    context.lineTo(width - 10, height / 2);
    context.stroke();
    days.forEach((day, index) => {
        const overtimeHeight = (height / 2 - 20) * day.overtimeMinutes / max;
        const shortageHeight = (height / 2 - 20) * day.shortageMinutes / max;
        context.fillStyle = palette.green;
        context.fillRect(padding + index * barWidth + 2, height / 2 - overtimeHeight, Math.max(3, barWidth / 2 - 3), overtimeHeight);
        context.fillStyle = palette.red;
        context.fillRect(padding + index * barWidth + barWidth / 2, height / 2, Math.max(3, barWidth / 2 - 3), shortageHeight);
    });
}

function renderChartMeta(report) {
    const peakDay = report.days.reduce((best, day) => day.workedMinutes > (best?.workedMinutes ?? -1) ? day : best, null);
    const overtimeDay = report.days.reduce((best, day) => day.overtimeMinutes > (best?.overtimeMinutes ?? -1) ? day : best, null);
    const shortageDay = report.days.reduce((best, day) => day.shortageMinutes > (best?.shortageMinutes ?? -1) ? day : best, null);
    $("workedChartMeta").innerHTML = [
        metaCard("بیشترین کارکرد", peakDay ? formatMinutes(peakDay.workedMinutes) : "۰:۰۰", peakDay ? formatJalaliCompact(peakDay.date) : "—"),
        metaCard("روزهای ثبت‌شده", persianNumber.format(report.days.length), "روز در این بازه")
    ].join("");
    $("summaryChartMeta").innerHTML = [
        metaCard("کارکرد کل", formatMinutes(report.workedMinutes), "جمع ساعات دوره"),
        metaCard("مرخصی کل", formatMinutes(report.leaveMinutes), "جمع مرخصی دوره")
    ].join("");
    $("balanceChartMeta").innerHTML = [
        metaCard("بیشترین اضافه‌کار", overtimeDay ? formatMinutes(overtimeDay.overtimeMinutes) : "۰:۰۰", overtimeDay ? formatJalaliCompact(overtimeDay.date) : "—"),
        metaCard("بیشترین کسری", shortageDay ? formatMinutes(shortageDay.shortageMinutes) : "۰:۰۰", shortageDay ? formatJalaliCompact(shortageDay.date) : "—")
    ].join("");
}

function metaCard(label, value, detail) {
    return `<div class="chart-meta-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></div>`;
}

function bindActions() {
    $("checkInBtn").addEventListener("click", event => quickAction("/api/timesheet/check-in", event.currentTarget));
    $("checkOutBtn").addEventListener("click", event => quickAction("/api/timesheet/check-out", event.currentTarget));
    $("prevMonth").addEventListener("click", () => {
        if (state.calendarJalali.jm === 1) state.calendarJalali = {jy: state.calendarJalali.jy - 1, jm: 12, jd: 1};
        else state.calendarJalali = {jy: state.calendarJalali.jy, jm: state.calendarJalali.jm - 1, jd: 1};
        loadCalendar();
    });
    $("nextMonth").addEventListener("click", () => {
        if (state.calendarJalali.jm === 12) state.calendarJalali = {jy: state.calendarJalali.jy + 1, jm: 1, jd: 1};
        else state.calendarJalali = {jy: state.calendarJalali.jy, jm: state.calendarJalali.jm + 1, jd: 1};
        loadCalendar();
    });
    document.querySelectorAll("[data-close-modal]").forEach(element => {
        element.addEventListener("click", () => { $("dayModal").hidden = true; });
    });
    $("saveModalDay").addEventListener("click", saveModalDay);
    $("leaveType").addEventListener("change", syncLeaveFields);
    $("saveLeaveBtn").addEventListener("click", saveLeave);
    $("currentPeriodBtn").addEventListener("click", async () => { await setCurrentPeriod(); await loadReport(); });
    $("loadReportBtn").addEventListener("click", loadReport);
    $("reportFrom").addEventListener("change", () => {
        const from = getJalaliInputValue("reportFrom");
        if (!from) return;
        setJalaliInputValue("reportFrom", normalizeWorkPeriod(from).from);
        setJalaliInputValue("reportTo", normalizeWorkPeriod(from).to);
    });
    $("csvBtn").addEventListener("click", () => {
        const from = getJalaliInputValue("reportFrom");
        const to = getJalaliInputValue("reportTo");
        if (!from || !to) {
            toast("بازه گزارش را به صورت جلالی و معتبر وارد کن.", "error");
            return;
        }
        const normalized = normalizeWorkPeriod(from);
        if (normalized.to !== to) {
            toast("خروجی گزارش فقط برای بازه ۲۰ تا ۲۰ ماه بعد مجاز است.", "error");
            return;
        }
        location.href = `/api/reports/csv?from=${normalized.from}&to=${normalized.to}`;
    });
    window.addEventListener("resize", () => state.report && drawCharts(state.report));
}

async function bootDashboard() {
    initializeShell();
    bindActions();
    syncLeaveFields();
    try {
        state.me = await api("/api/auth/me");
        $("welcome").textContent = `${state.me.displayName}، خلاصه وضعیت امروزت آماده است.`;
        $("userInitial").textContent = (state.me.displayName || state.me.username || "U").trim().charAt(0).toUpperCase();
        $("userName").textContent = state.me.displayName;
        await Promise.all([loadToday(), loadCalendar(), loadLeaves(), setCurrentPeriod()]);
    } catch (error) {
        if (!location.pathname.endsWith("login.html")) location.replace("/login.html");
    }
}

bootDashboard();
