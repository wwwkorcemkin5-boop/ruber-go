
/* =====================================================
   RUBER GO — ОСНОВНАЯ ЛОГИКА
   Поездки / Ожидание / Автомобили / Фото / История / PDF
===================================================== */

"use strict";

/* -----------------------------------------------------
   1. НАСТРОЙКИ И ДАННЫЕ
----------------------------------------------------- */

const STORAGE_KEY = "ruberGoData";
const PHOTO_DB_NAME = "ruberGoPhotos";
const PHOTO_STORE_NAME = "photos";

const WAIT_PRICE_PER_SECOND = 1;

const DEFAULT_DATA = {
  firstName: "",
  lastName: "",
  middleName: "",
  phone: "",
  email: "",

  tariff: {
    perMinute: 0,
    nightSurcharge: 0,
    nightStart: "22:00",
    nightEnd: "06:00",
    holidaySurcharge: 0,
    otherSurcharge: 0
  },

  vehicles: [],
  selectedVehicleId: null,
  trips: []
};

let appData = loadData();

let activeTrip = null;
let tripTimer = null;
let toastTimer = null;
let currentPhotoUrl = null;
let photoDatabasePromise = null;


/* -----------------------------------------------------
   2. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
----------------------------------------------------- */

function byId(id) {
  return document.getElementById(id);
}

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const replacements = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return replacements[character];
  });
}

