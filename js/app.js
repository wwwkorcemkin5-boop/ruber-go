
/* =========================================
   RUBER GO — ОСНОВНАЯ ЛОГИКА ПРИЛОЖЕНИЯ
========================================= */

const DEFAULT_DATA = {
  name: "",
  car: "",
  carNumber: "",
  firstName: "",
  lastName: "",
  middleName: "",
  phone: "",
  email: "",
  carYear: "",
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

const STORAGE_KEY = "ruberGoData";

let appData = getData();
let activeTripStart = null;
let tripTimer = null;
let toastTimer = null;
let currentProfileSection = "profileMenu";

/* =========================================
   ХРАНЕНИЕ ДАННЫХ
========================================= */

function getData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!saved || typeof saved !== "object") {
      return structuredClone(DEFAULT_DATA);
    }

    return {
      ...structuredClone(DEFAULT_DATA),
      ...saved,
      tariff: {
        ...DEFAULT_DATA.tariff,
        ...(saved.tariff || {})
      },
      trips: Array.isArray(saved.trips) ? saved.trips : []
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
    console.error("Ошибка сохранения:", error);
    showToast("Не удалось сохранить данные");
    return false;
  }
}

/* =========================================
   УВЕДОМЛЕНИЯ
========================================= */

function showToast(message) {
  const toast = document.getElementById("toast");

  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

/* =========================================
   ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
========================================= */

function getFullName() {
  return [
    appData.firstName,
    appData.lastName,
    appData.middleName
  ].filter(Boolean).join(" ");
}

function getDriverName() {
  return getFullName() || appData.name || "Водитель";
}

function formatMoney(value) {
  return Math.round(Number(value) || 0).toLocaleString("ru-RU");
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) {
    return `${hours} ч ${minutes} мин`;
  }

  if (minutes > 0) {
    return `${minutes} мин ${remainingSeconds} сек`;
  }

  return `${remainingSeconds} сек`;
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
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

function formatTime(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

/* =========================================
   НАВИГАЦИЯ
========================================= */

const pages = [
  "homePage",
  "historyPage",
  "chatPage",
  "profilePage"
];

function openPage(pageId) {
  if (activeTripStart && pageId !== "homePage") {
    showToast("Сначала заверши текущую поездку");
    return;
  }

  pages.forEach(id => {
    const page = document.getElementById(id);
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
    showProfileSection("profileMenu");
  }
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

document.getElementById("avatarButton")?.addEventListener("click", () => {
  openPage("profilePage");
});

document.getElementById("addCarFromHome")?.addEventListener("click", () => {
  openPage("profilePage");
  showProfileSection("vehicleSection");
});

/* =========================================
   ПРОФИЛЬ: ПЕРЕКЛЮЧЕНИЕ РАЗДЕЛОВ
========================================= */

function showProfileSection(sectionId) {
  document.querySelectorAll(".profile-section").forEach(section => {
    section.classList.toggle("active", section.id === sectionId);
  });

  currentProfileSection = sectionId;
}

document.querySelectorAll("[data-profile-section]").forEach(button => {
  button.addEventListener("click", () => {
    showProfileSection(button.dataset.profileSection);
  });
});

document.querySelectorAll("[data-profile-back]").forEach(button => {
  button.addEventListener("click", () => {
    showProfileSection("profileMenu");
  });
});

/* =========================================
   ЗАГРУЗКА И СОХРАНЕНИЕ ЛИЧНЫХ ДАННЫХ
========================================= */

function loadProfile() {
  document.getElementById("firstName").value =
    appData.firstName || "";

  document.getElementById("lastName").value =
    appData.lastName || "";

  document.getElementById("middleName").value =
    appData.middleName || "";

  document.getElementById("phone").value =
    appData.phone || "";

  document.getElementById("email").value =
    appData.email || "";

  document.getElementById("carName").value =
    appData.car || "";

  document.getElementById("carYear").value =
    appData.carYear || "";

  document.getElementById("carNumber").value =
    appData.carNumber || "";

  document.getElementById("carColor").value =
    appData.carColor || "";

  updateProfileDisplay();
  loadTariff();
}

function updateProfileDisplay() {
  const name = getDriverName();
  const firstLetter = name.trim().charAt(0).toUpperCase() || "Д";

  document.getElementById("driverGreeting").textContent =
    `Привет, ${appData.firstName || appData.name || "водитель"}!`;

  document.getElementById("profileDisplayName").textContent = name;

  document.getElementById("avatarButton").textContent = firstLetter;
  document.getElementById("profileAvatar").textContent = firstLetter;

  document.getElementById("homeCarName").textContent =
    appData.car || "Автомобиль не добавлен";

  document.getElementById("homeCarTitle").textContent =
    appData.car || "Твой автомобиль";

  document.getElementById("homeCarHint").textContent =
    appData.carNumber || "Добавь автомобиль в профиле";
}

document.getElementById("savePersonal")?.addEventListener("click", () => {
  appData.firstName =
    document.getElementById("firstName").value.trim();

  appData.lastName =
    document.getElementById("lastName").value.trim();

  appData.middleName =
    document.getElementById("middleName").value.trim();

  appData.phone =
    document.getElementById("phone").value.trim();

  appData.email =
    document.getElementById("email").value.trim();

  appData.name = appData.firstName;

  if (saveData()) {
    updateProfileDisplay();
    showToast("Личные данные сохранены");
  }
});

/* =========================================
   АВТОМОБИЛЬ
========================================= */

document.getElementById("saveVehicle")?.addEventListener("click", () => {
  appData.car = document.getElementById("carName").value.trim();
  appData.carYear = document.getElementById("carYear").value.trim();
  appData.carNumber = document.getElementById("carNumber").value.trim();
  appData.carColor = document.getElementById("carColor").value.trim();

  if (saveData()) {
    updateProfileDisplay();
    showToast("Данные автомобиля сохранены");
  }
});

/* =========================================
   ФОТОГРАФИЯ: INDEXEDDB
========================================= */

const PHOTO_DB_NAME = "ruberGoPhotos";
const PHOTO_STORE_NAME = "photos";
const PHOTO_KEY = "carPhoto";

function openPhotoDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB недоступна"));
      return;
    }

    const request = indexedDB.open(PHOTO_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(PHOTO_STORE_NAME)) {
        database.createObjectStore(PHOTO_STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveCarPhoto(blob) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE_NAME).put(blob, PHOTO_KEY);

    transaction.oncomplete = () => {
      database.close();
      resolve(true);
    };

    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

async function getCarPhoto() {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readonly"
    );

    const request = transaction
      .objectStore(PHOTO_STORE_NAME)
      .get(PHOTO_KEY);

    request.onsuccess = () => {
      const result = request.result || null;
      database.close();
      resolve(result);
    };

    request.onerror = () => {
      database.close();
      reject(request.error);
    };
  });
}

async function deleteCarPhoto() {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE_NAME).delete(PHOTO_KEY);

    transaction.oncomplete = () => {
      database.close();
      resolve(true);
    };

    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

let carPhotoUrl = null;

function displayCarPhoto(blob) {
  const vehicleImage = document.getElementById("vehiclePhoto");
  const homeImage = document.getElementById("homeCarPhoto");

  const placeholder = document.getElementById("vehiclePhotoPlaceholder");
  const removeButton = document.getElementById("removeCarPhoto");
  const homePlaceholder = document.getElementById("homeCarPlaceholder");

  if (carPhotoUrl) {
    URL.revokeObjectURL(carPhotoUrl);
    carPhotoUrl = null;
  }

  if (!blob) {
    vehicleImage.hidden = true;
    homeImage.hidden = true;
    placeholder.hidden = false;
    removeButton.hidden = true;
    homePlaceholder.hidden = false;
    return;
  }

  carPhotoUrl = URL.createObjectURL(blob);

  vehicleImage.src = carPhotoUrl;
  homeImage.src = carPhotoUrl;

  vehicleImage.hidden = false;
  homeImage.hidden = false;
  placeholder.hidden = true;
  removeButton.hidden = false;
  homePlaceholder.hidden = true;
}

async function loadCarPhoto() {
  try {
    const photo = await getCarPhoto();
    displayCarPhoto(photo);
  } catch (error) {
    console.error("Ошибка загрузки фотографии:", error);
  }
}

document.getElementById("chooseCarPhoto")?.addEventListener("click", () => {
  document.getElementById("carPhotoInput").click();
});

document.getElementById("carPhotoInput")?.addEventListener("change", async event => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("Выбери файл изображения");
    return;
  }

  try {
    const optimizedImage = await optimizeImage(file);
    await saveCarPhoto(optimizedImage);
    displayCarPhoto(optimizedImage);
    showToast("Фотография автомобиля сохранена");
  } catch (error) {
    console.error(error);
    showToast("Не удалось сохранить фотографию");
  }

  event.target.value = "";
});

function optimizeImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const temporaryUrl = URL.createObjectURL(file);

    image.onload = () => {
      const maxSide = 1600;
      const scale = Math.min(
        1,
        maxSide / Math.max(image.width, image.height)
      );

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);

      const context = canvas.getContext("2d");

      if (!context) {
        URL.revokeObjectURL(temporaryUrl);
        reject(new Error("Не удалось обработать изображение"));
        return;
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(blob => {
        URL.revokeObjectURL(temporaryUrl);

        if (!blob) {
          reject(new Error("Не удалось создать изображение"));
          return;
        }

        resolve(blob);
      }, "image/jpeg", 0.82);
    };

    image.onerror = () => {
      URL.revokeObjectURL(temporaryUrl);
      reject(new Error("Не удалось открыть изображение"));
    };

    image.src = temporaryUrl;
  });
}

document.getElementById("removeCarPhoto")?.addEventListener("click", async () => {
  try {
    await deleteCarPhoto();
    displayCarPhoto(null);
    showToast("Фотография удалена");
  } catch (error) {
    console.error(error);
    showToast("Не удалось удалить фотографию");
  }
});

/* =========================================
   ТАРИФЫ
========================================= */

function loadTariff() {
  const tariff = appData.tariff;

  document.getElementById("ratePerMinute").value =
    tariff.perMinute ?? 0;

  document.getElementById("nightSurcharge").value =
    tariff.nightSurcharge ?? 0;

  document.getElementById("nightStart").value =
    tariff.nightStart || "22:00";

  document.getElementById("nightEnd").value =
    tariff.nightEnd || "06:00";

  document.getElementById("holidaySurcharge").value =
    tariff.holidaySurcharge ?? 0;

  document.getElementById("otherSurcharge").value =
    tariff.otherSurcharge ?? 0;
}

