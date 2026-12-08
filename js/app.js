
/* =====================================
   RUBER GO — ОСНОВНАЯ ЛОГИКА
===================================== */

const RATE_PER_MINUTE = 0;

let tripStartedAt = null;
let timerInterval = null;
let isTripActive = false;

const $ = (id) => document.getElementById(id);

const pages = {
  homePage: true,
  historyPage: true,
  chatPage: true,
  profilePage: true
};

/* СОХРАНЕНИЕ ДАННЫХ */

function getData() {
  const emptyData = {
    name: "",
    car: "",
    carNumber: "",
    trips: []
  };

  try {
    const saved = JSON.parse(localStorage.getItem("ruberGoData"));
    if (!saved || typeof saved !== "object") return emptyData;

    return {
      ...emptyData,
      ...saved,
      trips: Array.isArray(saved.trips) ? saved.trips : []
    };
  } catch {
    return emptyData;
  }
}

function saveData(data) {
  try {
    localStorage.setItem("ruberGoData", JSON.stringify(data));
  } catch {
    showToast("Не удалось сохранить данные");
  }
}

let appData = getData();

/* УВЕДОМЛЕНИЯ */

let toastTimeout = null;

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("visible");

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove("visible");
  }, 2500);
}

/* НАВИГАЦИЯ */

function openPage(pageId) {
  if (!pages[pageId]) return;

  if (isTripActive && pageId !== "homePage") {
    showToast("Во время поездки доступен главный экран");
    return;
  }

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
    page.scrollTop = 0;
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
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

$("avatarButton").addEventListener("click", () => {
  openPage("profilePage");
});

/* ПРОФИЛЬ */

function loadProfile() {
  $("driverName").value = appData.name || "";
  $("carName").value = appData.car || "";
  $("carNumber").value = appData.carNumber || "";

  $("driverGreeting").textContent =
    appData.name || "Водитель";

  $("avatarButton").textContent =
    appData.name ? appData.name.trim()[0].toUpperCase() : "Д";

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

/* ЗАРАБОТОК */

function calculateMonthlyEarnings() {
  const now = new Date();

  return appData.trips
    .filter(trip => {
      const date = new Date(trip.date);

      return !Number.isNaN(date.getTime()) &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();
    })
    .reduce((sum, trip) => sum + (Number(trip.earnings) || 0), 0);
}

function updateMonthlyEarnings() {
  $("monthlyEarnings").textContent =
    Math.round(calculateMonthlyEarnings()).toLocaleString("ru-RU");
}

/* ВРЕМЯ И ДЕНЬГИ */

function getTripDuration() {
  if (!tripStartedAt) return 0;

  return Math.max(
    0,
    Math.floor((Date.now() - tripStartedAt) / 1000)
  );
}

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function calculateTripEarnings(seconds) {
  return Math.floor((seconds / 60) * RATE_PER_MINUTE);
}

function updateTripDisplay() {
  if (!isTripActive) return;

  const seconds = getTripDuration();
  const earnings = calculateTripEarnings(seconds);

  $("tripTime").textContent = formatTime(seconds);
  $("tripEarnings").textContent = earnings.toLocaleString("ru-RU");
}

/* УПРАВЛЕНИЕ СВАЙДЕРОМ */

function setupSwipe(element, onComplete) {
  const knob = element.querySelector(".swipe-knob");
  const progressBar = element.querySelector(".swipe-progress");

  let pointerId = null;
  let progress = 0;
  let maxDistance = 0;

  function resetSwipe() {
    element.classList.remove("dragging");
    element.classList.add("returning");

    knob.style.left = "8px";
    progressBar.style.width = "0%";
    progress = 0;

    setTimeout(() => {
      element.classList.remove("returning");
    }, 300);
  }

  function moveSwipe(clientX) {
    const rect = element.getBoundingClientRect();
    maxDistance = Math.max(0, rect.width - knob.offsetWidth - 16);

    const knobWidth = knob.offsetWidth;
    const knobCenter = clientX - rect.left - knobWidth / 2;

    progress = maxDistance > 0
      ? Math.min(1, Math.max(0, (knobCenter - 8) / maxDistance))
      : 0;

    const left = 8 + maxDistance * progress;

    knob.style.left = `${left}px`;
    progressBar.style.width =
      `${((left + knobWidth) / rect.width) * 100}%`;
  }

  element.addEventListener("pointerdown", event => {
    if (pointerId !== null) return;

    pointerId = event.pointerId;
    element.setPointerCapture(pointerId);

    element.classList.remove("returning");
    element.classList.add("dragging");

    moveSwipe(event.clientX);
  });

  element.addEventListener("pointermove", event => {
    if (event.pointerId !== pointerId) return;

    moveSwipe(event.clientX);
  });

  function finishSwipe(event) {
    if (event.pointerId !== pointerId) return;

    const completed = progress >= 0.88;
    pointerId = null;

    element.classList.remove("dragging");

    if (completed) {
      resetSwipe();
      onComplete();
    } else {
      resetSwipe();
    }
  }

  element.addEventListener("pointerup", finishSwipe);
  element.addEventListener("pointercancel", event => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    resetSwipe();
  });

  element.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onComplete();
    }
  });
}