function formatMoney(value) {
  return Math.round(safeNumber(value)).toLocaleString("ru-RU");
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Дата неизвестна";
  }

  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function formatTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function formatDuration(seconds) {
  seconds = Math.max(0, Math.floor(safeNumber(seconds)));

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours} ч ${minutes} мин`;
  }

  if (minutes > 0) {
    return `${minutes} мин ${remainingSeconds} сек`;
  }

  return `${remainingSeconds} сек`;
}

function showToast(message) {
  const toast = byId("toast");

  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}


/* -----------------------------------------------------
   3. ЗАГРУЗКА И СОХРАНЕНИЕ ДАННЫХ
----------------------------------------------------- */

function createDefaultVehicle() {
  return {
    id: makeId(),
    name: "",
    year: "",
    number: "",
    color: "",
    photoKey: null
  };
}

function loadData() {
  let saved = {};

  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw) {
      saved = JSON.parse(raw) || {};
    }
  } catch (error) {
    console.error("Ошибка чтения данных:", error);
  }

  const data = {
    ...DEFAULT_DATA,
    ...saved
  };

  data.tariff = {
    ...DEFAULT_DATA.tariff,
    ...(saved.tariff || {})
  };

  data.trips = Array.isArray(saved.trips)
    ? saved.trips
    : [];

  data.vehicles = Array.isArray(saved.vehicles)
    ? saved.vehicles
    : [];

  /*
    Перенос старого профиля в список автомобилей.
    Старые поездки при этом сохраняются.
  */

  if (data.vehicles.length === 0 && (saved.car || saved.carName || saved.carNumber)) {
    data.vehicles.push({
      id: makeId(),
      name: saved.car || saved.carName || "",
      year: saved.carYear || "",
      number: saved.carNumber || "",
      color: saved.carColor || "",
      photoKey: null
    });
  }

  if (data.vehicles.length === 0) {
    data.vehicles.push(createDefaultVehicle());
  }

  const selectedExists = data.vehicles.some(
    vehicle => vehicle.id === data.selectedVehicleId
  );

  if (!selectedExists) {
    data.selectedVehicleId = data.vehicles[0].id;
  }

  return data;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    return true;
  } catch (error) {
    console.error("Ошибка сохранения:", error);
    showToast("Не удалось сохранить данные. Проверьте память телефона.");
    return false;
  }
}

function getSelectedVehicle() {
  return appData.vehicles.find(
    vehicle => vehicle.id === appData.selectedVehicleId
  ) || appData.vehicles[0] || null;
}


/* -----------------------------------------------------
   4. НАВИГАЦИЯ
----------------------------------------------------- */

const pages = [
  "homePage",
  "historyPage",
  "chatPage",
  "profilePage"
];

function openPage(pageId) {
  if (activeTrip && pageId !== "homePage") {
    showToast("Сначала завершите текущую поездку");
    return;
  }

  pages.forEach(id => {
    const page = byId(id);

    if (page) {
      page.classList.toggle("active", id === pageId);
    }
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  if (pageId === "historyPage") {
    renderHistory();
  }

  if (pageId === "profilePage") {
    showProfileMenu();
  }
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

if (byId("avatarButton")) {
  byId("avatarButton").addEventListener("click", () => {
    openPage("profilePage");
  });
}


/* -----------------------------------------------------
   5. ПРОФИЛЬ
----------------------------------------------------- */

function getDriverName() {
  const parts = [
    appData.firstName,
    appData.lastName,
    appData.middleName
  ].filter(Boolean);

  return parts.join(" ") || "Водитель";
}

function loadPersonalData() {
  const fields = {
    firstName: appData.firstName,
    lastName: appData.lastName,
    middleName: appData.middleName,
    phone: appData.phone,
    email: appData.email
  };

  Object.entries(fields).forEach(([id, value]) => {
    if (byId(id)) {
      byId(id).value = value || "";
    }
  });

  updateDriverDisplay();
}

function updateDriverDisplay() {
  const name = getDriverName();

  if (byId("driverGreeting")) {
    byId("driverGreeting").textContent =
      appData.firstName
        ? `Привет, ${appData.firstName}!`
        : "Привет, водитель!";
  }

  if (byId("profileDisplayName")) {
    byId("profileDisplayName").textContent = name;
  }

  const initial = appData.firstName
    ? appData.firstName.charAt(0).toUpperCase()
    : "R";

  if (byId("avatarButton")) {
    byId("avatarButton").textContent = initial;
  }

  if (byId("profileAvatar")) {
    byId("profileAvatar").textContent = initial;
  }
}

if (byId("savePersonal")) {
  byId("savePersonal").addEventListener("click", () => {
    appData.firstName = byId("firstName").value.trim();
    appData.lastName = byId("lastName").value.trim();
    appData.middleName = byId("middleName").value.trim();
    appData.phone = byId("phone").value.trim();
    appData.email = byId("email").value.trim();

    saveData();
    updateDriverDisplay();

    showToast("Личные данные сохранены");
  });
}


/* -----------------------------------------------------
   6. РАЗДЕЛЫ ПРОФИЛЯ
----------------------------------------------------- */

function showProfileMenu() {
  if (byId("profileMenu")) {
    byId("profileMenu").hidden = false;
  }

  document.querySelectorAll(".profile-section").forEach(section => {
    section.classList.remove("active");
  });
}

function openProfileSection(sectionId) {
  if (byId("profileMenu")) {
    byId("profileMenu").hidden = true;
  }

  document.querySelectorAll(".profile-section").forEach(section => {
    section.classList.toggle("active", section.id === sectionId);
  });

  if (sectionId === "vehicleSection") {
    loadVehicleForm();
    renderVehicleList();
    loadCarPhoto();
  }

  if (sectionId === "tariffSection") {
    loadTariff();
  }

  if (sectionId === "reportsSection") {
    updateReport();
  }
}

document.querySelectorAll("[data-profile-section]").forEach(button => {
  button.addEventListener("click", () => {
    openProfileSection(button.dataset.profileSection);
  });
});

document.querySelectorAll(".back-button").forEach(button => {
  button.addEventListener("click", showProfileMenu);
});


/* -----------------------------------------------------
   7. АВТОМОБИЛИ
----------------------------------------------------- */

function updateVehicleHeader() {
  const vehicle = getSelectedVehicle();

  const name = vehicle && vehicle.name
    ? vehicle.name
    : "Добавить автомобиль";

  const number = vehicle && vehicle.number
    ? vehicle.number
    : "Мои автомобили";

  if (byId("headerCarName")) {
    byId("headerCarName").textContent = name;
  }

  if (byId("headerCarNumber")) {
    byId("headerCarNumber").textContent = number;
  }

  if (byId("homeCarName")) {
    byId("homeCarName").textContent = name;
  }

  if (byId("homeCarTitle")) {
    byId("homeCarTitle").textContent = name;
  }

  if (byId("homeCarHint")) {
    byId("homeCarHint").textContent = number;
  }

  renderVehicleDropdown();
}

function loadVehicleForm() {
  const vehicle = getSelectedVehicle();

  if (!vehicle) {
    return;
  }

  if (byId("carName")) byId("carName").value = vehicle.name || "";
  if (byId("carYear")) byId("carYear").value = vehicle.year || "";
  if (byId("carNumber")) byId("carNumber").value = vehicle.number || "";
  if (byId("carColor")) byId("carColor").value = vehicle.color || "";
}

function saveVehicleForm() {
  let vehicle = getSelectedVehicle();

  if (!vehicle) {
    vehicle = createDefaultVehicle();
    appData.vehicles.push(vehicle);
    appData.selectedVehicleId = vehicle.id;
  }

  vehicle.name = byId("carName").value.trim();
  vehicle.year = byId("carYear").value.trim();
  vehicle.number = byId("carNumber").value.trim().toUpperCase();
  vehicle.color = byId("carColor").value.trim();

  saveData();

  updateVehicleHeader();
  renderVehicleList();
  loadCarPhoto();

  showToast("Автомобиль сохранён");
}

if (byId("saveVehicle")) {
  byId("saveVehicle").addEventListener("click", saveVehicleForm);
}

function addNewVehicle() {
  const vehicle = createDefaultVehicle();

  appData.vehicles.push(vehicle);
  appData.selectedVehicleId = vehicle.id;

  saveData();

  updateVehicleHeader();
  loadVehicleForm();
  renderVehicleList();
  loadCarPhoto();

  openProfileSection("vehicleSection");

  showToast("Новый автомобиль добавлен");
}

if (byId("addVehicleButton")) {
  byId("addVehicleButton").addEventListener("click", addNewVehicle);
}

if (byId("addCarFromHome")) {
  byId("addCarFromHome").addEventListener("click", () => {
    openPage("profilePage");
    openProfileSection("vehicleSection");
  });
}

function renderVehicleDropdown() {
  const list = byId("vehicleDropdownList");

  if (!list) return;

  list.innerHTML = "";

  appData.vehicles.forEach(vehicle => {
    const item = document.createElement("button");

    item.type = "button";
    item.className = "vehicle-dropdown-item";

    if (vehicle.id === appData.selectedVehicleId) {
      item.classList.add("selected");
    }

    item.innerHTML = `
      <span class="vehicle-dropdown-item-icon">🚘</span>
      <span class="vehicle-dropdown-item-text">
        <strong>${escapeHTML(vehicle.name || "Новый автомобиль")}</strong>
        <small>${escapeHTML(vehicle.number || "Номер не указан")}</small>
      </span>
      ${vehicle.id === appData.selectedVehicleId
        ? '<span class="vehicle-dropdown-check">✓</span>'
        : ""}
    `;

    item.addEventListener("click", () => {
      appData.selectedVehicleId = vehicle.id;

      saveData();

      updateVehicleHeader();
      loadVehicleForm();
      loadCarPhoto();

      closeVehicleDropdown();
    });

    list.appendChild(item);
  });
}

function renderVehicleList() {
  const container = byId("profileVehicleList");

  if (!container) return;

  container.innerHTML = "";

  appData.vehicles.forEach((vehicle, index) => {
    const item = document.createElement("div");

    item.className = "history-item";

    item.innerHTML = `
      <div class="history-item-header">
        <strong>${escapeHTML(vehicle.name || "Новый автомобиль")}</strong>
        <span class="history-item-arrow">
          ${vehicle.id === appData.selectedVehicleId ? "✓" : "›"}
        </span>
      </div>
      <div class="history-item-info">
        <span>№ ${escapeHTML(vehicle.number || "не указан")}</span>
        <span>${escapeHTML(vehicle.year || "Год не указан")}</span>
      </div>
      <div class="history-item-footer">
        <span>${vehicle.id === appData.selectedVehicleId ? "Выбран для поездок" : "Нажмите, чтобы выбрать"}</span>
        <span>${index + 1} / ${appData.vehicles.length}</span>
      </div>
    `;

    item.addEventListener("click", () => {
      appData.selectedVehicleId = vehicle.id;

      saveData();
      updateVehicleHeader();
      loadVehicleForm();
      loadCarPhoto();

      renderVehicleList();
      showToast("Автомобиль выбран");
    });

    container.appendChild(item);
  });
}

function closeVehicleDropdown() {
  const switcher = byId("vehicleSwitcher");
  const button = byId("vehicleSwitcherButton");

  if (switcher) {
    switcher.classList.remove("open");
  }

  if (button) {
    button.setAttribute("aria-expanded", "false");
  }
}

if (byId("vehicleSwitcherButton")) {
  byId("vehicleSwitcherButton").addEventListener("click", event => {
    event.stopPropagation();

    const switcher = byId("vehicleSwitcher");
    const isOpen = switcher.classList.toggle("open");

    byId("vehicleSwitcherButton").setAttribute(
      "aria-expanded",
      String(isOpen)
    );
  });
}

document.addEventListener("click", event => {
  const switcher = byId("vehicleSwitcher");

  if (switcher && !switcher.contains(event.target)) {
    closeVehicleDropdown();
  }
});


/* -----------------------------------------------------
   8. ФОТО АВТОМОБИЛЯ — INDEXEDDB
----------------------------------------------------- */

function openPhotoDatabase() {
  if (photoDatabasePromise) {
    return photoDatabasePromise;
  }

  photoDatabasePromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("Браузер не поддерживает IndexedDB"));
      return;
    }

    const request = indexedDB.open(PHOTO_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(PHOTO_STORE_NAME)) {
        database.createObjectStore(PHOTO_STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      database.onversionchange = () => {
        database.close();
      };

      resolve(database);
    };

    request.onerror = () => {
      photoDatabasePromise = null;
      reject(request.error || new Error("Не удалось открыть хранилище фото"));
    };

    request.onblocked = () => {
      console.warn("Открытие хранилища фото заблокировано");
    };
  });

  return photoDatabasePromise;
}

async function savePhotoToDatabase(key, blob) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    let transaction;

    try {
      transaction = database.transaction(
        PHOTO_STORE_NAME,
        "readwrite"
      );

      transaction.objectStore(PHOTO_STORE_NAME).put(blob, key);

      transaction.oncomplete = () => resolve(true);

      transaction.onerror = () => {
        reject(transaction.error || new Error("Ошибка записи фотографии"));
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error("Сохранение фотографии отменено"));
      };
    } catch (error) {
      reject(error);
    }
  });
}

async function getPhotoFromDatabase(key) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readonly"
    );

    const request = transaction.objectStore(PHOTO_STORE_NAME).get(key);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function deletePhotoFromDatabase(key) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE_NAME).delete(key);

    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function optimizeImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const maxSize = 1400;

        const ratio = Math.min(
          1,
          maxSize / Math.max(image.width, image.height)
        );

        const width = Math.max(1, Math.round(image.width * ratio));
        const height = Math.max(1, Math.round(image.height * ratio));

        const canvas = document.createElement("canvas");

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");

        if (!context) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Не удалось обработать изображение"));
          return;
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);

        canvas.toBlob(blob => {
          URL.revokeObjectURL(objectUrl);

          if (!blob) {
            reject(new Error("Не удалось сжать фотографию"));
            return;
          }

          resolve(blob);
        }, "image/jpeg", 0.82);

      } catch (error) {
        URL.revokeObjectURL(objectUrl);
        reject(error);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Не удалось прочитать изображение"));
    };

    image.src = objectUrl;
  });
}

async function loadCarPhoto() {
  const vehicle = getSelectedVehicle();

  const image = byId("vehiclePhoto");
  const placeholder = byId("vehiclePhotoPlaceholder");

  const homeImage = byId("homeCarPhoto");
  const homePlaceholder = byId("homeCarPlaceholder");

  if (!vehicle || !vehicle.photoKey) {
    if (image) image.hidden = true;
    if (placeholder) placeholder.hidden = false;

    if (homeImage) homeImage.hidden = true;
    if (homePlaceholder) homePlaceholder.hidden = false;

    if (currentPhotoUrl) {
      URL.revokeObjectURL(currentPhotoUrl);
      currentPhotoUrl = null;
    }

    return;
  }

  try {
    const blob = await getPhotoFromDatabase(vehicle.photoKey);

    if (!blob) {
      throw new Error("Фотография не найдена в хранилище");
    }

    if (currentPhotoUrl) {
      URL.revokeObjectURL(currentPhotoUrl);
    }

    currentPhotoUrl = URL.createObjectURL(blob);

    if (image) {
      image.src = currentPhotoUrl;
      image.hidden = false;
    }

    if (placeholder) {
      placeholder.hidden = true;
    }

    if (homeImage) {
      homeImage.src = currentPhotoUrl;
      homeImage.hidden = false;
    }

    if (homePlaceholder) {
      homePlaceholder.hidden = true;
    }

  } catch (error) {
    console.error("Ошибка загрузки фото:", error);

    if (image) image.hidden = true;
    if (placeholder) placeholder.hidden = false;

    if (homeImage) homeImage.hidden = true;
    if (homePlaceholder) homePlaceholder.hidden = false;

    showToast("Не удалось загрузить фото. Выберите его ещё раз.");
  }
}

if (byId("chooseCarPhoto")) {
  byId("chooseCarPhoto").addEventListener("click", () => {
    byId("carPhotoInput").click();
  });
}

if (byId("carPhotoInput")) {
  byId("carPhotoInput").addEventListener("change", async event => {
    const file = event.target.files && event.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Выберите изображение в формате JPG, PNG или HEIC");
      event.target.value = "";
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showToast("Фото слишком большое. Максимум 15 МБ.");
      event.target.value = "";
      return;
    }

    const vehicle = getSelectedVehicle();

    if (!vehicle) {
      showToast("Сначала добавьте автомобиль");
      event.target.value = "";
      return;
    }

    showToast("Обрабатываю фотографию...");

    try {
      const blob = await optimizeImage(file);

      const photoKey = "vehicle-" + vehicle.id;

      await savePhotoToDatabase(photoKey, blob);

      vehicle.photoKey = photoKey;
      saveData();

      await loadCarPhoto();

      showToast("Фотография автомобиля сохранена");

    } catch (error) {
      console.error("Ошибка сохранения фото:", error);

      const reason = error && error.message
        ? error.message
        : "неизвестная ошибка";

      showToast("Не удалось сохранить фото: " + reason);

    } finally {
      event.target.value = "";
    }
  });
}

if (byId("removeCarPhoto")) {
  byId("removeCarPhoto").addEventListener("click", async () => {
    const vehicle = getSelectedVehicle();

    if (!vehicle || !vehicle.photoKey) {
      showToast("У этого автомобиля нет фотографии");
      return;
    }

    try {
      await deletePhotoFromDatabase(vehicle.photoKey);

      vehicle.photoKey = null;

      saveData();
      await loadCarPhoto();

      showToast("Фотография удалена");

    } catch (error) {
      console.error(error);
      showToast("Не удалось удалить фотографию");
    }
  });
}


/* -----------------------------------------------------
   9. ТАРИФЫ
----------------------------------------------------- */

function loadTariff() {
  const tariff = appData.tariff;

  if (byId("ratePerMinute")) {
    byId("ratePerMinute").value = tariff.perMinute;
  }

  if (byId("nightSurcharge")) {
    byId("nightSurcharge").value = tariff.nightSurcharge;
  }

  if (byId("nightStart")) {
    byId("nightStart").value = tariff.nightStart;
  }

  if (byId("nightEnd")) {
    byId("nightEnd").value = tariff.nightEnd;
  }

  if (byId("holidaySurcharge")) {
    byId("holidaySurcharge").value = tariff.holidaySurcharge;
  }

  if (byId("otherSurcharge")) {
    byId("otherSurcharge").value = tariff.otherSurcharge;
  }
}

if (byId("saveTariff")) {
  byId("saveTariff").addEventListener("click", () => {
    appData.tariff = {
      perMinute: Math.max(0, safeNumber(byId("ratePerMinute").value)),
      nightSurcharge: Math.max(0, safeNumber(byId("nightSurcharge").value)),
      nightStart: byId("nightStart").value || "22:00",
      nightEnd: byId("nightEnd").value || "06:00",
      holidaySurcharge: Math.max(0, safeNumber(byId("holidaySurcharge").value)),
      otherSurcharge: Math.max(0, safeNumber(byId("otherSurcharge").value))
    };

    saveData();

    showToast("Тарифы сохранены");
  });
}


/* -----------------------------------------------------
   10. РАСЧЁТ СТОИМОСТИ
----------------------------------------------------- */

function timeToMinutes(value) {
  const parts = String(value || "00:00").split(":");

  return safeNumber(parts[0]) * 60 + safeNumber(parts[1]);
}

function isNightTime(date) {
  const tariff = appData.tariff;

  const start = timeToMinutes(tariff.nightStart);
  const end = timeToMinutes(tariff.nightEnd);

  const current = date.getHours() * 60 + date.getMinutes();

  if (start === end) return false;

  if (start < end) {
    return current >= start && current < end;
  }

  return current >= start || current < end;
}

/*
  Расчёт обычного времени поездки.
  Периоды ожидания из расчёта обычного тарифа исключаются.
  Ночная надбавка применяется к секундам ночного времени.
*/

function calculateMovingFare(startTime, endTime, waitIntervals = []) {
  const tariff = appData.tariff;

  const baseRate = Math.max(0, safeNumber(tariff.perMinute));
  const otherRate = Math.max(0, safeNumber(tariff.otherSurcharge));
  const nightPercent = Math.max(0, safeNumber(tariff.nightSurcharge));

  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();

  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 0;
  }

  let total = 0;

  const firstSecond = Math.floor(start / 1000);
  const lastSecond = Math.floor(end / 1000);

  for (let second = firstSecond; second < lastSecond; second++) {
    const currentTime = second * 1000;

    const isWaiting = waitIntervals.some(interval => {
      const waitStart = new Date(interval.start).getTime();
      const waitEnd = new Date(interval.end).getTime();

      return currentTime >= waitStart && currentTime < waitEnd;
    });

    if (isWaiting) continue;

    const date = new Date(currentTime);

    let perSecond = (baseRate + otherRate) / 60;

    if (isNightTime(date)) {
      perSecond *= 1 + nightPercent / 100;
    }

    total += perSecond;
  }

  return total;
}

function calculateWaitSeconds(intervals, now = Date.now()) {
  let total = 0;

  intervals.forEach(interval => {
    const start = new Date(interval.start).getTime();
    const end = interval.end
      ? new Date(interval.end).getTime()
      : now;

    if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
      total += Math.floor((end - start) / 1000);
    }
  });

  return total;
}

function calculateWaitEarnings(intervals, now = Date.now()) {
  return calculateWaitSeconds(intervals, now) * WAIT_PRICE_PER_SECOND;
}

function calculateTripTotal(trip) {
  const moving = safeNumber(trip.movingEarnings, trip.earnings || 0);
  const waiting = safeNumber(
    trip.waitEarnings,
    safeNumber(trip.waitDuration) * WAIT_PRICE_PER_SECOND
  );

  return moving + waiting;
}


/* -----------------------------------------------------
   11. ПОЕЗДКА — ЗАПУСК
----------------------------------------------------- */

function startTrip() {
  if (activeTrip) {
    showToast("Поездка уже началась");
    return;
  }

  const vehicle = getSelectedVehicle();

  if (!vehicle || !vehicle.name) {
    showToast("Сначала добавьте автомобиль в профиле");
    openPage("profilePage");
    openProfileSection("vehicleSection");
    return;
  }

  const now = new Date();

  activeTrip = {
    id: makeId(),
    startTime: now.toISOString(),
    waitIntervals: [],
    waiting: false,
    waitStart: null,
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    vehicleNumber: vehicle.number || ""
  };

  document.body.classList.add("trip-active");

  if (byId("tripSheet")) {
    byId("tripSheet").classList.add("visible");
    byId("tripSheet").classList.remove("collapsed");
  }

  if (byId("startSwipe")) {
    byId("startSwipe").hidden = true;
  }

  if (byId("trackingStatus")) {
    byId("trackingStatus").textContent = "Вы на линии";
  }

  if (byId("waitButtonText")) {
    byId("waitButtonText").textContent = "Ожидание";
  }

  if (byId("waitButton")) {
    byId("waitButton").classList.remove("is-waiting");
  }

  if (byId("tripWaitInfo")) {
    byId("tripWaitInfo").hidden = true;
  }

  updateTripDisplay();

  clearInterval(tripTimer);

  tripTimer = setInterval(updateTripDisplay, 1000);

  showToast("Поездка началась");
}

if (byId("startSwipe")) {
  setupSwipe(byId("startSwipe"), startTrip);
}


/* -----------------------------------------------------
   12. ОЖИДАНИЕ
----------------------------------------------------- */

function toggleWaiting() {
  if (!activeTrip) return;

  const now = new Date();

  if (!activeTrip.waiting) {
    activeTrip.waiting = true;
    activeTrip.waitStart = now.toISOString();

    activeTrip.waitIntervals.push({
      start: activeTrip.waitStart,
      end: null
    });

    if (byId("waitButtonText")) {
      byId("waitButtonText").textContent = "Продолжить поездку";
    }

    if (byId("waitButton")) {
      byId("waitButton").classList.add("is-waiting");
    }

    if (byId("trackingStatus")) {
      byId("trackingStatus").textContent = "Ожидание пассажира";
    }

    showToast("Ожидание включено: 1 ₽ за секунду");

  } else {
    const lastInterval = activeTrip.waitIntervals[
      activeTrip.waitIntervals.length - 1
    ];

    if (lastInterval && !lastInterval.end) {
      lastInterval.end = now.toISOString();
    }

    activeTrip.waiting = false;
    activeTrip.waitStart = null;

    if (byId("waitButtonText")) {
      byId("waitButtonText").textContent = "Ожидание";
    }

    if (byId("waitButton")) {
      byId("waitButton").classList.remove("is-waiting");
    }

    if (byId("trackingStatus")) {
      byId("trackingStatus").textContent = "Вы на линии";
    }

    showToast("Поездка продолжена");
  }

  updateTripDisplay();
}

if (byId("waitButton")) {
  byId("waitButton").addEventListener("click", toggleWaiting);
}


/* -----------------------------------------------------
   13. ОБНОВЛЕНИЕ ЭКРАНА ПОЕЗДКИ
----------------------------------------------------- */

function updateTripDisplay() {
  if (!activeTrip) return;

  const now = Date.now();
  const start = new Date(activeTrip.startTime).getTime();

  const totalDuration = Math.max(
    0,
    Math.floor((now - start) / 1000)
  );

  const waitSeconds = calculateWaitSeconds(
    activeTrip.waitIntervals,
    now
  );

  const waitEarnings = calculateWaitEarnings(
    activeTrip.waitIntervals,
    now
  );

  const movingEarnings = calculateMovingFare(
    activeTrip.startTime,
    new Date(now).toISOString(),
    activeTrip.waitIntervals
  );

  const totalEarnings = movingEarnings + waitEarnings;

  if (byId("tripTime")) {
    byId("tripTime").textContent = formatDuration(totalDuration);
  }

  if (byId("tripEarnings")) {
    byId("tripEarnings").textContent = formatMoney(totalEarnings);
  }

  if (byId("waitTime")) {
    byId("waitTime").textContent = formatDuration(waitSeconds);
  }

  if (byId("waitEarnings")) {
    byId("waitEarnings").textContent =
      formatMoney(waitEarnings) + " ₽";
  }

  if (byId("tripWaitInfo")) {
    byId("tripWaitInfo").hidden = waitSeconds === 0;
  }
}


/* -----------------------------------------------------
   14. ПОЕЗДКА — ЗАВЕРШЕНИЕ
----------------------------------------------------- */

function stopTrip() {
  if (!activeTrip) {
    showToast("Нет активной поездки");
    return;
  }

  const now = new Date();

  if (activeTrip.waiting) {
    const lastInterval = activeTrip.waitIntervals[
      activeTrip.waitIntervals.length - 1
    ];

    if (lastInterval && !lastInterval.end) {
      lastInterval.end = now.toISOString();
    }

    activeTrip.waiting = false;
  }

  const duration = Math.max(
    0,
    Math.floor(
      (now.getTime() - new Date(activeTrip.startTime).getTime()) / 1000
    )
  );

  const waitDuration = calculateWaitSeconds(
    activeTrip.waitIntervals,
    now.getTime()
  );

  const waitEarnings = calculateWaitEarnings(
    activeTrip.waitIntervals,
    now.getTime()
  );

  const movingEarnings = calculateMovingFare(
    activeTrip.startTime,
    now.toISOString(),
    activeTrip.waitIntervals
  );

  const totalEarnings = movingEarnings + waitEarnings;

  const trip = {
    id: activeTrip.id,

    date: activeTrip.startTime,
    startTime: activeTrip.startTime,
    endTime: now.toISOString(),

    duration,
    waitDuration,

    movingDuration: Math.max(0, duration - waitDuration),

    movingEarnings: Math.round(movingEarnings * 100) / 100,
    waitEarnings: Math.round(waitEarnings * 100) / 100,

    earnings: Math.round(totalEarnings * 100) / 100,

    waitIntervals: activeTrip.waitIntervals,

    vehicleId: activeTrip.vehicleId,
    vehicleName: activeTrip.vehicleName,
    vehicleNumber: activeTrip.vehicleNumber
  };

  appData.trips.unshift(trip);

  saveData();

  activeTrip = null;

  clearInterval(tripTimer);
  tripTimer = null;

  document.body.classList.remove("trip-active");

  if (byId("tripSheet")) {
    byId("tripSheet").classList.remove("visible", "collapsed");
  }

  if (byId("startSwipe")) {
    byId("startSwipe").hidden = false;
  }

  if (byId("trackingStatus")) {
    byId("trackingStatus").textContent = "Вы не на линии";
  }

  updateMonthlyEarnings();
  renderHistory();

  if (byId("waitButtonText")) {
    byId("waitButtonText").textContent = "Ожидание";
  }

  if (byId("tripWaitInfo")) {
    byId("tripWaitInfo").hidden = true;
  }

  if (byId("tripTime")) {
    byId("tripTime").textContent = "0 сек";
  }

  if (byId("tripEarnings")) {
    byId("tripEarnings").textContent = "0";
  }

  showToast(
    "Поездка завершена. Итог: " +
    formatMoney(totalEarnings) +
    " ₽"
  );
}

if (byId("stopSwipe")) {
  setupSwipe(byId("stopSwipe"), stopTrip);
}


/* -----------------------------------------------------
   15. СВАЙП ДЛЯ НАЧАЛА И ЗАВЕРШЕНИЯ
----------------------------------------------------- */

function setupSwipe(element, onComplete) {
  if (!element) return;

  const knob = element.querySelector(".swipe-knob");
  const progress = element.querySelector(".swipe-progress");

  if (!knob || !progress) return;

  let pointerStart = 0;
  let currentPosition = 0;
  let dragging = false;

  const maxPosition = () => {
    return Math.max(
      0,
      element.clientWidth - knob.offsetWidth - 10
    );
  };

  function reset() {
    currentPosition = 0;

    knob.style.left = "5px";
    progress.style.width = "0";
  }

  function moveTo(position) {
    const max = maxPosition();

    currentPosition = Math.max(0, Math.min(position, max));

    knob.style.left = (5 + currentPosition) + "px";

    progress.style.width =
      (currentPosition + knob.offsetWidth + 5) + "px";
  }

  knob.addEventListener("pointerdown", event => {
    if (dragging) return;

    dragging = true;
    pointerStart = event.clientX - currentPosition;

    knob.style.transition = "none";
    progress.style.transition = "none";

    try {
      knob.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn(error);
    }
  });

  knob.addEventListener("pointermove", event => {
    if (!dragging) return;

    moveTo(event.clientX - pointerStart);
  });

  function finishSwipe() {
    if (!dragging) return;

    dragging = false;

    knob.style.transition = "";
    progress.style.transition = "";

    const max = maxPosition();

    if (max > 0 && currentPosition >= max * 0.86) {
      reset();
      onComplete();
    } else {
      reset();
    }
  }

  knob.addEventListener("pointerup", finishSwipe);
  knob.addEventListener("pointercancel", finishSwipe);

  element.addEventListener("lostpointercapture", finishSwipe);
}


/* -----------------------------------------------------
   16. СВОРАЧИВАНИЕ ПАНЕЛИ ПОЕЗДКИ
----------------------------------------------------- */

if (byId("sheetHandle")) {
  byId("sheetHandle").addEventListener("click", () => {
    if (!byId("tripSheet")) return;

    byId("tripSheet").classList.toggle("collapsed");
  });
}


/* -----------------------------------------------------
   17. ИСТОРИЯ ПОЕЗДОК
----------------------------------------------------- */

function renderHistory() {
  const container = byId("historyList");

  if (!container) return;

  container.innerHTML = "";

  if (!appData.trips.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">◷</div>
        <h2>Пока нет поездок</h2>
        <p>Здесь появится история ваших поездок</p>
      </div>
    `;

    return;
  }

  appData.trips.forEach(trip => {
    const start = trip.startTime || trip.date;
    const end = trip.endTime || null;

    const item = document.createElement("article");

    item.className = "history-item";

    item.innerHTML = `
      <div class="history-item-header">
        <span class="history-item-date">
          ${escapeHTML(formatDate(start))}
        </span>

        <strong class="history-item-price">
          ${formatMoney(calculateTripTotal(trip))} ₽
        </strong>
      </div>

      <div class="history-item-info">
        <span>◷ ${escapeHTML(formatDuration(trip.duration))}</span>
        <span>↗ ${escapeHTML(formatTime(start))}</span>
        <span>↘ ${escapeHTML(end ? formatTime(end) : "—")}</span>
      </div>

      <div class="history-item-footer">
        <span>${escapeHTML(trip.vehicleName || "Поездка")}</span>
        <span>Подробнее <span class="history-item-arrow">›</span></span>
      </div>
    `;

    item.addEventListener("click", () => {
      showTripDetails(trip.id);
    });

    container.appendChild(item);
  });
}