document.getElementById("saveTariff")?.addEventListener("click", () => {
  const perMinute = Number(document.getElementById("ratePerMinute").value);
  const nightSurcharge = Number(document.getElementById("nightSurcharge").value);
  const holidaySurcharge = Number(document.getElementById("holidaySurcharge").value);
  const otherSurcharge = Number(document.getElementById("otherSurcharge").value);

  const nightStart = document.getElementById("nightStart").value || "22:00";
  const nightEnd = document.getElementById("nightEnd").value || "06:00";

  const values = [
    perMinute,
    nightSurcharge,
    holidaySurcharge,
    otherSurcharge
  ];

  if (values.some(value => !Number.isFinite(value) || value < 0)) {
    showToast("Проверь значения тарифа");
    return;
  }

  appData.tariff = {
    perMinute,
    nightSurcharge,
    nightStart,
    nightEnd,
    holidaySurcharge,
    otherSurcharge
  };

  if (saveData()) {
    showToast("Настройки тарифа сохранены");
  }
});

/* =========================================
   РАСЧЁТ СТОИМОСТИ ПОЕЗДКИ
========================================= */

function isNightTime(date, startTime, endTime) {
  const current = date.getHours() * 60 + date.getMinutes();

  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);

  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;

  if (start === end) return false;

  if (start < end) {
    return current >= start && current < end;
  }

  return current >= start || current < end;
}

function calculateTripEarnings(seconds, startTimestamp = activeTripStart) {
  if (!startTimestamp || !seconds) return 0;

  const tariff = appData.tariff;
  const baseRate = getNumber(tariff.perMinute);
  const nightPercent = getNumber(tariff.nightSurcharge);
  const extraRate = getNumber(tariff.otherSurcharge);

  let total = 0;
  let elapsed = 0;
  const durationMs = Math.max(0, seconds) * 1000;

  while (elapsed < durationMs) {
    const currentTime = startTimestamp + elapsed;
    const date = new Date(currentTime);

    const nextMinute = Math.floor(currentTime / 60000) * 60000 + 60000;
    const segmentMs = Math.min(
      durationMs - elapsed,
      nextMinute - currentTime
    );

    let minuteRate = baseRate + extraRate;

    if (isNightTime(date, tariff.nightStart || "22:00", tariff.nightEnd || "06:00")) {
      minuteRate += baseRate * nightPercent / 100;
    }

    total += minuteRate * (segmentMs / 60000);
    elapsed += segmentMs;
  }

  return Math.round(total * 100) / 100;
}

/*
  Праздничная надбавка сохраняется в настройках.
  Автоматическое применение потребует календаря праздничных дней
  для выбранной страны. Не считаем обычные выходные праздниками.
*/

/* =========================================
   ЗАРАБОТОК ЗА МЕСЯЦ
========================================= */

