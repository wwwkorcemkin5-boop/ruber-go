
import { loadData, saveData } from "./services/storage.js";

import {
  formatMoney,
  formatDuration,
  calculateTripTotal
} from "./services/calculations.js";

import {
  savePhoto,
  getPhoto,
  deletePhoto
} from "./services/photos.js";

import { createNavigationController } from "./components/navigation.js";
import { createTripController } from "./components/trip.js";
import { createVehiclesController } from "./components/vehicles.js";

import { createHomeController } from "./pages/home.js";
import { createHistoryController } from "./pages/history.js";
import { createChatsController } from "./pages/chat.js";
import { createProfileController } from "./pages/profile.js";

const byId = (id) => document.getElementById(id);

// Загружаем прежние данные RUBER GO.
const appData = loadData();

// Сохраняем именно общий объект данных.
const saveAppData = () => saveData(appData);

// Уведомления.
function showToast(message) {
  const toast = byId("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("visible", "show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("visible", "show");
  }, 2800);
}

// Заработок за текущий месяц.
function updateMonthlyEarnings() {
  const element = byId("monthlyEarnings");
  if (!element) return;

  const now = new Date();

  const total = (appData.trips || []).reduce((sum, trip) => {
    const date = new Date(trip.date || trip.startTime);

    if (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    ) {
      const earnings =
        trip.movingEarnings !== undefined ||
        trip.waitEarnings !== undefined
          ? calculateTripTotal(
              Number(trip.movingEarnings) || 0,
              Number(trip.waitEarnings) || 0
            )
          : Number(trip.earnings) || 0;

      return sum + earnings;
    }

    return sum;
  }, 0);

  element.textContent = formatMoney(total) + " ₽";
}

// Переменные для взаимосвязанных контроллеров.
let openPage = () => {};
let openProfileSection = () => {};
let vehiclesController = null;

// Навигация.
const navigationController = createNavigationController({
  byId,

  canNavigate: () => !appData.activeTrip,

  onPageChange: () => {}
});

openPage = navigationController.openPage;

// Автомобили.
vehiclesController = createVehiclesController({
  appData,
  byId,
  saveData: saveAppData,
  showToast,

  updateHomeVehicle: () => {
    homeController?.updateHomeVehicle();
  },

  openProfileSection: (sectionId) => {
    openProfileSection(sectionId);
  }
});

// Главный экран.
const homeController = createHomeController({
  appData,
  byId,
  openPage,

  openProfileSection: (sectionId) => {
    openProfileSection(sectionId);
  },

  updateMonthlyEarnings
});

// Фотография автомобиля в профиле.
let profilePhotoUrl = null;

async function loadVehiclePhoto() {
  const vehicle = vehiclesController.getSelectedVehicle();

  const photo = byId("vehiclePhoto");
  const placeholder = byId("vehiclePhotoPlaceholder");

  if (!photo || !placeholder) return;

  if (profilePhotoUrl) {
    URL.revokeObjectURL(profilePhotoUrl);
    profilePhotoUrl = null;
  }

  photo.hidden = true;
  placeholder.hidden = false;

  if (!vehicle?.photoKey) return;

  try {
    const blob = await getPhoto(vehicle.photoKey);

    if (
      vehiclesController.getSelectedVehicle()?.id !== vehicle.id ||
      !blob
    ) {
      return;
    }

    profilePhotoUrl = URL.createObjectURL(blob);
    photo.src = profilePhotoUrl;
    photo.hidden = false;
    placeholder.hidden = true;
  } catch (error) {
    console.error("Ошибка загрузки фотографии:", error);
  }
}

// Выбор фотографии автомобиля.
function initializePhotoControls() {
  const chooseButton = byId("chooseCarPhoto");
  const input = byId("carPhotoInput");
  const removeButton = byId("removeCarPhoto");

  chooseButton?.addEventListener("click", () => {
    input?.click();
  });

  input?.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Выберите изображение");
      input.value = "";
      return;
    }

    const vehicle = vehiclesController.getSelectedVehicle();

    if (!vehicle) {
      showToast("Сначала добавьте автомобиль");
      input.value = "";
      return;
    }

    const photoKey = vehicle.photoKey || "vehicle-" + vehicle.id;

    try {
      await savePhoto(photoKey, file);

      const previousKey = vehicle.photoKey;
      vehicle.photoKey = photoKey;

      if (!saveAppData()) {
        vehicle.photoKey = previousKey || null;

        if (!previousKey) {
          await deletePhoto(photoKey);
        }

        showToast("Не удалось сохранить фотографию");
        return;
      }

      await loadVehiclePhoto();
      await homeController.updateHomeVehicle();

      showToast("Фотография сохранена");
    } catch (error) {
      console.error(error);
      showToast("Ошибка сохранения фотографии");
    }

    input.value = "";
  });

  removeButton?.addEventListener("click", async () => {
    const vehicle = vehiclesController.getSelectedVehicle();

    if (!vehicle?.photoKey) {
      showToast("Фотография не выбрана");
      return;
    }

    const previousKey = vehicle.photoKey;
    vehicle.photoKey = null;

    if (!saveAppData()) {
      vehicle.photoKey = previousKey;
      showToast("Не удалось удалить фотографию");
      return;
    }

    try {
      await deletePhoto(previousKey);
    } catch (error) {
      console.error(error);
    }

    await loadVehiclePhoto();
    await homeController.updateHomeVehicle();

    showToast("Фотография удалена");
  });
}