/* -----------------------------------------------------
   18. ПОДРОБНОСТИ ПОЕЗДКИ
----------------------------------------------------- */

function showTripDetails(tripId) {
  const trip = appData.trips.find(item => item.id === tripId);

  if (!trip) {
    showToast("Поездка не найдена");
    return;
  }

  const start = trip.startTime || trip.date;
  const end = trip.endTime;

  const movingPrice = safeNumber(
    trip.movingEarnings,
    trip.earnings || 0
  );

  const waitingPrice = safeNumber(
    trip.waitEarnings,
    safeNumber(trip.waitDuration) * WAIT_PRICE_PER_SECOND
  );

  const total = calculateTripTotal(trip);

  const values = {
    detailTripDate: formatDate(start),
    detailTripTotal: formatMoney(total) + " ₽",
    detailTripStart: formatTime(start),
    detailTripEnd: end ? formatTime(end) : "—",
    detailTripDuration: formatDuration(trip.duration),
    detailTripWaitDuration: formatDuration(trip.waitDuration || 0),
    detailMovingPrice: formatMoney(movingPrice) + " ₽",
    detailWaitPrice: formatMoney(waitingPrice) + " ₽",
    detailTripTotalRow: formatMoney(total) + " ₽"
  };

  Object.entries(values).forEach(([id, value]) => {
    if (byId(id)) {
      byId(id).textContent = value;
    }
  });

  if (byId("tripDetailOverlay")) {
    byId("tripDetailOverlay").classList.add("visible");
  }
}