function updateMonthlyEarnings() {
  const now = new Date();

  const total = appData.trips.reduce((sum, trip) => {
    const tripDate = new Date(trip.date);

    if (
      tripDate.getMonth() === now.getMonth() &&
      tripDate.getFullYear() === now.getFullYear()
    ) {
      return sum + (Number(trip.earnings) || 0);
    }

    return sum;
  }, 0);

  document.getElementById("monthlyEarnings").textContent =
    formatMoney(total);
}

/* =========================================
   ОТОБРАЖЕНИЕ АКТИВНОЙ ПОЕЗДКИ
========================================= */

function updateTripDisplay() {
  if (!activeTripStart) return;

  const seconds = Math.floor((Date.now() - activeTripStart) / 1000);
  const earnings = calculateTripEarnings(seconds);

  document.getElementById("tripTime").textContent =
    formatClock(seconds);

  document.getElementById("tripEarnings").textContent =
    formatMoney(earnings);
}

/* =========================================
   СЛАЙДЕРЫ НАЧАЛА И ОКОНЧАНИЯ ПОЕЗДКИ
========================================= */

function setupSwipe(element, onComplete) {
  if (!element) return;

  const knob = element.querySelector(".swipe-knob");
  const progress = element.querySelector(".swipe-progress");

  let dragging = false;
  let startX = 0;
  let currentX = 0;
  let completed = false;

  const maxTravel = () => {
    return Math.max(0, element.clientWidth - knob.offsetWidth - 12);
  };

  function reset() {
    currentX = 0;
    knob.style.transform = "translateX(0px)";
    progress.style.width = "0px";
    dragging = false;
  }

  function pointerDown(event) {
    if (completed) return;

    dragging = true;
    startX = event.clientX - currentX;

    element.setPointerCapture?.(event.pointerId);
  }

  function pointerMove(event) {
    if (!dragging || completed) return;

    const max = maxTravel();
    currentX = Math.max(0, Math.min(max, event.clientX - startX));

    knob.style.transform = `translateX(${currentX}px)`;
    progress.style.width = `${currentX + knob.offsetWidth + 6}px`;

    if (max > 0 && currentX / max >= 0.88) {
      completed = true;
      dragging = false;

      reset();
      onComplete();

      setTimeout(() => {
        completed = false;
      }, 500);
    }
  }

  function pointerUp() {
    if (!dragging) return;

    const max = maxTravel();

    if (max > 0 && currentX / max >= 0.88) {
      completed = true;
      reset();
      onComplete();

      setTimeout(() => {
        completed = false;
      }, 500);
    } else {
      reset();
    }
  }

  element.addEventListener("pointerdown", pointerDown);
  element.addEventListener("pointermove", pointerMove);
  element.addEventListener("pointerup", pointerUp);
  element.addEventListener("pointercancel", pointerUp);
  element.addEventListener("lostpointercapture", pointerUp);
}

setupSwipe(document.getElementById("startSwipe"), startTrip);
setupSwipe(document.getElementById("stopSwipe"), stopTrip);

/* =========================================
   НАЧАЛО ПОЕЗДКИ
========================================= */

function startTrip() {
  if (activeTripStart) return;

  activeTripStart = Date.now();

  document.getElementById("tripSheet").classList.add("visible");
  document.getElementById("startSwipe").style.display = "none";

  document.getElementById("trackingStatus").textContent =
    "Поездка активна";

  updateTripDisplay();

  clearInterval(tripTimer);

  tripTimer = setInterval(() => {
    updateTripDisplay();
  }, 1000);

  showToast("Поездка началась");
}

/* =========================================
   ЗАВЕРШЕНИЕ ПОЕЗДКИ
========================================= */

function stopTrip() {
  if (!activeTripStart) return;

  const endTime = Date.now();
  const duration = Math.max(
    0,
    Math.floor((endTime - activeTripStart) / 1000)
  );

  const earnings = calculateTripEarnings(
    duration,
    activeTripStart
  );

  const trip = {
    id: `${endTime}`,
    date: new Date(activeTripStart).toISOString(),
    endDate: new Date(endTime).toISOString(),
    duration,
    earnings
  };

  appData.trips.unshift(trip);

  saveData();

  activeTripStart = null;

  clearInterval(tripTimer);
  tripTimer = null;

  document.getElementById("tripSheet").classList.remove("visible");
  document.getElementById("startSwipe").style.display = "flex";

  document.getElementById("trackingStatus").textContent =
    "Поездка завершена";

  updateMonthlyEarnings();
  renderHistory();

  showToast(`Поездка завершена · ${formatMoney(earnings)} ₽`);
}

