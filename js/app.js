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
  const autocomplete = document.getElementById("autocomplete");
  const weatherWidget = document.getElementById("weather-widget");
  const funFact = document.getElementById("fun-fact");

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

  /* ---------- Факты про рыб из проекта (ротация каждые 10 сек) ---------- */
  const funFacts = [
    "🐟 Окунь — хищник, охотится стаями и может поймать добычу размером с себя.",
    "🦈 Щука может вырасти до 1.5 метров и весить более 30 кг!",
    "🎣 Карась — одна из самых неприхотливых рыб, живёт даже в маленьких прудах.",
    "🌊 Лещ предпочитает глубокие места с илистым дном и тихим течением.",
    "🐠 Карп — одна из самых умных рыб, быстро привыкает к месту кормёжки.",
    "🌡️ Плотва активнее всего клюёт при температуре воды 12-18°C.",
    "💨 Активный клёв обычно при стабильном атмосферном давлении 750-760 мм рт. ст."
  ];

  let currentFactIndex = 0;

  function showFact(index) {
    funFact.classList.add("fade-out");
    setTimeout(function () {
      funFact.textContent = funFacts[index];
      funFact.classList.remove("fade-out");
    }, 500);
  }

  // Показать первый факт сразу
  showFact(0);

  // Ротация каждые 10 секунд
  setInterval(function () {
    currentFactIndex = (currentFactIndex + 1) % funFacts.length;
    showFact(currentFactIndex);
  }, 10000);

  /* ---------- Параллакс сцены ---------- */
  const scene = document.getElementById("scene");
  const fisherman = document.getElementById("fisherman");
  const birds = document.querySelectorAll(".bird");
  const fishes = document.querySelectorAll(".fish");

  document.addEventListener("mousemove", function (e) {
    const x = (e.clientX / window.innerWidth - 0.5) * 2;
    const y = (e.clientY / window.innerHeight - 0.5) * 2;

    scene.querySelectorAll(".sun").forEach(el => {
      el.style.transform = `translate(${x * 10}px, ${y * 10}px)`;
    });
    birds.forEach((el, i) => {
      el.style.transform = `translate(${x * (15 + i * 5)}px, ${y * (15 + i * 5)}px)`;
    });
    fishes.forEach((el, i) => {
      el.style.transform = `translate(${x * (20 + i * 10)}px, ${y * (20 + i * 10)}px)`;
    });
  });

  /* ---------- Интерактивность рыбака ---------- */
  fisherman.addEventListener("click", function () {
    this.style.animation = "none";
    setTimeout(() => {
      this.style.animation = "fishPull 1s ease-in-out";
    }, 10);
  });

  /* ---------- Автодополнение ---------- */
  const allAliases = [];
  REGIONS.forEach(region => {
    region.aliases.forEach(alias => {
      allAliases.push({ text: alias, regionId: region.id });
    });
  });

  input.addEventListener("input", function () {
    const query = this.value.trim().toLowerCase();
    if (query.length < 2) {
      autocomplete.classList.remove("active");
      return;
    }

    const matches = allAliases.filter(a => a.text.toLowerCase().includes(query));
    
    if (matches.length === 0) {
      autocomplete.classList.remove("active");
      return;
    }

    autocomplete.innerHTML = matches.map(m => `
      <div class="autocomplete-item" data-region="${m.regionId}" data-text="${m.text}">
        <strong>${m.text}</strong>
      </div>
    `).join("");

    autocomplete.classList.add("active");

    autocomplete.querySelectorAll(".autocomplete-item").forEach(item => {
      item.addEventListener("click", function () {
        input.value = this.dataset.text;
        autocomplete.classList.remove("active");
        form.dispatchEvent(new Event("submit"));
      });
    });
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".search-wrapper")) {
      autocomplete.classList.remove("active");
    }
  });

  /* ---------- Загрузка погоды ---------- */
  async function loadWeather() {
    try {
      const response = await fetch("https://api.open-meteo.com/v1/forecast?latitude=54.75&longitude=87.2&current=temperature_2m,pressure_msl,wind_speed_10m&wind_speed_unit=ms");
      if (!response.ok) throw new Error("Ошибка загрузки");
      
      const data = await response.json();
      const current = data.current;
      
      const temp = Settings.formatTemp(current.temperature_2m);
      const pressure = Settings.formatPressure(current.pressure_msl);
      const wind = Math.round(current.wind_speed_10m);
      
      weatherWidget.innerHTML = `
        <div class="weather-content">
          <div class="weather-temp">${temp}</div>
          <div class="weather-details">
            <div>💨 Ветер: ${wind} м/с</div>
            <div>🌡️ Давление: ${pressure}</div>
          </div>
        </div>
      `;
    } catch (error) {
      weatherWidget.innerHTML = '<div class="weather-loading">Не удалось загрузить</div>';
    }
  }

  loadWeather();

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
    screenRegion.scrollTop = 0;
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
    fishList.innerHTML = '<div class="forecast-text">Получаем погоду и рассчитываем прогноз…</div>';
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
        fishList.innerHTML = '<div class="forecast-text">Не удалось получить прогноз: ' +
          (error && error.message ? error.message : String(error)) + '</div>';
      }
    }
  }

  /* Перерисовка при смене единиц */
  Settings.onChange(function () {
    if (lastOpenedPond && !fishPanel.classList.contains("hidden")) {
      showPond(lastOpenedPond);
    }
    loadWeather();
  });
});