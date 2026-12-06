/* ============================================================
СПРАВОЧНИК ВОДОЁМОВ И РЕГИОНОВ — ФАЙЛ ДАННЫХ
Владелец: тимлид. Только данные, без логики.
============================================================ */

const PONDS = [
  /* ---------- Озёра Тисульского района ---------- */
  {
    id: "berchikul",
    name: "Озеро Большой Берчикуль",
    type: "озеро",
    coords: [55.6110, 88.3438],
    fish: [
      { name: "Окунь",  model: "models/Perch.glb" },
      { name: "Карась", model: "models/silver_carp.glb" },
      { name: "Щука",   model: "models/Shuka.glb" },
      { name: "Лещ",    model: "models/lesh.glb" }
    ]
  },
  {
    id: "pustoe",
    name: "Озеро Пустое",
    type: "озеро",
    coords: [55.7441, 88.1915],
    fish: [
      { name: "Карп",   model: "models/carp.glb" },
      { name: "Окунь",  model: "models/Perch.glb" }
    ]
  },

  /* ---------- Озёра западной части области ---------- */
  {
    id: "tanay",
    name: "Озеро Танай (пруд Танаев)",
    type: "озеро",
    coords: [54.7778, 85.0221],
    fish: [
      { name: "Карась", model: "models/silver_carp.glb" },
      { name: "Окунь",  model: "models/Perch.glb" },
      { name: "Щука",   model: "models/Shuka.glb" }
    ]
  },
  {
    id: "aprelka",
    name: "Озеро Апрелька",
    type: "озеро",
    coords: [54.5195, 85.3355],
    fish: [
      { name: "Карась", model: "models/silver_carp.glb" },
      { name: "Окунь",  model: "models/Perch.glb" }
    ]
  },
  {
    id: "goluboe",
    name: "Голубое озеро",
    type: "озеро",
    coords: [53.1068, 87.2975],
    fish: [
      { name: "Карась", model: "models/silver_carp.glb" },
      { name: "Окунь",  model: "models/Perch.glb" }
    ]
  },

  /* ---------- Водохранилища ---------- */
  {
    id: "belovskoe",
    name: "Беловское водохранилище",
    type: "водохранилище",
    coords: [54.4114, 86.5106],
    fish: [
      { name: "Лещ",    model: "models/lesh.glb" },
      { name: "Плотва", model: "models/plotva.glb" },
      { name: "Окунь",  model: "models/Perch.glb" }
      // Судак убран: models/zander.glb отсутствует в репозитории
    ]
  },
  {
    id: "yurginskoe",
    name: "Юргинское водохранилище",
    type: "водохранилище",
    coords: [55.6906, 84.9584],
    fish: [
      { name: "Карась", model: "models/silver_carp.glb" },
      { name: "Плотва", model: "models/plotva.glb" },
      { name: "Окунь",  model: "models/Perch.glb" }
    ]
  },

  /* ---------- Реки ---------- */
  {
    id: "tom-kemerovo",
    name: "Река Томь (у Кемерова)",
    type: "река",
    coords: [54.99, 86.00],
    fish: [
      { name: "Щука", model: "models/Shuka.glb" }
      // Хариус и налим убраны: grayling.glb / burbot.glb отсутствуют
    ]
  },
  {
    id: "kiya-mariinsk",
    name: "Река Кия (у Мариинска)",
    type: "река",
    coords: [56.2145, 87.7750],
    fish: [
      { name: "Щука",  model: "models/Shuka.glb" },
      { name: "Окунь", model: "models/Perch.glb" }
    ]
  },
  {
    id: "kondoma-novokuznetsk",
    name: "Река Кондома (у Новокузнецка)",
    type: "река",
    coords: [53.76, 87.11],
    fish: [
      { name: "Щука", model: "models/Shuka.glb" }
    ]
  }
];

const REGIONS = [
  {
    id: "kuzbass",
    name: "Кемеровская область (Кузбасс)",
    aliases: [
      "кузбасс",
      "кемеровская область",
      "кемеровская обл",
      "кемеровская",
      "кемерово",
      "кемеровская область (кузбасс)"
    ]
  },
  {
    id: "novosibirsk",
    name: "Новосибирская область",
    aliases: [
      "новосибирск",
      "новосибирская область",
      "новосибирская обл"
    ]
  }
];

const REGION_PONDS = {
  kuzbass: [
    "berchikul", "pustoe", "tanay", "aprelka", "goluboe",
    "belovskoe", "yurginskoe",
    "tom-kemerovo", "kiya-mariinsk", "kondoma-novokuznetsk"
  ],
  novosibirsk: []
};