
"use strict";

/* =========================================
   RUBER GO — APP LOGIC
========================================= */

const STORAGE_KEY = "ruberGoData";
const PHOTO_DB_NAME = "ruberGoPhotos";
const PHOTO_STORE_NAME = "photos";
const WAIT_RATE_PER_SECOND = 1;

const DEFAULT_DATA = {
  firstName: "",
  lastName: "",
  middleName: "",
  phone: "",
  email: "",
  carName: "",
  carYear: "",
  carNumber: "",
  carColor: "",
  tariff: {
    perMinute: 0,
    nightSurcharge: 0,
    nightStart: "22:00",
    nightEnd: "06:00",
    holidaySurcharge: 0,
    otherSurcharge: 0
  },
  trips: []
};

let appData = loadData();

let tripState = {
  active: false,
  startTime: null,
  waitStartTime: null,
  totalWaitSeconds: 0,
  waitIntervals: [],
  timer: null
};

let currentCarPhotoUrl = null;
let photoDatabasePromise = null;


/* =========================================
   ОБЩИЕ ФУНКЦИИ
========================================= */

function $(id) {
  return document.getElementById(id);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) {
    alert(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

function formatMoney(value) {
  const amount = Number(value) || 0;

  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount);
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;

  if (hours > 0) {
    return `${hours} ч ${String(minutes).padStart(2, "0")} мин`;
  }

  if (minutes > 0) {
    return `${minutes} мин ${String(remainder).padStart(2, "0")} сек`;
  }

  return `${remainder} сек`;
}

function formatDate(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Дата неизвестна";
  }

  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function formatDateTime(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Дата неизвестна";
  }

  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function safeNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}


/* =========================================
   СОХРАНЕНИЕ ДАННЫХ
========================================= */

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return structuredClone(DEFAULT_DATA);
    }

    const parsed = JSON.parse(saved);

    return {
      ...structuredClone(DEFAULT_DATA),
      ...parsed,
      tariff: {
        ...DEFAULT_DATA.tariff,
        ...(parsed.tariff || {})
      },
      trips: Array.isArray(parsed.trips) ? parsed.trips : []
    };
  } catch (error) {
    console.error("Ошибка чтения данных:", error);
    return structuredClone(DEFAULT_DATA);
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    return true;
  } catch (error) {
    console.error("Ошибка сохранения данных:", error);
    showToast("Не удалось сохранить данные. Проверьте память браузера.");
    return false;
  }
}


/* =========================================
   НАВИГАЦИЯ
========================================= */

const pageIds = [
  "homePage",
  "historyPage",
  "chatPage",
  "profilePage"
];

