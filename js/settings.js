/* ============================================================
НАСТРОЙКИ — ЗОНА ФРОНТЕНД-РАЗРАБОТЧИКА
============================================================ */
(function () {
  "use strict";

  var STORAGE_KEY = "klevy_prognoz_settings_v1";
  var DEFAULTS = { notify: false, temp: "C", pressure: "hPa", depth: 3 };

  var state = Object.assign({}, DEFAULTS);
  var listeners = [];

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        Object.keys(DEFAULTS).forEach(function (k) {
          if (parsed.hasOwnProperty(k)) state[k] = parsed[k];
        });
      }
    } catch (e) {
      console.warn("[settings] не удалось загрузить:", e);
    }
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn("[settings] не удалось сохранить:", e); }
  }

  /* ---------- Конвертеры ---------- */
  /* На вход ВСЕГДА приходят «сырые» значения из analytics.js:
     температура — в °C, давление — в гПа. */
  function formatTemp(celsius) {
    if (celsius == null || isNaN(celsius)) return "—";
    var c = Number(celsius);
    if (state.temp === "F") {
      return Math.round(c * 9 / 5 + 32) + " °F";
    }
    return Math.round(c) + " °C";
  }

  function formatPressure(hPa) {
    if (hPa == null || isNaN(hPa)) return "—";
    var hp = Number(hPa);
    if (state.pressure === "mmHg") {
      return Math.round(hp * 0.750062) + " мм рт. ст.";
    }
    return Math.round(hp) + " гПа";
  }

  /* ---------- Публичный API ---------- */
  window.Settings = {
    get state() { return Object.assign({}, state); },
    formatTemp: formatTemp,
    formatPressure: formatPressure,
    onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); },
    set: function (partial) {
      var changed = false;
      Object.keys(partial).forEach(function (k) {
        if (DEFAULTS.hasOwnProperty(k) && state[k] !== partial[k]) {
          state[k] = partial[k];
          changed = true;
        }
      });
      if (changed) { save(); emit(); }
    }
  };

  function emit() {
    var snapshot = Object.assign({}, state);
    listeners.forEach(function (fn) {
      try { fn(snapshot); } catch (e) { console.error("[settings] listener:", e); }
    });
    document.dispatchEvent(new CustomEvent("settings:change", { detail: snapshot }));
  }

  /* ---------- UI ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    load();

    var toggle  = document.getElementById("settings-toggle");
    var panel   = document.getElementById("settings-panel");
    var closeBt = document.getElementById("settings-close");
    var notify  = document.getElementById("opt-notify");
    var temp    = document.getElementById("opt-temp");
    var press   = document.getElementById("opt-pressure");
    var depth   = document.getElementById("opt-depth");
    var depthV  = document.getElementById("depth-value");

    if (!toggle || !panel) return;

    notify.checked = !!state.notify;
    temp.value     = state.temp;
    press.value    = state.pressure;
    depth.value    = state.depth;
    updateDepthLabel();

    function updateDepthLabel() {
      if (depthV) depthV.textContent = state.depth + " дн.";
    }

    function openPanel()  { panel.classList.remove("hidden"); }
    function closePanel() { panel.classList.add("hidden"); }

    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      panel.classList.contains("hidden") ? openPanel() : closePanel();
    });
    if (closeBt) closeBt.addEventListener("click", closePanel);

    document.addEventListener("click", function (e) {
      if (!panel.classList.contains("hidden") &&
          !panel.contains(e.target) && !toggle.contains(e.target)) {
        closePanel();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.classList.contains("hidden")) closePanel();
    });

    notify.addEventListener("change", function () {
      state.notify = notify.checked;
      if (state.notify && "Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().then(function (perm) {
          if (perm !== "granted") { notify.checked = false; state.notify = false; }
          save(); emit();
        });
      } else { save(); emit(); }
    });

    temp.addEventListener("change", function () { state.temp = temp.value; save(); emit(); });
    press.addEventListener("change", function () { state.pressure = press.value; save(); emit(); });

    depth.addEventListener("input", function () { state.depth = Number(depth.value); updateDepthLabel(); });
    depth.addEventListener("change", function () { save(); emit(); });
  });
})();