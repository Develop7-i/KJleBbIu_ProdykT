/* ============================================================
   Демонстрационный прогноз клёва.
   Профили и веса — эвристика, а не научно подтверждённая модель.
   ============================================================ */
(function (global) {
  "use strict";

  const API_URL = "https://api.open-meteo.com/v1/forecast";
  const WEIGHTS = {
    temperature: 0.35,
    pressure: 0.25,
    wind: 0.20,
    season: 0.20
  };
  const PROFILE_NOTE =
    "Демонстрационная эвристика; профили рыб и коэффициенты не являются научно подтверждённым прогнозом.";

  const FISH_PROFILES = {
    "окунь": {
      temperature: { optimum: 18, range: 18 },
      pressure: { optimum: 1013, range: 25 },
      wind: { optimum: 3, range: 6 },
      seasons: { winter: 55, spring: 80, summer: 90, autumn: 85 }
    },
    "карась": {
      temperature: { optimum: 22, range: 18 },
      pressure: { optimum: 1012, range: 25 },
      wind: { optimum: 2, range: 6 },
      seasons: { winter: 25, spring: 80, summer: 100, autumn: 60 }
    },
    "щука": {
      temperature: { optimum: 16, range: 18 },
      pressure: { optimum: 1014, range: 25 },
      wind: { optimum: 3, range: 7 },
      seasons: { winter: 45, spring: 90, summer: 65, autumn: 100 }
    },
    "лещ": {
      temperature: { optimum: 19, range: 17 },
      pressure: { optimum: 1013, range: 22 },
      wind: { optimum: 2, range: 6 },
      seasons: { winter: 35, spring: 75, summer: 95, autumn: 75 }
    },
    "карп": {
      temperature: { optimum: 23, range: 17 },
      pressure: { optimum: 1012, range: 24 },
      wind: { optimum: 2, range: 6 },
      seasons: { winter: 20, spring: 75, summer: 100, autumn: 55 }
    },
    "судак": {
      temperature: { optimum: 17, range: 18 },
      pressure: { optimum: 1014, range: 24 },
      wind: { optimum: 3, range: 7 },
      seasons: { winter: 65, spring: 80, summer: 70, autumn: 95 }
    },
    "плотва": {
      temperature: { optimum: 18, range: 18 },
      pressure: { optimum: 1013, range: 25 },
      wind: { optimum: 2, range: 6 },
      seasons: { winter: 60, spring: 90, summer: 75, autumn: 80 }
    },
    "хариус": {
      temperature: { optimum: 13, range: 15 },
      pressure: { optimum: 1015, range: 22 },
      wind: { optimum: 2, range: 5 },
      seasons: { winter: 35, spring: 80, summer: 75, autumn: 95 }
    },
    "налим": {
      temperature: { optimum: 8, range: 15 },
      pressure: { optimum: 1014, range: 24 },
      wind: { optimum: 3, range: 7 },
      seasons: { winter: 100, spring: 55, summer: 20, autumn: 90 }
    }
  };

  function getProfile(fishSpecies) {
    if (typeof fishSpecies !== "string" || fishSpecies.trim() === "") {
      throw new TypeError("Укажите вид рыбы строкой.");
    }

    const profile = FISH_PROFILES[fishSpecies.trim().toLocaleLowerCase("ru-RU")];
    if (!profile) {
      throw new RangeError("Нет демонстрационного профиля для вида: " + fishSpecies);
    }
    return profile;
  }

  function validatePond(pond) {
    if (!pond || typeof pond !== "object") {
      throw new TypeError("Не передан водоём.");
    }
    if (!Array.isArray(pond.coords) || pond.coords.length !== 2) {
      throw new TypeError("У водоёма должны быть координаты [широта, долгота].");
    }

    const latitude = pond.coords[0];
    const longitude = pond.coords[1];
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new RangeError("Некорректная широта водоёма.");
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new RangeError("Некорректная долгота водоёма.");
    }

    return { latitude: latitude, longitude: longitude };
  }

  function validateWeather(weather) {
    if (!weather || typeof weather !== "object") {
      throw new TypeError("Не переданы данные погоды.");
    }
    if (!Number.isFinite(weather.temperatureC)) {
      throw new Error("В ответе погоды отсутствует корректная температура.");
    }
    if (!Number.isFinite(weather.pressureHpa) || weather.pressureHpa <= 0) {
      throw new Error("В ответе погоды отсутствует корректное давление.");
    }
    if (!Number.isFinite(weather.windSpeedMps) || weather.windSpeedMps < 0) {
      throw new Error("В ответе погоды отсутствует корректная скорость ветра.");
    }
  }

  function getCurrentSeason(date) {
    const currentDate = date === undefined ? new Date() : date;
    if (!(currentDate instanceof Date) || !Number.isFinite(currentDate.getTime())) {
      throw new TypeError("Дата сезона должна быть корректным объектом Date.");
    }

    const month = currentDate.getMonth();
    if (month === 11 || month <= 1) return "winter";
    if (month <= 4) return "spring";
    if (month <= 7) return "summer";
    return "autumn";
  }

  function scoreByOptimum(value, preference) {
    return Math.max(0, Math.min(100,
      100 * (1 - Math.abs(value - preference.optimum) / preference.range)
    ));
  }

  function calculateScores(weather, profile, season) {
    validateWeather(weather);

    const scores = {
      temperature: scoreByOptimum(weather.temperatureC, profile.temperature),
      pressure: scoreByOptimum(weather.pressureHpa, profile.pressure),
      wind: scoreByOptimum(weather.windSpeedMps, profile.wind),
      season: profile.seasons[season]
    };
    const index = Math.round(Math.max(0, Math.min(100,
      WEIGHTS.temperature * scores.temperature
      + WEIGHTS.pressure * scores.pressure
      + WEIGHTS.wind * scores.wind
      + WEIGHTS.season * scores.season
    )));

    return { index: index, componentScores: scores };
  }

  async function getWeatherForPond(pond) {
    const coordinates = validatePond(pond);
    const params = new URLSearchParams({
      latitude: String(coordinates.latitude),
      longitude: String(coordinates.longitude),
      current: "temperature_2m,pressure_msl,wind_speed_10m",
      wind_speed_unit: "ms"
    });

    const response = await global.fetch(API_URL + "?" + params.toString());
    if (!response.ok) {
      throw new Error("Open-Meteo вернул HTTP " + response.status + ".");
    }

    const payload = await response.json();
    const current = payload && payload.current;
    if (!current || typeof current !== "object") {
      throw new Error("В ответе Open-Meteo отсутствует блок current.");
    }
    if (!Number.isFinite(current.temperature_2m)
        || !Number.isFinite(current.pressure_msl)
        || !Number.isFinite(current.wind_speed_10m)) {
      throw new Error("В ответе Open-Meteo отсутствуют корректные погодные значения.");
    }

    const weather = {
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      temperatureC: current.temperature_2m,
      pressureHpa: current.pressure_msl,
      windSpeedMps: current.wind_speed_10m,
      observedAt: typeof current.time === "string" ? current.time : null,
      units: {
        temperature: "°C",
        pressure: "hPa",
        windSpeed: "m/s"
      }
    };
    validateWeather(weather);
    return weather;
  }

  async function calculateFishingIndex(pond, fishSpecies, weather) {
    validatePond(pond);
    const profile = getProfile(fishSpecies);
    const conditions = weather === undefined
      ? await getWeatherForPond(pond)
      : weather;
    const season = getCurrentSeason();
    return calculateScores(conditions, profile, season).index;
  }

  async function getFishingForecast(pond, fishSpecies, suppliedWeather) {
    const coordinates = validatePond(pond);
    const profile = getProfile(fishSpecies);
    const weather = suppliedWeather === undefined
      ? await getWeatherForPond(pond)
      : suppliedWeather;
    validateWeather(weather);
    if (weather.latitude !== coordinates.latitude
        || weather.longitude !== coordinates.longitude) {
      throw new RangeError("Погодные данные относятся к другим координатам.");
    }

    const season = getCurrentSeason();
    const result = calculateScores(weather, profile, season);

    return {
      pond: {
        id: typeof pond.id === "string" ? pond.id : null,
        name: typeof pond.name === "string" ? pond.name : null
      },
      fishSpecies: fishSpecies.trim(),
      season: season,
      weather: weather,
      componentScores: result.componentScores,
      index: result.index,
      isDemonstrationHeuristic: true,
      note: PROFILE_NOTE
    };
  }

  global.Analytics = Object.freeze({
    log: function (eventName, details) {
      if (typeof eventName !== "string" || eventName.trim() === "") {
        throw new TypeError("Название события аналитики должно быть непустой строкой.");
      }
      global.console.info("[Analytics]", eventName, details || {});
    }
  });

  global.FishCastAnalytics = Object.freeze({
    getWeatherForPond: getWeatherForPond,
    calculateFishingIndex: calculateFishingIndex,
    getFishingForecast: getFishingForecast,
    getCurrentSeason: getCurrentSeason
  });
})(window);