function openPage(pageId) {
  if (tripState.active) {
    showToast("Сначала завершите текущую поездку");
    return;
  }

  pageIds.forEach(id => {
    const page = $(id);
    if (page) page.classList.toggle("active", id === pageId);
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

if ($("avatarButton")) {
  $("avatarButton").addEventListener("click", () => {
    openPage("profilePage");
  });
}


/* =========================================
   МЕНЮ ПРОФИЛЯ
========================================= */

function showProfileMenu() {
  if ($("profileMenu")) {
    $("profileMenu").hidden = false;
  }

  document.querySelectorAll(".profile-section").forEach(section => {
    section.classList.remove("active");
  });
}

function openProfileSection(sectionId) {
  if ($("profileMenu")) {
    $("profileMenu").hidden = true;
  }

  document.querySelectorAll(".profile-section").forEach(section => {
    section.classList.toggle("active", section.id === sectionId);
  });

  if (sectionId === "personalSection") {
    loadPersonalProfile();
  }

  if (sectionId === "vehicleSection") {
    loadVehicleProfile();
  }

  if (sectionId === "tariffSection") {
    loadTariffSettings();
  }

  if (sectionId === "reportsSection") {
    renderReportPreview();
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


/* =========================================
   ПРОФИЛЬ — ЛИЧНЫЕ ДАННЫЕ
========================================= */

function getFullName() {
  return [
    appData.firstName,
    appData.lastName,
    appData.middleName
  ].filter(Boolean).join(" ").trim();
}

function loadPersonalProfile() {
  const fields = {
    firstName: appData.firstName,
    lastName: appData.lastName,
    middleName: appData.middleName,
    phone: appData.phone,
    email: appData.email
  };

  Object.entries(fields).forEach(([id, value]) => {
    if ($(id)) $(id).value = value || "";
  });

  updateProfileHeader();
}

function updateProfileHeader() {
  const fullName = getFullName();
  const firstName = appData.firstName || "водитель";

  if ($("driverGreeting")) {
    $("driverGreeting").textContent = `Привет, ${firstName}!`;
  }

  if ($("profileDisplayName")) {
    $("profileDisplayName").textContent = fullName || "Ваш профиль";
  }

  if ($("profileAvatar")) {
    $("profileAvatar").textContent =
      (appData.firstName || "R").charAt(0).toUpperCase();
  }

  if ($("avatarButton")) {
    $("avatarButton").textContent =
      (appData.firstName || "R").charAt(0).toUpperCase();
  }
}

if ($("savePersonal")) {
  $("savePersonal").addEventListener("click", () => {
    appData.firstName = $("firstName")?.value.trim() || "";
    appData.lastName = $("lastName")?.value.trim() || "";
    appData.middleName = $("middleName")?.value.trim() || "";
    appData.phone = $("phone")?.value.trim() || "";
    appData.email = $("email")?.value.trim() || "";

    if (!appData.firstName && !appData.lastName) {
      showToast("Укажите хотя бы имя или фамилию");
      return;
    }

    saveData();
    updateProfileHeader();
    showToast("Личные данные сохранены");
  });
}


/* =========================================
   ПРОФИЛЬ — АВТОМОБИЛЬ
========================================= */

function loadVehicleProfile() {
  const fields = {
    carName: appData.carName,
    carYear: appData.carYear,
    carNumber: appData.carNumber,
    carColor: appData.carColor
  };

  Object.entries(fields).forEach(([id, value]) => {
    if ($(id)) $(id).value = value || "";
  });

  updateHomeCar();
}

function updateHomeCar() {
  const carName = appData.carName || "Автомобиль не добавлен";

  if ($("homeCarName")) {
    $("homeCarName").textContent = carName;
  }

  if ($("homeCarTitle")) {
    $("homeCarTitle").textContent = carName;
  }

  if ($("homeCarHint")) {
    $("homeCarHint").textContent = appData.carNumber || "Добавьте автомобиль в профиле";
  }
}

if ($("saveVehicle")) {
  $("saveVehicle").addEventListener("click", () => {
    appData.carName = $("carName")?.value.trim() || "";
    appData.carYear = $("carYear")?.value.trim() || "";
    appData.carNumber = $("carNumber")?.value.trim() || "";
    appData.carColor = $("carColor")?.value.trim() || "";

    saveData();
    updateHomeCar();
    showToast("Информация об автомобиле сохранена");
  });
}


/* =========================================
   ФОТО АВТОМОБИЛЯ — INDEXEDDB
========================================= */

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

    request.onupgradeneeded = event => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(PHOTO_STORE_NAME)) {
        db.createObjectStore(PHOTO_STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      db.onversionchange = () => {
        db.close();
        photoDatabasePromise = null;
      };

      resolve(db);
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

async function saveCarPhoto(blob) {
  const db = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    let transaction;

    try {
      transaction = db.transaction(PHOTO_STORE_NAME, "readwrite");
      transaction.objectStore(PHOTO_STORE_NAME).put(blob, "carPhoto");
    } catch (error) {
      reject(error);
      return;
    }

    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => {
      reject(transaction.error || new Error("Ошибка записи фотографии"));
    };
    transaction.onabort = () => {
      reject(transaction.error || new Error("Сохранение фотографии отменено"));
    };
  });
}

async function getCarPhoto() {
  const db = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    let transaction;
    let request;

    try {
      transaction = db.transaction(PHOTO_STORE_NAME, "readonly");
      request = transaction.objectStore(PHOTO_STORE_NAME).get("carPhoto");
    } catch (error) {
      reject(error);
      return;
    }

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => {
      reject(request.error || new Error("Не удалось прочитать фотографию"));
    };
  });
}

async function deleteCarPhoto() {
  const db = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    let transaction;

    try {
      transaction = db.transaction(PHOTO_STORE_NAME, "readwrite");
      transaction.objectStore(PHOTO_STORE_NAME).delete("carPhoto");
    } catch (error) {
      reject(error);
      return;
    }

    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => {
      reject(transaction.error || new Error("Не удалось удалить фото"));
    };
  });
}

function resizeCarImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Выбранный файл не является изображением"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const maxSide = 1400;
        const scale = Math.min(
          1,
          maxSide / Math.max(image.width, image.height)
        );

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Не удалось обработать изображение");
        }

        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(blob => {
          URL.revokeObjectURL(objectUrl);

          if (!blob) {
            reject(new Error("Не удалось подготовить фотографию"));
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
      reject(new Error("Не удалось открыть изображение"));
    };

    image.src = objectUrl;
  });
}

function displayCarPhoto(blob) {
  if (currentCarPhotoUrl) {
    URL.revokeObjectURL(currentCarPhotoUrl);
    currentCarPhotoUrl = null;
  }

  const homeImage = $("homeCarPhoto");
  const homePlaceholder = $("homeCarPlaceholder");
  const profileImage = $("vehiclePhoto");
  const profilePlaceholder = $("vehiclePhotoPlaceholder");

  if (!blob) {
    if (homeImage) {
      homeImage.hidden = true;
      homeImage.removeAttribute("src");
    }

    if (profileImage) {
      profileImage.hidden = true;
      profileImage.removeAttribute("src");
    }

    if (homePlaceholder) homePlaceholder.hidden = false;
    if (profilePlaceholder) profilePlaceholder.hidden = false;
    return;
  }

  currentCarPhotoUrl = URL.createObjectURL(blob);

  if (homeImage) {
    homeImage.src = currentCarPhotoUrl;
    homeImage.hidden = false;
  }

  if (profileImage) {
    profileImage.src = currentCarPhotoUrl;
    profileImage.hidden = false;
  }

  if (homePlaceholder) homePlaceholder.hidden = true;
  if (profilePlaceholder) profilePlaceholder.hidden = true;
}

async function loadCarPhoto() {
  try {
    const photo = await getCarPhoto();
    displayCarPhoto(photo);
  } catch (error) {
    console.error("Ошибка загрузки фото:", error);
    showToast("Не удалось загрузить фото автомобиля");
  }
}

if ($("chooseCarPhoto") && $("carPhotoInput")) {
  $("chooseCarPhoto").addEventListener("click", () => {
    $("carPhotoInput").click();
  });
}

if ($("addCarFromHome")) {
  $("addCarFromHome").addEventListener("click", () => {
    openPage("profilePage");
    openProfileSection("vehicleSection");
    setTimeout(() => $("carPhotoInput")?.click(), 150);
  });
}

if ($("carPhotoInput")) {
  $("carPhotoInput").addEventListener("change", async event => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      showToast("Файл слишком большой. Выберите фото до 20 МБ");
      event.target.value = "";
      return;
    }

    showToast("Подготавливаем фотографию...");

    try {
      const resizedBlob = await resizeCarImage(file);
      await saveCarPhoto(resizedBlob);
      displayCarPhoto(resizedBlob);
      showToast("Фото автомобиля сохранено");
    } catch (error) {
      console.error("Ошибка сохранения фото:", error);
      showToast(`Не удалось сохранить фото: ${error.message || "ошибка хранилища"}`);
    } finally {
      event.target.value = "";
    }
  });
}

if ($("removeCarPhoto")) {
  $("removeCarPhoto").addEventListener("click", async () => {
    try {
      await deleteCarPhoto();
      displayCarPhoto(null);
      showToast("Фото автомобиля удалено");
    } catch (error) {
      console.error("Ошибка удаления фото:", error);
      showToast("Не удалось удалить фотографию");
    }
  });
}