if (byId("closeTripDetail")) {
  byId("closeTripDetail").addEventListener("click", () => {
    byId("tripDetailOverlay").classList.remove("visible");
  });
}

if (byId("tripDetailOverlay")) {
  byId("tripDetailOverlay").addEventListener("click", event => {
    if (event.target === byId("tripDetailOverlay")) {
      byId("tripDetailOverlay").classList.remove("visible");
    }
  });
}


/* -----------------------------------------------------
   19. МЕСЯЧНЫЙ ЗАРАБОТОК
----------------------------------------------------- */

function updateMonthlyEarnings() {
  const now = new Date();

  const total = appData.trips.reduce((sum, trip) => {
    const date = new Date(trip.startTime || trip.date);

    if (
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear()
    ) {
      return sum + calculateTripTotal(trip);
    }

    return sum;
  }, 0);

  if (byId("monthlyEarnings")) {
    byId("monthlyEarnings").textContent = formatMoney(total);
  }
}


/* -----------------------------------------------------
   20. ОТЧЁТЫ
----------------------------------------------------- */

function getReportTrips(period) {
  const now = new Date();

  return appData.trips.filter(trip => {
    const date = new Date(trip.startTime || trip.date);

    if (Number.isNaN(date.getTime())) return false;

    if (period === "all") {
      return true;
    }

    if (period === "day") {
      return date.toDateString() === now.toDateString();
    }

    if (period === "week") {
      const startOfWeek = new Date(now);

      const day = (startOfWeek.getDay() + 6) % 7;

      startOfWeek.setDate(startOfWeek.getDate() - day);
      startOfWeek.setHours(0, 0, 0, 0);

      return date >= startOfWeek && date <= now;
    }

    if (period === "month") {
      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    }

    return false;
  });
}