/* НАЧАЛО ПОЕЗДКИ */

function startTrip() {
  if (isTripActive) return;

  tripStartedAt = Date.now();
  isTripActive = true;

  $("tripSheet").classList.add("visible");
  $("tripSheet").classList.remove("is-collapsed");

  $("trackingStatus").textContent = "Поездка активна";
  $("startSwipe").style.display = "none";

  updateTripDisplay();

  timerInterval = setInterval(updateTripDisplay, 1000);

  showToast("Поездка началась!");
}

setupSwipe($("startSwipe"), startTrip);

/* ЗАВЕРШЕНИЕ ПОЕЗДКИ */

function stopTrip() {
  if (!isTripActive) return;

  const duration = getTripDuration();
  const earnings = calculateTripEarnings(duration);

  clearInterval(timerInterval);
  timerInterval = null;

  appData.trips.unshift({
    id: Date.now(),
    date: new Date().toISOString(),
    duration,
    earnings
  });

  saveData(appData);

  isTripActive = false;
  tripStartedAt = null;

  $("tripSheet").classList.remove("visible");
  $("tripSheet").classList.remove("is-collapsed");

  $("startSwipe").style.display = "flex";
  $("trackingStatus").textContent =
    "Автоматическое отслеживание выключено";

  updateMonthlyEarnings();
  renderHistory();

  showToast(
    `Поездка завершена. Заработано ${earnings} ₽`
  );
}

setupSwipe($("stopSwipe"), stopTrip);

/* СВОРАЧИВАНИЕ ПАНЕЛИ ПОЕЗДКИ */

const sheet = $("tripSheet");
const handle = $("sheetHandle");

let handleStartY = null;
let suppressHandleClick = false;

handle.addEventListener("pointerdown", event => {
  handleStartY = event.clientY;
});

handle.addEventListener("pointerup", event => {
  if (handleStartY === null) return;

  const difference = event.clientY - handleStartY;
  handleStartY = null;

  if (Math.abs(difference) > 25) {
    suppressHandleClick = true;

    if (difference > 0) {
      sheet.classList.add("is-collapsed");
    } else {
      sheet.classList.remove("is-collapsed");
    }
  }
});

handle.addEventListener("click", () => {
  if (suppressHandleClick) {
    suppressHandleClick = false;
    return;
  }

  sheet.classList.toggle("is-collapsed");
});

/* ИСТОРИЯ ПОЕЗДОК */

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
    const duration = Number(trip.duration) || 0;
    const earnings = Number(trip.earnings) || 0;

    return `
      <div class="history-item">
        <div>
          <strong>${formatTime(duration)}</strong>
          <p>${date.toLocaleDateString("ru-RU")} ·
             ${date.toLocaleTimeString("ru-RU", {
               hour: "2-digit",
               minute: "2-digit"
             })}</p>
        </div>
        <div>
          <strong>${earnings.toLocaleString("ru-RU")} ₽</strong>
          <p>Заработано</p>
        </div>
      </div>
    `;
  }).join("");
}

/* ЗАПУСК */

function initializeApp() {
  loadProfile();
  updateMonthlyEarnings();
  renderHistory();

  $("tripSheet").classList.remove("visible");
}

initializeApp();