/* =========================================
   ТАРИФЫ
========================================= */

function loadTariffSettings() {
  const tariff = appData.tariff || DEFAULT_DATA.tariff;

  const fields = {
    ratePerMinute: tariff.perMinute,
    nightSurcharge: tariff.nightSurcharge,
    nightStart: tariff.nightStart,
    nightEnd: tariff.nightEnd,
    holidaySurcharge: tariff.holidaySurcharge,
    otherSurcharge: tariff.otherSurcharge
  };

  Object.entries(fields).forEach(([id, value]) => {
    if ($(id)) $(id).value = value ?? "";
  });
}

if ($("saveTariff")) {
  $("saveTariff").addEventListener("click", () => {
    appData.tariff = {
      perMinute: safeNumber($("ratePerMinute")?.value),
      nightSurcharge: safeNumber($("nightSurcharge")?.value),
      nightStart: $("nightStart")?.value || "22:00",
      nightEnd: $("nightEnd")?.value || "06:00",
      holidaySurcharge: safeNumber($("holidaySurcharge")?.value),
      otherSurcharge: safeNumber($("otherSurcharge")?.value)
    };

    saveData();
    showToast("Тарифы сохранены");
    updateTripDisplay();
  });
}

function isNightTime(date) {
  const tariff = appData.tariff || DEFAULT_DATA.tariff;
  const start = tariff.nightStart || "22:00";
  const end = tariff.nightEnd || "06:00";

  const toMinutes = value => {
    const parts = value.split(":").map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  const currentMinutes = date.getHours() * 60 + date.getMinutes();
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);

  if (startMinutes === endMinutes) return false;

  if (startMinutes > endMinutes) {
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }

  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}


/* =========================================
   РАСЧЁТ СТОИМОСТИ ПОЕЗДКИ
========================================= */

function getMovingIntervals(now) {
  if (!tripState.startTime) return [];

  const intervals = [];
  let cursor = tripState.startTime;

  const waits = [...tripState.waitIntervals];

  if (tripState.waitStartTime) {
    waits.push({
      start: tripState.waitStartTime,
      end: now
    });
  }

  waits.sort((a, b) => a.start - b.start);

  waits.forEach(wait => {
    const waitStart = Math.max(cursor, wait.start);
    const waitEnd = Math.min(now, wait.end);

    if (waitStart > cursor) {
      intervals.push({
        start: cursor,
        end: waitStart
      });
    }

    cursor = Math.max(cursor, waitEnd);
  });

  if (cursor < now) {
    intervals.push({
      start: cursor,
      end: now
    });
  }

  return intervals;
}

function calculateMovingEarnings(now) {
  const tariff = appData.tariff || DEFAULT_DATA.tariff;
  const baseRate = safeNumber(tariff.perMinute);
  const otherRate = safeNumber(tariff.otherSurcharge);
  const nightPercent = safeNumber(tariff.nightSurcharge);

  const intervals = getMovingIntervals(now);
  let earnings = 0;

  intervals.forEach(interval => {
    let cursor = interval.start;

    while (cursor < interval.end) {
      const date = new Date(cursor);

      // Считаем до следующей границы минуты.
      const nextMinute =
        Math.floor(cursor / 60000) * 60000 + 60000;

      const segmentEnd = Math.min(nextMinute, interval.end);
      const seconds = (segmentEnd - cursor) / 1000;

      let rate = baseRate + otherRate;

      if (isNightTime(date)) {
        rate += baseRate * nightPercent / 100;
      }

      earnings += rate * seconds / 60;
      cursor = segmentEnd;
    }
  });

  return earnings;
}

function getCurrentWaitSeconds(now) {
  let total = tripState.totalWaitSeconds;

  if (tripState.waitStartTime) {
    total += Math.max(0, (now - tripState.waitStartTime) / 1000);
  }

  return Math.floor(total);
}

function calculateWaitEarnings(now) {
  return getCurrentWaitSeconds(now) * WAIT_RATE_PER_SECOND;
}

