/* ============================================================
ЛОГИКА ПРИЛОЖЕНИЯ — ЗОНА ФРОНТЕНД-РАЗРАБОТЧИКА
============================================================ */
document.addEventListener("DOMContentLoaded", function () {

  const form       = document.getElementById("search-form");
  const input      = document.getElementById("region-input");
  const result     = document.getElementById("result");
  const screenMain   = document.getElementById("screen-main");
  const screenRegion = document.getElementById("screen-region");
  const backBtn      = document.getElementById("back-btn");
  const fishPanel = document.getElementById("fish-panel");
  const pondName  = document.getElementById("pond-name");
  const fishList  = document.getElementById("fish-list");
  const panelHint = document.getElementById("panel-placeholder-hint");

  let map = null;
  let activeForecastRequest = 0;
  let lastOpenedPond = null;

  /* ---------- Безопасные обёртки ---------- */
  const Analytics = window.Analytics || { log: function () {} };
  const Settings  = window.Settings  || {
    state: { temp: "C", pressure: "hPa", depth: 3 },
    formatTemp: function (c) { return (c == null ? "—" : Math.round(c) + " °C"); },
    formatPressure: function (h) { return (h == null ? "—" : Math.round(h) + " гПа"); },
    onChange: function () {}
  };

  /* ============================================================
     БЛОК 1. ПОИСК РЕГИОНА
     ============================================================ */
  function normalize(str) {
    return String(str).toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  }

  function findRegion(query) {
    const q = normalize(query);
    return REGIONS.find(function (r) {
      return r.aliases.some(function (a) { return normalize(a) === q; });
    });
  }

  function getPondsForRegion(regionId) {
    const ids = REGION_PONDS[regionId] || [];
    return PONDS.filter(function (p) { return ids.includes(p.id); });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const query = input.value.trim();

    if (query === "") {
      result.textContent = "Введите название региона";
      return;
    }

    const region = findRegion(query);

    if (!region) {
      result.textContent = "Ничего не найдено. Попробуйте: Кузбасс";
      Analytics.log("region_not_found", { query: query });
      return;
    }

    const ponds = getPondsForRegion(region.id);

    if (ponds.length === 0) {
      result.textContent = "В этом регионе пока нет добавленных водоёмов";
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
    activeForecastRequest++;
    screenRegion.classList.add("hidden");
    screenMain.classList.remove("hidden");

    input.value = "";
    result.textContent = "";
    input.focus();

    if (map) { map.remove(); map = null; }
    fishPanel.classList.add("hidden");
    panelHint.classList.remove("hidden");
    fishList.innerHTML = "";
    lastOpenedPond = null;
  });

  /* ============================================================
     БЛОК 3. КАРТА
     ============================================================ */
  function initMap(ponds) {
    if (map) return;

    map = L.map("map").setView([54.75, 87.2], 7);
    map.attributionControl.setPrefix(false);

    L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap, © OpenTopoMap",
      maxZoom: 17,
      subdomains: "abc"
    }).addTo(map);

    ponds.forEach(function (pond) {
      if (!Array.isArray(pond.coords) || pond.coords.length !== 2) {
        console.warn("[app.js] нет координат:", pond.id);
        return;
      }
      L.marker(pond.coords, { title: pond.name })
        .addTo(map)
        .bindPopup(pond.name)
        .on("click", function () { showPond(pond); });
    });

    if (ponds.length > 0) {
      const bounds = L.latLngBounds(ponds.map(function (p) { return p.coords; }));
      map.fitBounds(bounds, { padding: [30, 30] });
    }

    setTimeout(function () { map.invalidateSize(); }, 120);
  }

  /* ============================================================
     БЛОК 4. ПАНЕЛЬ С РЫБАМИ
     ============================================================ */
  async function showPond(pond) {
    const requestId = ++activeForecastRequest;
    lastOpenedPond = pond;

    pondName.textContent = pond.name + " (" + pond.type + ")";
    fishList.textContent = "Получаем погоду и рассчитываем прогноз…";
    panelHint.classList.add("hidden");
    fishPanel.classList.remove("hidden");

    Analytics.log("pond_click", { pondId: pond.id, pondName: pond.name });

    try {
      const weather = await FishCastAnalytics.getWeatherForPond(pond);
      const forecasts = await Promise.all(
        pond.fish.map(function (fish) {
          return FishCastAnalytics.getFishingForecast(pond, fish.name, weather);
        })
      );

      if (requestId !== activeForecastRequest) return;

      const observation = weather.observedAt ? " (" + weather.observedAt + ")" : "";
      const weatherSummary =
        `<div class="forecast-text">Погода${observation}: ` +
        `${Settings.formatTemp(weather.temperatureC)}, ` +
        `давление ${Settings.formatPressure(weather.pressureHpa)}, ` +
        `ветер ${Math.round(weather.windSpeedMps)} м/с</div>`;

      const fishCards = forecasts.map(function (forecast, index) {
        const fish = pond.fish[index];
        const score = Math.max(1, Math.min(5, Math.ceil(forecast.index / 20)));
        const scale = Array.from({ length: 5 }, function (_, i) {
          return '<div class="cell' + (i < score ? " on-" + score : "") + '"></div>';
        }).join("");

        return `
          <div class="fish-card">
            <model-viewer src="${fish.model}" alt="${fish.name}"
                          camera-controls auto-rotate
                          shadow-intensity="1"></model-viewer>
            <div class="fish-info">
              <div class="fish-name">${fish.name}</div>
              <div class="forecast-scale">${scale}</div>
              <div class="forecast-text">Прогноз: ${score} из 5; индекс ${forecast.index}/100</div>
            </div>
          </div>`;
      }).join("");

      const note = forecasts.length > 0
        ? `<div class="forecast-text">${forecasts[0].note}</div>`
        : "";

      fishList.innerHTML = weatherSummary + fishCards + note;
    } catch (error) {
      console.error("[app.js] ошибка прогноза:", error);
      if (requestId === activeForecastRequest) {
        fishList.textContent = "Не удалось получить прогноз: " +
          (error && error.message ? error.message : String(error));
      }
    }
  }

  /* Перерисовка при смене единиц */
  Settings.onChange(function () {
    if (lastOpenedPond && !fishPanel.classList.contains("hidden")) {
      showPond(lastOpenedPond);
    }
  });
});