/* =========================================
   ПАНЕЛЬ ПОЕЗДКИ
========================================= */

document.getElementById("sheetHandle")?.addEventListener("click", () => {
  const map = document.getElementById("tripMap");

  if (!map) return;

  map.hidden = !map.hidden;
});

/* =========================================
   ИСТОРИЯ ПОЕЗДОК
========================================= */

function renderHistory() {
  const list = document.getElementById("historyList");

  if (!list) return;

  if (!appData.trips.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">◷</div>
        <h2>Пока нет поездок</h2>
        <p>Здесь появится история твоих поездок и заработка</p>
      </div>
    `;
    return;
  }

  list.innerHTML = appData.trips.map(trip => {
    const date = formatDate(trip.date);
    const time = formatTime(trip.date);
    const duration = formatDuration(trip.duration);
    const earnings = formatMoney(trip.earnings);

    return `
      <article class="history-item">
        <div class="history-item-info">
          <div class="history-item-date">
            ${date}${time ? ` · ${time}` : ""}
          </div>
          <div class="history-item-duration">
            ${duration}
          </div>
        </div>
        <div class="history-item-earnings">
          ${earnings} ₽
        </div>
      </article>
    `;
  }).join("");
}

/* =========================================
   PDF-ОТЧЁТ: ПЕЧАТНАЯ ВЕРСИЯ
========================================= */

function getReportTrips(period) {
  const now = new Date();

  return appData.trips.filter(trip => {
    const date = new Date(trip.date);

    if (Number.isNaN(date.getTime())) return false;

    if (period === "all") return true;

    if (period === "day") {
      return date.toDateString() === now.toDateString();
    }

    if (period === "week") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      start.setHours(0, 0, 0, 0);

      return date >= start && date <= now;
    }

    if (period === "month") {
      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    }

    return true;
  });
}

function createReport(trips, period) {
  const totalEarnings = trips.reduce(
    (sum, trip) => sum + (Number(trip.earnings) || 0),
    0
  );

  const totalDuration = trips.reduce(
    (sum, trip) => sum + (Number(trip.duration) || 0),
    0
  );

  const periodNames = {
    day: "За сегодня",
    week: "За последние 7 дней",
    month: "За текущий месяц",
    all: "За всё время"
  };

  const rows = trips.map((trip, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${formatDate(trip.date)} ${formatTime(trip.date)}</td>
      <td>${formatDuration(trip.duration)}</td>
      <td>${formatMoney(trip.earnings)} ₽</td>
    </tr>
  `).join("");

  const report = document.createElement("div");
  report.id = "printReport";

  report.innerHTML = `
    <div class="print-report-inner">
      <h1>RUBER GO</h1>
      <h2>Отчёт о поездках</h2>
      <p>${periodNames[period] || "Выбранный период"}</p>
      <p>Водитель: ${escapeHtml(getDriverName())}</p>
      <hr>

      <div class="print-summary">
        <p><strong>Количество поездок:</strong> ${trips.length}</p>
        <p><strong>Общее время:</strong> ${escapeHtml(formatDuration(totalDuration))}</p>
        <p><strong>Общий заработок:</strong> ${formatMoney(totalEarnings)} ₽</p>
      </div>

      <h3>Детализация поездок</h3>

      ${
        trips.length
          ? `
            <table>
              <thead>
                <tr>
                  <th>№</th>
                  <th>Дата и время</th>
                  <th>Длительность</th>
                  <th>Заработок</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          `
          : "<p>За выбранный период поездок нет.</p>"
      }

      <hr>
      <p class="print-footer">
        Сформировано приложением RUBER GO · ${formatDate(new Date())}
      </p>
    </div>
  `;

  return report;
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

document.getElementById("exportReport")?.addEventListener("click", () => {
  const period = document.getElementById("reportPeriod").value;
  const trips = getReportTrips(period);

  document.getElementById("printReport")?.remove();

  const report = createReport(trips, period);
  document.body.appendChild(report);

  window.print();

  setTimeout(() => {
    report.remove();
  }, 1500);
});

/* =========================================
   ПЕРВЫЙ ЗАПУСК
========================================= */

async function initializeApp() {
  loadProfile();
  updateMonthlyEarnings();
  renderHistory();

  document.getElementById("tripSheet").classList.remove("visible");

  await loadCarPhoto();

  showProfileSection("profileMenu");
}

initializeApp();