function calculateTripTotal(now) {
  return calculateMovingEarnings(now) + calculateWaitEarnings(now);
}


/* =========================================
   ОТОБРАЖЕНИЕ АКТИВНОЙ ПОЕЗДКИ
========================================= */

function updateTripDisplay() {
  if (!tripState.active || !tripState.startTime) return;

  const now = Date.now();
  const elapsed = Math.floor((now - tripState.startTime) / 1000);
  const movingEarnings = calculateMovingEarnings(now);
  const waitSeconds = getCurrentWaitSeconds(now);
  const waitEarnings = calculateWaitEarnings(now);
  const total = movingEarnings + waitEarnings;

  if ($("tripTime")) {
    $("tripTime").textContent = formatDuration(elapsed);
  }

  if ($("tripEarnings")) {
    $("tripEarnings").textContent = formatMoney(total);
  }

  if ($("waitTime")) {
    $("waitTime").textContent = formatDuration(waitSeconds);
  }

  if ($("waitEarnings")) {
    $("waitEarnings").textContent = `${formatMoney(waitEarnings)} ₽`;
  }

  if ($("tripWaitInfo")) {
    $("tripWaitInfo").hidden = waitSeconds <= 0 && !tripState.waitStartTime;
  }

  if ($("waitButtonText")) {
    $("waitButtonText").textContent =
      tripState.waitStartTime ? "Продолжить" : "Ожидание";
  }

  if ($("waitButton")) {
    $("waitButton").classList.toggle(
      "waiting",
      Boolean(tripState.waitStartTime)
    );
  }
}


/* =========================================
   СТАРТ И ЗАВЕРШЕНИЕ ПОЕЗДКИ
========================================= */

function setTripActiveUI(active) {
  document.body.classList.toggle("trip-active", active);

  if ($("tripSheet")) {
    $("tripSheet").classList.toggle("visible", active);
    $("tripSheet").classList.remove("collapsed");
  }

  if ($("startSwipe")) {
    $("startSwipe").hidden = active;
  }

  if ($("trackingStatus")) {
    $("trackingStatus").textContent = active
      ? "Поездка активна"
      : "Вы не на линии";
  }
}

function startTrip() {
  if (tripState.active) return;

  tripState = {
    active: true,
    startTime: Date.now(),
    waitStartTime: null,
    totalWaitSeconds: 0,
    waitIntervals: [],
    timer: null
  };

  setTripActiveUI(true);
  updateTripDisplay();

  tripState.timer = setInterval(updateTripDisplay, 1000);

  showToast("Поездка началась");
}

function finishTrip() {
  if (!tripState.active || !tripState.startTime) return;

  const now = Date.now();

  if (tripState.waitStartTime) {
    tripState.totalWaitSeconds +=
      (now - tripState.waitStartTime) / 1000;

    tripState.waitIntervals.push({
      start: tripState.waitStartTime,
      end: now
    });

    tripState.waitStartTime = null;
  }

  const durationSeconds = Math.max(
    0,
    Math.floor((now - tripState.startTime) / 1000)
  );

  const waitSeconds = Math.floor(tripState.totalWaitSeconds);
  const movingEarnings = calculateMovingEarnings(now);
  const waitEarnings = waitSeconds * WAIT_RATE_PER_SECOND;
  const totalEarnings = movingEarnings + waitEarnings;

  const trip = {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    date: new Date(tripState.startTime).toISOString(),
    endDate: new Date(now).toISOString(),
    duration: durationSeconds,
    movingDuration: Math.max(0, durationSeconds - waitSeconds),
    waitDuration: waitSeconds,
    waitEarnings,
    earnings: Number(totalEarnings.toFixed(2))
  };

  appData.trips.unshift(trip);
  saveData();

  clearInterval(tripState.timer);

  tripState = {
    active: false,
    startTime: null,
    waitStartTime: null,
    totalWaitSeconds: 0,
    waitIntervals: [],
    timer: null
  };

  setTripActiveUI(false);
  updateMonthlyEarnings();
  renderHistory();

  showToast(`Поездка завершена. Начислено ${formatMoney(totalEarnings)} ₽`);
}

