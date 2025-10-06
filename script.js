// Caring Calendar — client-only app (no server)
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const STORAGE_KEY = "caring_calendar_v1";

const templates = [
  "Movie night 🍿",
  "Evening walk 🌇",
  "Coffee date ☕",
  "Phone call ☎️",
  "Cook together 🍳",
  "Park picnic 🧺",
  "Sunset photoshoot 📸",
  "Read together 📖",
  "Temple visit 🛕",
  "Beach day 🏖️"
];

function loadState() {
  try {
    // URL share: if hash exists, restore from it
    if (location.hash.startsWith("#data=")) {
      const b64 = decodeURIComponent(location.hash.slice(6));
      const json = atob(b64);
      const s = JSON.parse(json);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      // Clear hash so it doesn't keep re-importing
      history.replaceState(null, "", location.pathname);
      return s;
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { plans: [] };
  } catch (e) {
    console.error("Failed to load state", e);
    return { plans: [] };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function renderIdeas() {
  const el = $("#ideaList");
  el.innerHTML = "";
  templates.forEach(t => {
    const btn = document.createElement("button");
    btn.className = "px-3 py-2 bg-white border rounded-xl text-left hover:bg-pink-50";
    btn.textContent = t;
    btn.addEventListener("click", () => $("#title").value = t);
    el.appendChild(btn);
  });
}

function fmtDate(d) {
  try {
    return new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", weekday: "short" });
  } catch { return d; }
}

function renderPlans() {
  const wrap = $("#plans");
  const empty = $("#plansEmpty");
  const q = ($("#search").value || "").toLowerCase();
  const list = (state.plans || []).filter(p => {
    const s = (p.title + " " + (p.notes || "") + " " + (p.withWho || "")).toLowerCase();
    return s.includes(q);
  }).sort((a,b)=> (a.date || "").localeCompare(b.date || "") || (a.startTime || "").localeCompare(b.startTime || ""));

  wrap.innerHTML = "";
  if (!list.length) {
    empty.style.display = "block";
    return;
  }
  empty.style.display = "none";

  list.forEach(p => {
    const card = document.createElement("div");
    card.className = "rounded-2xl border bg-white p-4 shadow-sm";
    const when = p.isAllDay ? "All day" : [p.startTime, p.endTime].filter(Boolean).join("–") || "Time TBD";
    card.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="text-slate-500 text-xs">${fmtDate(p.date)} • ${when}</div>
          <div class="text-lg font-semibold">${escapeHtml(p.title)}</div>
          ${p.withWho ? `<div class="text-sm text-slate-600">With: ${escapeHtml(p.withWho)}</div>` : ""}
          ${p.notes ? `<div class="text-sm mt-1 whitespace-pre-wrap">${escapeHtml(p.notes)}</div>` : ""}
        </div>
        <div class="flex flex-col items-end gap-2">
          <button data-id="${p.id}" class="btn-addcal px-3 py-1 border rounded-xl text-xs">Add to Google</button>
          <button data-id="${p.id}" class="btn-ics px-3 py-1 border rounded-xl text-xs">.ics</button>
          <button data-id="${p.id}" class="btn-del px-3 py-1 border rounded-xl text-xs text-red-600">Delete</button>
        </div>
      </div>
    `;
    wrap.appendChild(card);
  });

  $$(".btn-del").forEach(b => b.addEventListener("click", (e) => {
    const id = e.currentTarget.getAttribute("data-id");
    state.plans = state.plans.filter(p => p.id !== id);
    saveState(state);
    renderPlans();
  }));

  $$(".btn-ics").forEach(b => b.addEventListener("click", (e) => {
    const id = e.currentTarget.getAttribute("data-id");
    const p = state.plans.find(x => x.id === id);
    if (p) downloadICS([p]);
  }));

  $$(".btn-addcal").forEach(b => b.addEventListener("click", (e) => {
    const id = e.currentTarget.getAttribute("data-id");
    const p = state.plans.find(x => x.id === id);
    if (p) openGoogleCal(p);
  }));
}

function escapeHtml(str) {
  return (str || "").replace(/[&<>"']/g, s => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[s]);
}

function toDateTimeLocal(dateStr, timeStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T" + (timeStr || "00:00"));
  return d;
}

function pad(n) { return String(n).padStart(2, "0"); }

function toICSDate(dt) {
  // returns YYYYMMDDTHHMMSSZ in UTC
  const z = new Date(dt);
  return z.getUTCFullYear() + pad(z.getUTCMonth()+1) + pad(z.getUTCDate())
    + "T" + pad(z.getUTCHours()) + pad(z.getUTCMinutes()) + pad(z.getUTCSeconds()) + "Z";
}

function toICSDateAllDay(dateStr) {
  // All-day events use DTSTART;VALUE=DATE:YYYYMMDD and DTEND is next day
  const d = new Date(dateStr + "T00:00:00");
  const y = d.getFullYear(), m = pad(d.getMonth()+1), da = pad(d.getDate());
  const next = new Date(d.getTime() + 86400000);
  const y2 = next.getFullYear(), m2 = pad(next.getMonth()+1), d2 = pad(next.getDate());
  return { start: `${y}${m}${da}`, end: `${y2}${m2}${d2}` };
}

function buildICS(plans) {
  const now = toICSDate(new Date());
  let ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//adarei.com//Caring Calendar//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n";
  plans.forEach(p => {
    ics += "BEGIN:VEVENT\r\n";
    ics += "UID:" + (p.id || uid()) + "@adarei.com\r\n";
    ics += "DTSTAMP:" + now + "\r\n";
    const title = (p.title || "Caring Plan").replace(/\r?\n/g, " ");
    const desc = (p.notes || "") + (p.withWho ? ` (With: ${p.withWho})` : "");
    if (p.isAllDay) {
      const ad = toICSDateAllDay(p.date);
      ics += `DTSTART;VALUE=DATE:${ad.start}\r\nDTEND;VALUE=DATE:${ad.end}\r\n`;
    } else {
      const start = toDateTimeLocal(p.date, p.startTime || "09:00");
      const end = toDateTimeLocal(p.date, p.endTime || p.startTime || "10:00");
      ics += `DTSTART:${toICSDate(start)}\r\nDTEND:${toICSDate(end)}\r\n`;
    }
    ics += "SUMMARY:" + title.replace(/[,\r\n]/g, " ") + "\r\n";
    if (desc) ics += "DESCRIPTION:" + desc.replace(/[,\r\n]/g, " ") + "\r\n";
    if (p.isReminder) {
      ics += "BEGIN:VALARM\r\nTRIGGER:-PT30M\r\nACTION:DISPLAY\r\nDESCRIPTION:Reminder\r\nEND:VALARM\r\n";
    }
    ics += "END:VEVENT\r\n";
  });
  ics += "END:VCALENDAR";
  return ics;
}

function download(filename, content, type="text/plain") {
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 100);
}

function downloadICS(plans) {
  const ics = buildICS(plans);
  download("caring_calendar.ics", ics, "text/calendar");
}

function openGoogleCal(p) {
  // Create a Google Calendar event link
  // For all-day: dates=YYYYMMDD/YYYYMMDD; else: YYYYMMDDTHHMMSSZ/YYYYMMDDTHHMMSSZ
  let dates;
  if (p.isAllDay) {
    const ad = toICSDateAllDay(p.date);
    dates = `${ad.start}/${ad.end}`;
  } else {
    const start = toDateTimeLocal(p.date, p.startTime || "09:00");
    const end = toDateTimeLocal(p.date, p.endTime || p.startTime || "10:00");
    dates = `${toICSDate(start)}/${toICSDate(end)}`;
  }
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: p.title || "Caring plan",
    details: (p.notes || "") + (p.withWho ? ` (With: ${p.withWho})` : ""),
    dates
  });
  const url = "https://www.google.com/calendar/render?" + params.toString();
  window.open(url, "_blank");
}

function exportShareLink() {
  const data = JSON.stringify(state);
  const b64 = btoa(data);
  const url = location.origin + location.pathname + "#data=" + encodeURIComponent(b64);
  navigator.clipboard.writeText(url).then(()=>{
    notify("Share link copied to clipboard!");
  }).catch(()=>{
    prompt("Copy this link:", url);
  });
}

function notify(msg) {
  const d = document.createElement("div");
  d.className = "fixed bottom-4 left-1/2 -translate-x-1/2 bg-black text-white text-sm px-3 py-2 rounded-xl shadow";
  d.textContent = msg;
  document.body.appendChild(d);
  setTimeout(()=>d.remove(), 2000);
}

function clearAll() {
  if (confirm("Reset all plans?")) {
    state = { plans: [] };
    saveState(state);
    renderPlans();
    notify("Cleared.");
  }
}

function initForm() {
  $("#planForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const p = {
      id: uid(),
      title: $("#title").value.trim(),
      date: $("#date").value,
      startTime: $("#startTime").value,
      endTime: $("#endTime").value,
      notes: $("#notes").value.trim(),
      withWho: $("#withWho").value.trim(),
      isAllDay: $("#isAllDay").checked,
      isReminder: $("#isReminder").checked
    };
    if (!p.title || !p.date) {
      alert("Please enter at least a title and date.");
      return;
    }
    state.plans = state.plans || [];
    state.plans.push(p);
    saveState(state);
    renderPlans();
    // reset minimal
    $("#title").value = ""; $("#notes").value = ""; $("#withWho").value = "";
  });

  $("#btnTemplates").addEventListener("click", () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth()+1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    $("#date").value = `${yyyy}-${mm}-${dd}`;
    $("#startTime").value = "19:00";
    $("#title").value = "Movie night 🍿";
    $("#notes").value = "Choose a Sri Lankan classic or a rom-com.";
  });

  $("#btnExportICS").addEventListener("click", () => downloadICS(state.plans || []));
  $("#btnShareLink").addEventListener("click", exportShareLink);
  $("#btnClearAll").addEventListener("click", clearAll);
  $("#search").addEventListener("input", renderPlans);
}

renderIdeas();
renderPlans();
initForm();
