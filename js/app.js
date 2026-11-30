/* ============================================================
ЛОГИКА ПРИЛОЖЕНИЯ — ЗОНА ФРОНТЕНД-РАЗРАБОТЧИКА
─────────────────────────────────────────────────────────
Данные (PONDS, REGIONS, REGION_PONDS) — в js/data.js (тимлид).
Прогноз (computeForecast) — в js/recommendation.js (бэкенд).
Аналитика (Analytics.log) — в js/analytics.js (бэкенд).
Настройки (Settings.*) — в js/settings.js (фронтенд).

Правила:
- Никогда не меняем структуру данных из data.js.
- Все DOM-операции — только через ID/классы, зафиксированные в HTML.
- Перед обращением к внешним модулям проверяем их наличие.
============================================================ */
document.addEventListener("DOMContentLoaded", function () {

  /* ---------- Безопасные обёртки над внешними модулями ---------- */
  var Analytics = window.Analytics && typeof window.Analytics.log === "function"
    ? window.Analytics
    : { log: function () { /* заглушка, пока analytics.js пуст */ } };

  var Settings = window.Settings || {
    state: { temp: "C", pressure: "mmHg", depth: 3 },
    formatTemp: function (c) { return (c == null ? "—" : Math.round(c) + " °C"); },
    formatPressure: function (m) { return (m == null ? "—" : Math.round(m) + " мм рт. ст."); },
    onChange: function () {}
  };

  /* ---------- Ссылки на DOM ---------- */
  var form         = document.getElementById("search-form");
  var input        = document.getElementById("region-input");
  var result       = document.getElementById("result");
  var screenMain   = document.getElementById("screen-main");
  var screenRegion = document.getElementById("screen-region");
  var backBtn      = document.getElementById("back-btn");
  var fishPanel    = document.getElementById("fish-panel");
  var pondName     = document.getElementById("pond-name");
  var fishList     = document.getElementById("fish-list");
  var panelHint    = document.getElementById("panel-placeholder-hint");

  var map = null;

  /* ============================================================
  БЛОК 1. ПОИСК РЕГИОНА
  ============================================================ */
  function normalize(str) {
    return String(str).toLowerCase()
      .replace(/ё/g, "е")
      .replace(/\s+/g, " ")
      .trim();
  }

  function findRegion(query) {
    var q = normalize(query);
    return REGIONS.find(function (r) {
      return r.aliases.some(function (a) { return normalize(a) === q; });
    });
  }

  function getPondsForRegion(regionId) {
    var ids = REGION_PONDS[regionId] || [];
    return PONDS.filter(function (p) { return ids.indexOf(p.id) !== -1; });
  }

  /* ---------- Обработка формы ---------- */
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var query = input.value.trim();

    if (query === "") {
      result.textContent = "Введите название региона";
      input.focus();
      return;
    }

    var region = findRegion(query);

    if (!region) {
      // Whitelist исчерпан: Кузбасс / Кемеровская область / Кемерово / Новосибирск
      result.textContent = "Ничего не найдено. Попробуйте: Кузбасс";
      Analytics.log("region_not_found", { query: query });
      return;
    }

    var ponds = getPondsForRegion(region.id);

    if (ponds.length === 0) {
      result.textContent = "В этом регионе пока нет добавленных водоёмов";
      Analytics.log("region_empty", { regionId: region.id });
      return;
    }

    Analytics.log("search_region", { regionId: region.id, query: query });
    result.textContent = "";
    screenMain.classList.add("hidden");
    screenRegion.classList.remove("hidden");
    initMap(ponds);
  });

  /* ============================================================
  БЛОК 2. ВОЗВРАТ НА ГЛАВНЫЙ ЭКРАН
  ============================================================ */
  backBtn.addEventListener("click", function () {
    screenRegion.classList.add("hidden");
    screenMain.classList.remove("hidden");

    input.value = "";
    result.textContent = "";
    input.focus();

    if (map) {
      map.remove();
      map = null;
    }
    fishPanel.classList.add("hidden");
    panelHint.classList.remove("hidden");
    fishList.innerHTML = "";
  });

  /* ============================================================
  БЛОК 3. КАРТА
  ============================================================ */
  function initMap(ponds) {
    if (map) return;

    // Центр Кузбасса; если водоёмы есть — fitBounds подгонит
    map = L.map("map", { zoomControl: true }).setView([54.75, 87.2], 7);
    map.attributionControl.setPrefix(false);

    L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap, © OpenTopoMap",
      maxZoom: 17,
      subdomains: "abc"
    }).addTo(map);

    ponds.forEach(function (pond) {
      if (!Array.isArray(pond.coords) || pond.coords.length !== 2) {
        console.warn("[app.js] Пропущен водоём без координат:", pond.id);
        return;
      }
      L.marker(pond.coords, { title: pond.name })
        .addTo(map)
        .bindPopup("<b>" + pond.name + "</b><br><i>" + pond.type + "</i>")
        .on("click", function () { showPond(pond); });
    });

    if (ponds.length > 0) {
      var bounds = L.latLngBounds(ponds.map(function (p) { return p.coords; }));
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 });
    }

    // Leaflet некорректно считает размер в скрытом контейнере
    setTimeout(function () { map.invalidateSize(); }, 120);

    // Пересчёт при ресайзе окна
    window.addEventListener("resize", function () {
      if (map) map.invalidateSize();
    });
  }

  /* ============================================================
  БЛОК 4. ПАНЕЛЬ С РЫБАМИ
  ============================================================ */
  function showPond(pond) {
    pondName.textContent = pond.name + " (" + pond.type + ")";

    var html = pond.fish.map(function (fish) {
      var score = 1;
      if (typeof computeForecast === "function") {
        var raw = Number(computeForecast(pond, fish));
        if (Number.isFinite(raw)) {
          score = Math.min(5, Math.max(1, Math.round(raw)));
        }
      }

      var scale = "";
      for (var i = 0; i < 5; i++) {
        scale += '<div class="cell' + (i < score ? " on-" + score : "") + '"></div>';
      }

      // Защита: если модели нет — показываем заглушку вместо битого model-viewer
      var modelHtml;
      if (fish.model && KNOWN_MODELS.indexOf(fish.model) !== -1) {
        modelHtml = '<model-viewer src="' + fish.model + '" alt="' + fish.name +
                    '" camera-controls auto-rotate shadow-intensity="1"' +
                    ' style="width:120px;height:120px;background:#eef3fa;border-radius:10px;"></model-viewer>';
      } else {
        modelHtml = '<div class="model-placeholder" title="3D-модель недоступна">🐟</div>';
      }

      return '<div class="fish-card">' +
               modelHtml +
               '<div class="fish-info">' +
                 '<div class="fish-name">' + fish.name + '</div>' +
                 '<div class="forecast-scale">' + scale + '</div>' +
                 '<div class="forecast-text">Прогноз клёва: ' + score + ' из 5</div>' +
               '</div>' +
             '</div>';
    }).join("");

    fishList.innerHTML = html;
    panelHint.classList.add("hidden");
    fishPanel.classList.remove("hidden");

    Analytics.log("pond_click", { pondId: pond.id, pondName: pond.name });
  }

  /* ---------- Список реально существующих .glb в папке models/ ---------- */
  /* Синхронизируется с тимлидом при добавлении новых моделей. */
  var KNOWN_MODELS = [
    "models/carp.glb",
    "models/lesh.glb",
    "models/plotva.glb",
    "models/Shuka.glb",
    "models/silver carp.glb"
  ];

  /* ---------- Подписка на смену единиц (перерисовка прогноза) ---------- */
  Settings.onChange(function () {
    // Если панель рыб открыта — перерисуем с новыми единицами
    if (!fishPanel.classList.contains("hidden") && pondName.textContent) {
      // В будущем здесь будет пересчёт с учётом Settings.formatTemp/Pressure
      // Пока — просто лог, чтобы видеть, что событие доходит
      console.log("[app] settings changed, ready to re-render forecast");
    }
  });
});