if ($("startSwipe")) {
  setupSwipe($("startSwipe"), startTrip);
}

if ($("stopSwipe")) {
  setupSwipe($("stopSwipe"), finishTrip);
}


/* =========================================
   КНОПКА ОЖИДАНИЯ
========================================= */

if ($("waitButton")) {
  $("waitButton").addEventListener("click", () => {
    if (!tripState.active) return;

    const now = Date.now();

    if (!tripState.waitStartTime) {
      tripState.waitStartTime = now;
      showToast("Ожидание включено: 1 ₽ в секунду");
    } else {
      const waitDuration = (now - tripState.waitStartTime) / 1000;

      tripState.totalWaitSeconds += waitDuration;

      tripState.waitIntervals.push({
        start: tripState.waitStartTime,
        end: now
      });

      tripState.waitStartTime = null;

      showToast("Ожидание завершено. Счётчик поездки продолжен");
    }

    updateTripDisplay();
  });
}


/* =========================================
   СВЕРНУТЬ / РАЗВЕРНУТЬ ПАНЕЛЬ ПОЕЗДКИ
========================================= */

if ($("sheetHandle")) {
  $("sheetHandle").addEventListener("click", () => {
    if ($("tripSheet")) {
      $("tripSheet").classList.toggle("collapsed");
    }
  });
}


/* =========================================
   ОБРАБОТКА СВАЙПА
========================================= */

function setupSwipe(element, onComplete) {
  if (!element) return;

  const knob = element.querySelector(".swipe-knob");
  const progress = element.querySelector(".swipe-progress");

  if (!knob) return;

  let pointerStartX = 0;
  let knobStartX = 0;
  let dragging = false;
  let completed = false;

  function getMaxDistance() {
    return Math.max(0, element.clientWidth - knob.offsetWidth - 12);
  }

  function reset() {
    knob.style.transition = "left 0.22s ease";
    knob.style.left = "6px";

    if (progress) {
      progress.style.transition = "width 0.22s ease";
      progress.style.width = "0";
    }

    setTimeout(() => {
      knob.style.transition = "";
      if (progress) progress.style.transition = "";
    }, 230);
  }

  knob.addEventListener("pointerdown", event => {
    if (completed) return;

    dragging = true;
    pointerStartX = event.clientX;
    knobStartX = knob.offsetLeft;

    knob.setPointerCapture(event.pointerId);
  });

  knob.addEventListener("pointermove", event => {
    if (!dragging || completed) return;

    const maxDistance = getMaxDistance();
    const distance = Math.min(
      maxDistance,
      Math.max(0, knobStartX + event.clientX - pointerStartX)
    );

    knob.style.left = `${6 + distance}px`;

    const ratio = maxDistance > 0 ? distance / maxDistance : 0;

    if (progress) {
      progress.style.width = `${ratio * 100}%`;
    }
  });

  function finishDrag() {
    if (!dragging) return;

    dragging = false;

    const maxDistance = getMaxDistance();
    const distance = knob.offsetLeft - 6;
    const ratio = maxDistance > 0 ? distance / maxDistance : 0;

    if (ratio >= 0.86 && !completed) {
      completed = true;

      knob.style.left = `${maxDistance + 6}px`;

      if (progress) {
        progress.style.width = "100%";
      }

      setTimeout(() => {
        onComplete();
        completed = false;
        reset();
      }, 120);
    } else {
      reset();
    }
  }

  knob.addEventListener("pointerup", finishDrag);
  knob.addEventListener("pointercancel", finishDrag);
  knob.addEventListener("lostpointercapture", finishDrag);
}


/* =========================================
   МЕСЯЧНЫЙ ДОХОД
========================================= */

function updateMonthlyEarnings() {
  const now = new Date();

  const total = appData.trips.reduce((sum, trip) => {
    const tripDate = new Date(trip.date);

    if (
      tripDate.getFullYear() === now.getFullYear() &&
      tripDate.getMonth() === now.getMonth()
    ) {
      return sum + safeNumber(trip.earnings);
    }

    return sum;
  }, 0);

  if ($("monthlyEarnings")) {
    $("monthlyEarnings").textContent = formatMoney(total);
  }
}