function updateReport() {
  const period = byId("reportPeriod")
    ? byId("reportPeriod").value
    : "month";

  const trips = getReportTrips(period);

  const totalDuration = trips.reduce(
    (sum, trip) => sum + safeNumber(trip.duration),
    0
  );

  const totalEarnings = trips.reduce(
    (sum, trip) => sum + calculateTripTotal(trip),
    0
  );

  if (byId("reportTripCount")) {
    byId("reportTripCount").textContent = trips.length;
  }

  if (byId("reportTotalDuration")) {
    byId("reportTotalDuration").textContent =
      formatDuration(totalDuration);
  }

  if (byId("reportTotalEarnings")) {
    byId("reportTotalEarnings").textContent =
      formatMoney(totalEarnings) + " ₽";
  }

  const list = byId("reportTripsList");

  if (!list) return;

  list.innerHTML = "";

  if (!trips.length) {
    list.innerHTML = `
      <p class="muted">
        За выбранный период поездок пока нет.
      </p>
    `;

    return;
  }

  trips.forEach(trip => {
    const item = document.createElement("div");

    item.className = "history-item";

    item.innerHTML = `
      <div class="history-item-header">
        <span class="history-item-date">
          ${escapeHTML(formatDate(trip.startTime || trip.date))}
        </span>
        <strong class="history-item-price">
          ${formatMoney(calculateTripTotal(trip))} ₽
        </strong>
      </div>

      <div class="history-item-info">
        <span>◷ ${escapeHTML(formatDuration(trip.duration))}</span>
        <span>↗ ${escapeHTML(formatTime(trip.startTime || trip.date))}</span>
        <span>↘ ${escapeHTML(formatTime(trip.endTime))}</span>
      </div>
    `;

    item.addEventListener("click", () => {
      showTripDetails(trip.id);
    });

    list.appendChild(item);
  });
}