// Отчёты.
function loadReport() {
  const period = byId("reportPeriod")?.value || "month";
  const now = new Date();

  let trips = [...(appData.trips || [])];

  if (period !== "all") {
    trips = trips.filter((trip) => {
      const date = new Date(trip.date || trip.startTime);

      if (Number.isNaN(date.getTime())) return false;

      if (period === "day") {
        return date.toDateString() === now.toDateString();
      }

      if (period === "week") {
        const weekAgo = new Date(now);
        weekAgo.setDate(now.getDate() - 7);
        return date >= weekAgo && date <= now;
      }

      return (
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth()
      );
    });
  }

  const total = trips.reduce((sum, trip) => {
    if (
      trip.movingEarnings !== undefined ||
      trip.waitEarnings !== undefined
    ) {
      return sum + calculateTripTotal(
        Number(trip.movingEarnings) || 0,
        Number(trip.waitEarnings) || 0
      );
    }

    return sum + (Number(trip.earnings) || 0);
  }, 0);

  const duration = trips.reduce(
    (sum, trip) => sum + (Number(trip.duration) || 0),
    0
  );

  if (byId("reportTripCount")) {
    byId("reportTripCount").textContent = trips.length;
  }

  if (byId("reportTotalDuration")) {
    byId("reportTotalDuration").textContent = formatDuration(duration);
  }

  if (byId("reportTotalEarnings")) {
    byId("reportTotalEarnings").textContent = formatMoney(total) + " ₽";
  }

  const list = byId("reportTripsList");

  if (list) {
    list.innerHTML = "";

    trips.forEach((trip) => {
      const item = document.createElement("div");
      item.className = "history-item";

      const title = document.createElement("strong");
      title.textContent = "Заказ №" + (
        trip.orderNumber || "—"
      );

      const amount = document.createElement("span");
      amount.textContent = formatMoney(
        trip.earnings || 0
      ) + " ₽";

      item.append(title, amount);
      list.appendChild(item);
    });
  }
}

// Профиль.
const profileController = createProfileController({
  appData,
  byId,
  saveData: saveAppData,
  showToast,

  updateGreeting: () => {
    homeController.updateGreeting();
  },

  renderVehicleList: () => {
    vehiclesController.renderVehicleList();
  },

  loadVehiclePhoto,

  loadReport
});

openProfileSection = profileController.openProfileSection;

// История.
const historyController = createHistoryController({
  appData,
  byId,
  showToast
});

// Чаты.
const chatsController = createChatsController({ byId });

// Поездки.
const tripController = createTripController({
  appData,
  byId,
  saveData: saveAppData,

  getSelectedVehicle: () => {
    return vehiclesController.getSelectedVehicle();
  },

  openPage,

  openProfileSection: (sectionId) => {
    openProfileSection(sectionId);
  },

  showToast,

  renderHistory: historyController.renderHistory,

  updateMonthlyEarnings
});

// Поиск и сортировка истории.
function initializeHistorySearch() {
  const search = byId("historySearch");
  const sort = byId("historySort");

  search?.addEventListener("input", () => {
    historyController.searchHistory(search.value);
  });

  sort?.addEventListener("change", () => {
    historyController.setSortDirection(sort.value);
  });
}

// Экспорт отчёта.
function initializeReportControls() {
  byId("reportPeriod")?.addEventListener("change", loadReport);

  byId("exportReport")?.addEventListener("click", () => {
    loadReport();
    window.print();
  });
}

// Запуск приложения.
function initializeApp() {
  // Навигация.
  navigationController.initializeNavigation();

  // Автомобили.
  vehiclesController.initializeVehicleControls();

  // Главный экран.
  homeController.updateGreeting();
  homeController.updateHomeVehicle();

  byId("avatarButton")?.addEventListener("click", () => {
    openPage("profilePage");
    openProfileSection("personalSection");
  });

  // Профиль.
  profileController.initializeProfileControls();

  // Фотографии.
  initializePhotoControls();

  // История.
  historyController.initializeHistoryControls();
  historyController.renderHistory();
  initializeHistorySearch();

  // Отчёты.
  initializeReportControls();
  loadReport();

  // Чаты.
  chatsController.initializeChats?.();

  // Управление поездками.
  tripController.initializeTripControls();

  // Скрываем окно подробностей до выбора поездки.
  if (byId("tripDetailOverlay")) {
    byId("tripDetailOverlay").hidden = true;
  }

  // Финальное обновление главного экрана.
  updateMonthlyEarnings();

  // Восстановление активной поездки после перезагрузки.
  tripController.resumeActiveTrip();

  console.log("RUBER GO: новая структура приложения запущена");
}

initializeApp();