/* =========================================
   ИСТОРИЯ ПОЕЗДОК
========================================= */

function renderHistory() {
  const list = $("historyList");
  if (!list) return;

  list.innerHTML = "";

  if (!appData.trips.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">◷</div>
        <h2>Пока нет поездок</h2>
        <p>Завершённые поездки появятся здесь</p>
      </div>
    `;
    return;
  }

  appData.trips.forEach(trip => {
    const item = document.createElement("div");
    item.className = "history-item";

    const info = document.createElement("div");
    info.className = "history-item-info";

    const date = document.createElement("div");
    date.className = "history-item-date";
    date.textContent = formatDateTime(trip.date);

    const duration = document.createElement("div");
    duration.className = "history-item-duration";

    const waitText = trip.waitDuration
      ? ` · ожидание ${formatDuration(trip.waitDuration)}`
      : "";

    duration.textContent =
      `${formatDuration(trip.duration)}${waitText}`;

    const earnings = document.createElement("div");
    earnings.className = "history-item-earnings";
    earnings.textContent = `${formatMoney(trip.earnings)} ₽`;

    info.append(date, duration);
    item.append(info, earnings);
    list.appendChild(item);
  });
}


/* =========================================
   ОТЧЁТЫ
========================================= */

function getReportRange(period) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === "day") {
    return { start, end: now, title: "За сегодня" };
  }

  if (period === "week") {
    const day = start.getDay();
    const daysFromMonday = (day + 6) % 7;
    start.setDate(start.getDate() - daysFromMonday);

    return { start, end: now, title: "За эту неделю" };
  }

  if (period === "month") {
    start.setDate(1);
    return { start, end: now, title: "За этот месяц" };
  }

  return {
    start: new Date(0),
    end: now,
    title: "За всё время"
  };
}

function getReportTrips() {
  const period = $("reportPeriod")?.value || "month";
  const range = getReportRange(period);

  const trips = appData.trips.filter(trip => {
    const date = new Date(trip.date);
    return date >= range.start && date <= range.end;
  });

  return { trips, range };
}

function renderReportPreview() {
  const { trips, range } = getReportTrips();

  const count = trips.length;
  const duration = trips.reduce(
    (sum, trip) => sum + safeNumber(trip.duration),
    0
  );
  const earnings = trips.reduce(
    (sum, trip) => sum + safeNumber(trip.earnings),
    0
  );

  if ($("reportTripCount")) {
    $("reportTripCount").textContent = String(count);
  }

  if ($("reportTotalDuration")) {
    $("reportTotalDuration").textContent = formatDuration(duration);
  }

  if ($("reportTotalEarnings")) {
    $("reportTotalEarnings").textContent = `${formatMoney(earnings)} ₽`;
  }

  const list = $("reportTripsList");
  if (!list) return;

  list.innerHTML = "";

  if (!trips.length) {
    list.innerHTML = `<div class="report-empty">За этот период поездок нет</div>`;
    return;
  }

  trips.forEach(trip => {
    const item = document.createElement("div");
    item.className = "report-trip-item";

    const info = document.createElement("div");

    const date = document.createElement("strong");
    date.textContent = formatDateTime(trip.date);

    const detail = document.createElement("small");
    detail.textContent =
      `Длительность: ${formatDuration(trip.duration)} · Ожидание: ${formatDuration(trip.waitDuration || 0)}`;

    const price = document.createElement("div");
    price.className = "report-trip-price";
    price.textContent = `${formatMoney(trip.earnings)} ₽`;

    info.append(date, detail);
    item.append(info, price);
    list.appendChild(item);
  });
}

if ($("reportPeriod")) {
  $("reportPeriod").addEventListener("change", renderReportPreview);
}


/* =========================================
   СОЗДАНИЕ ПЕЧАТНОГО ОТЧЁТА
========================================= */

function exportReport() {
  const { trips, range } = getReportTrips();

  if (!trips.length) {
    showToast("За выбранный период пока нет поездок");
    return;
  }

  const duration = trips.reduce(
    (sum, trip) => sum + safeNumber(trip.duration),
    0
  );

  const earnings = trips.reduce(
    (sum, trip) => sum + safeNumber(trip.earnings),
    0
  );

  const waitDuration = trips.reduce(
    (sum, trip) => sum + safeNumber(trip.waitDuration),
    0
  );

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    showToast("Разрешите открытие окон для создания PDF");
    return;
  }

  const rows = trips.map((trip, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(formatDateTime(trip.date))}</td>
      <td>${escapeHtml(formatDuration(trip.duration))}</td>
      <td>${escapeHtml(formatDuration(trip.waitDuration || 0))}</td>
      <td>${formatMoney(trip.earnings)} ₽</td>
    </tr>
  `).join("");

  const fullName = escapeHtml(getFullName() || "Водитель");
  const car = escapeHtml(appData.carName || "Не указан");
  const carNumber = escapeHtml(appData.carNumber || "Не указан");

  printWindow.document.open();
  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="ru">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>RUBER GO — Отчёт</title>
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 30px;
          color: #171717;
          font-family: Arial, sans-serif;
        }
        h1 {
          margin: 0;
          font-size: 26px;
          letter-spacing: 3px;
        }
        h2 {
          margin: 8px 0 25px;
          font-size: 19px;
        }
        .muted { color: #777; font-size: 12px; }
        .summary {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          margin: 25px 0;
        }
        .summary div {
          padding: 14px;
          border: 1px solid #ddd;
          border-radius: 9px;
        }
        .summary span {
          display: block;
          margin-bottom: 7px;
          color: #666;
          font-size: 11px;
        }
        .summary strong { font-size: 18px; }
        table {
          width: 100%;
          margin-top: 20px;
          border-collapse: collapse;
          font-size: 11px;
        }
        th, td {
          padding: 10px 7px;
          border: 1px solid #ddd;
          text-align: left;
        }
        th { background: #f0f0f0; }
        footer {
          margin-top: 35px;
          color: #888;
          font-size: 10px;
        }
        @media print {
          body { margin: 10mm; }
        }
      </style>
    </head>
    <body>
      <h1>RUBER GO</h1>
      <h2>Отчёт о поездках — ${escapeHtml(range.title)}</h2>

      <p class="muted">Водитель: ${fullName}</p>
      <p class="muted">Автомобиль: ${car} · ${carNumber}</p>
      <p class="muted">Дата формирования: ${escapeHtml(formatDateTime(new Date()))}</p>

      <div class="summary">
        <div>
          <span>Количество поездок</span>
          <strong>${trips.length}</strong>
        </div>
        <div>
          <span>Общий доход</span>
          <strong>${formatMoney(earnings)} ₽</strong>
        </div>
        <div>
          <span>Общее время</span>
          <strong>${escapeHtml(formatDuration(duration))}</strong>
        </div>
        <div>
          <span>Время ожидания</span>
          <strong>${escapeHtml(formatDuration(waitDuration))}</strong>
        </div>
      </div>

      <h3>Детализация поездок</h3>

      <table>
        <thead>
          <tr>
            <th>№</th>
            <th>Дата</th>
            <th>Длительность</th>
            <th>Ожидание</th>
            <th>Доход</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <footer>
        RUBER GO · Отчёт сформирован приложением.
      </footer>

      <script>
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 300);
        };
      <\/script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => {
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

if ($("exportReport")) {
  $("exportReport").addEventListener("click", exportReport);
}


/* =========================================
   ЗАПУСК ПРИЛОЖЕНИЯ
========================================= */

async function initializeApp() {
  loadPersonalProfile();
  loadVehicleProfile();
  loadTariffSettings();

  updateProfileHeader();
  updateHomeCar();
  updateMonthlyEarnings();
  renderHistory();
  renderReportPreview();

  if ($("tripSheet")) {
    $("tripSheet").classList.remove("visible");
  }

  document.body.classList.remove("trip-active");

  await loadCarPhoto();
}

initializeApp();