if (byId("reportPeriod")) {
  byId("reportPeriod").addEventListener("change", updateReport);
}


/* -----------------------------------------------------
   21. PDF / ПЕЧАТЬ ОТЧЁТА
----------------------------------------------------- */

function exportReport() {
  updateReport();

  const period = byId("reportPeriod")
    ? byId("reportPeriod").value
    : "month";

  const periodNames = {
    day: "Сегодня",
    week: "Эта неделя",
    month: "Этот месяц",
    all: "За всё время"
  };

  const trips = getReportTrips(period);

  if (!trips.length) {
    showToast("Нет поездок для формирования отчёта");
    return;
  }

  const oldTitle = document.title;

  document.title =
    "RUBER GO — Отчёт — " +
    (periodNames[period] || "Поездки");

  window.print();

  setTimeout(() => {
    document.title = oldTitle;
  }, 1000);
}

if (byId("exportReport")) {
  byId("exportReport").addEventListener("click", exportReport);
}


/* -----------------------------------------------------
   22. ЗАПУСК ПРИЛОЖЕНИЯ
----------------------------------------------------- */

async function initializeApp() {
  loadPersonalData();

  loadVehicleForm();
  updateVehicleHeader();

  loadTariff();

  updateMonthlyEarnings();
  renderHistory();

  renderVehicleList();
  renderVehicleDropdown();

  await loadCarPhoto();

  if (byId("tripSheet")) {
    byId("tripSheet").classList.remove("visible");
  }

  document.body.classList.remove("trip-active");

  if (byId("startSwipe")) {
    byId("startSwipe").hidden = false;
  }

  if (byId("trackingStatus")) {
    byId("trackingStatus").textContent = "Вы не на линии";
  }

  console.log("RUBER GO запущен");
}

initializeApp();
// Регистрация Service Worker для работы офлайн
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then((registration) => {
        console.log("RUBER GO: офлайн-режим подключён", registration.scope);
      })
      .catch((error) => {
        console.error("Ошибка подключения офлайн-режима:", error);
      });
  });
}
