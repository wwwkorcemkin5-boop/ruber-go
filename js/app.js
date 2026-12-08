
/* =====================================
   RUBER GO — ОСНОВНАЯ ЛОГИКА
===================================== */

// Пока тариф не согласован, заработок не начисляем.
// Позже установим реальную ставку.
const RATE_PER_MINUTE = 0;

let tripStartedAt = null;
let timerInterval = null;
let isTripActive = false;

const $ = (id) => document.getElementById(id);

const pages = {
  homePage: "homePage",
  historyPage: "historyPage",
  chatPage: "chatPage",
  profilePage: "profilePage"
};

/* =====================================
   СОХРАНЕНИЕ ДАННЫХ
===================================== */

function getData() {
  try {
    return JSON.parse(localStorage.getItem("ruberGoData")) || {
      name: "",
      car: "",
      carNumber: "",
      trips: []
    };
  } catch {
    return {
      name: "",
      car: "",
      carNumber: "",
      trips: []
    };
  }
}

function saveData(data) {
  localStorage.setItem("ruberGoData", JSON.stringify(data));
}

let appData = getData();

/* =====================================
   УВЕДОМЛЕНИЯ
===================================== */

function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("visible");

  setTimeout(() => {
    toast.classList.remove("visible");
  }, 2500);
}

/* =====================================
   НАВИГАЦИЯ
===================================== */

function openPage(pageId) {
  if (!pages[pageId]) return;

  if (isTripActive && pageId !== "homePage") {
    showToast("Сначала вернись на главный экран");
    return;
  }

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  $(pageId).classList.add("active");

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  if (pageId === "historyPage") {
    renderHistory();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

$("avatarButton").addEventListener("click", () => {
  openPage("profilePage");
});

/* =====================================
   ПРОФИЛЬ
===================================== */

function loadProfile() {
  $("driverName").value = appData.name || "";
  $("carName").value = appData.car || "";
  $("carNumber").value = appData.carNumber || "";

  $("driverGreeting").textContent =
    appData.name || "Водитель";

  $("avatarButton").textContent =
    appData.name ? appData.name[0].toUpperCase() : "Д";

  $("homeCarName").textContent =
    appData.car || "Автомобиль не добавлен";
}

$("saveProfile").addEventListener("click", () => {
  appData.name = $("driverName").value.trim();
  appData.car = $("carName").value.trim();
  appData.carNumber = $("carNumber").value.trim();

  saveData(appData);
  loadProfile();

  showToast("Данные успешно сохранены");
});

/* =====================================
   ЗАРАБОТОК
===================================== */

function calculateMonthlyEarnings() {
  const now = new Date();

  return appData.trips
    .filter(trip => {
      const date = new Date(trip.date);

      return date.getMonth() === now.getMonth() &&
             date.getFullYear() === now.getFullYear();
    })
    .reduce((sum, trip) => sum + trip.earnings, 0);
}

function updateMonthlyEarnings() {
  $("monthlyEarnings").textContent =
    Math.round(calculateMonthlyEarnings()).toLocaleString("ru-RU");
}

/* =====================================
   ВРЕМЯ И ДЕНЬГИ
===================================== */

function getTripDuration() {
  if (!tripStartedAt) return 0;

  return Math.max(
    0,
    Math.floor((Date.now() - tripStartedAt) / 1000)
  );
}

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function calculateTripEarnings(seconds) {
  return Math.floor(
    (seconds / 60) * RATE_PER_MINUTE
  );
}

function updateTripDisplay() {
  if (!isTripActive) return;

  const seconds = getTripDuration();
  const earnings = calculateTripEarnings(seconds);

  $("tripTime").textContent = formatTime(seconds);

  $("tripEarnings").textContent =
    earnings.toLocaleString("ru-RU");
}

/* =====================================
   НАЧАЛО ПОЕЗДКИ
===================================== */

function startTrip() {
  if (isTripActive) return;

  tripStartedAt = Date.now();
  isTripActive = true;

  $("tripSheet").classList.add("visible");
  $("tripSheet").classList.remove("is-collapsed");

  $("trackingStatus").textContent = "Поездка активна";
  $("startContainer").style.display = "none";

  updateTripDisplay();

  timerInterval = setInterval(updateTripDisplay, 1000);

  showToast("Поездка началась!");
}

$("startSwipe").addEventListener("input", (event) => {
  if (Number(event.target.value) >= 95) {
    event.target.value = 0;
    startTrip();
  }
});

/* =====================================
   ЗАВЕРШЕНИЕ ПОЕЗДКИ
===================================== */

function stopTrip() {
  if (!isTripActive) return;

  const duration = getTripDuration();
  const earnings = calculateTripEarnings(duration);

  clearInterval(timerInterval);
  timerInterval = null;

  appData.trips.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    duration: duration,
    earnings: earnings
  });

  saveData(appData);

  isTripActive = false;
  tripStartedAt = null;

  $("tripSheet").classList.remove("visible");
  $("tripSheet").classList.remove("is-collapsed");

  $("startContainer").style.display = "flex";
  $("trackingStatus").textContent =
    "Автоматическое отслеживание выключено";

  $("startSwipe").value = 0;

  updateMonthlyEarnings();
  renderHistory();

  showToast(
    `Поездка завершена. Заработано ${earnings} ₽`
  );
}

$("stopTrip").addEventListener("click", stopTrip);

/* =====================================
   СВОРАЧИВАНИЕ ОКНА ПОЕЗДКИ
===================================== */

const sheet = $("tripSheet");
const handle = $("sheetHandle");

handle.addEventListener("click", () => {
  sheet.classList.toggle("is-collapsed");
});

let touchStartY = 0;

handle.addEventListener("touchstart", event => {
  touchStartY = event.touches[0].clientY;
}, { passive: true });

handle.addEventListener("touchend", event => {
  const touchEndY = event.changedTouches[0].clientY;
  const difference = touchEndY - touchStartY;

  if (difference > 30) {
    sheet.classList.add("is-collapsed");
  }

  if (difference < -30) {
    sheet.classList.remove("is-collapsed");
  }
}, { passive: true });

/* =====================================
   ИСТОРИЯ ПОЕЗДОК
===================================== */

function renderHistory() {
  const container = $("historyList");

  if (!appData.trips.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">☷</div>
        <h2>Поездок пока нет</h2>
        <p>Здесь появятся твои завершённые поездки</p>
      </div>
    `;
    return;
  }

  container.innerHTML = appData.trips.map(trip => {
    const date = new Date(trip.date);

    return `
      <div class="history-item">
        <div>
          <strong>${formatTime(trip.duration)}</strong>
          <p>${date.toLocaleDateString("ru-RU")} ·
             ${date.toLocaleTimeString("ru-RU", {
               hour: "2-digit",
               minute: "2-digit"
             })}</p>
        </div>
        <div>
          <strong>${trip.earnings.toLocaleString("ru-RU")} ₽</strong>
          <p>Заработано</p>
        </div>
      </div>
    `;
  }).join("");
}

/* =====================================
   ЗАПУСК ПРИЛОЖЕНИЯ
===================================== */

function initializeApp() {
  loadProfile();
  updateMonthlyEarnings();
  renderHistory();

  $("tripSheet").classList.remove("visible");
}

initializeApp();
