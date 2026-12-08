
import { loadData, saveData, makeId, createDefaultVehicle } from "./services/storage.js";

import {
  calculateTripTotal,
  formatMoney,
  formatDate,
  formatTime,
  formatDuration
} from "./services/calculations.js";

import { createNavigationController } from "./components/navigation.js";
import { createTripController } from "./components/trip.js";

import { createHomeController } from "./pages/home.js";
import { createProfileController } from "./pages/profile.js";
import { createHistoryController } from "./pages/history.js";
import { createChatsController } from "./pages/chats.js";

// ----------------------------------
// ОСНОВНЫЕ ДАННЫЕ
// ----------------------------------

const appData = loadData();

const byId = (id) => document.getElementById(id);

function saveAppData() {
  return saveData(appData);
}

// ----------------------------------
// УВЕДОМЛЕНИЯ
// ----------------------------------

let toastTimer = null;

function showToast(message) {
  const toast = byId("toast");

  if (!toast) {
    console.log(message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("visible");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("visible");
  }, 2500);
}

// ----------------------------------
// ВЫБРАННЫЙ АВТОМОБИЛЬ
// ----------------------------------

function getSelectedVehicle() {
  return appData.vehicles.find(
    vehicle => vehicle.id === appData.selectedVehicleId
  ) || appData.vehicles[0] || null;
}

function renderVehicleList() {
  const container = byId("profileVehicleList");
  if (!container) return;

  container.innerHTML = "";

  appData.vehicles.forEach(vehicle => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "profile-menu-item vehicle-list-item";

    if (vehicle.id === appData.selectedVehicleId) {
      button.classList.add("active");
    }

    const name = vehicle.name || "Автомобиль";
    const number = vehicle.number || "";

    button.textContent = number ? `${name} · ${number}` : name;

    button.addEventListener("click", () => {
      appData.selectedVehicleId = vehicle.id;

      if (!saveAppData()) {
        showToast("Не удалось сохранить выбор автомобиля");
        return;
      }

      renderVehicleList();
      homeController.updateHomeVehicle();
      showToast("Автомобиль выбран");
    });

    container.appendChild(button);
  });
}

// ----------------------------------
// СТРАНИЦЫ И МОДУЛИ
// ----------------------------------

function updateMonthlyEarnings() {
  const element = byId("monthlyEarnings");
  if (!element) return;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const total = appData.trips.reduce((sum, trip) => {
    const date = new Date(trip.startTime || trip.date);

    if (
      Number.isNaN(date.getTime()) ||
      date.getMonth() !== currentMonth ||
      date.getFullYear() !== currentYear
    ) {
      return sum;
    }

    const moving = Number(trip.movingEarnings) || 0;
    const waiting = Number(trip.waitEarnings) || 0;

    return sum + calculateTripTotal(moving, waiting);
  }, 0);

  element.textContent = formatMoney(total);
}

function updateGreeting() {
  const personal = appData.personal || {};
  const name = personal.firstName || "Водитель";

  const greeting = byId("driverGreeting");
  if (greeting) {
    greeting.textContent = `Здравствуйте, ${name}!`;
  }
}

const navigationController = createNavigationController({
  byId,
  canNavigate: (pageId) => {
    return !appData.activeTrip || pageId === "homePage";
  }
});

const openPage = navigationController.openPage;

const profileController = createProfileController({
  appData,
  byId,
  saveData: saveAppData,
  showToast,
  updateGreeting,
  renderVehicleList,
  loadVehiclePhoto: () => {},
  loadReport: updateReport
});

const homeController = createHomeController({
  appData,
  byId,
  openPage,
  openProfileSection: profileController.openProfileSection,
  updateMonthlyEarnings
});

const historyController = createHistoryController({
  appData,
  byId,
  showToast
});

const tripController = createTripController({
  appData,
  byId,
  saveData: saveAppData,
  getSelectedVehicle,
  openPage,
  openProfileSection: profileController.openProfileSection,
  showToast,
  renderHistory: historyController.renderHistory,
  updateMonthlyEarnings
});

const chatsController = createChatsController({
  byId
});

// ----------------------------------
// ОТЧЁТЫ
// ----------------------------------

function updateReport() {
  const periodElement = byId("reportPeriod");
  const period = periodElement ? periodElement.value : "all";

  const now = new Date();

  const filteredTrips = appData.trips.filter(trip => {
    const date = new Date(trip.startTime || trip.date);

    if (Number.isNaN(date.getTime())) return false;

    if (period === "all") return true;

    if (period === "day") {
      return date.toDateString() === now.toDateString();
    }

    if (period === "week") {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      return date >= weekAgo && date <= now;
    }

    if (period === "month") {
      return (
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    }

    return true;
  });

  const totalEarnings = filteredTrips.reduce((sum, trip) => {
    return sum + calculateTripTotal(
      Number(trip.movingEarnings) || 0,
      Number(trip.waitEarnings) || 0
    );
  }, 0);

  const totalDuration = filteredTrips.reduce((sum, trip) => {
    return sum + (Number(trip.duration) || 0);
  }, 0);

  if (byId("reportTripCount")) {
    byId("reportTripCount").textContent = filteredTrips.length;
  }

  if (byId("reportTotalDuration")) {
    byId("reportTotalDuration").textContent =
      formatDuration(totalDuration);
  }

  if (byId("reportTotalEarnings")) {
    byId("reportTotalEarnings").textContent =
      formatMoney(totalEarnings);
  }

  const list = byId("reportTripsList");

  if (list) {
    list.innerHTML = "";

    filteredTrips.forEach(trip => {
      const item = document.createElement("div");
      item.className = "history-item";

      const date = formatDate(trip.startTime || trip.date);
      const amount = calculateTripTotal(
        Number(trip.movingEarnings) || 0,
        Number(trip.waitEarnings) || 0
      );

      item.textContent = `${date} — ${formatMoney(amount)}`;
      list.appendChild(item);
    });
  }
}

function initializeReportControls() {
  const period = byId("reportPeriod");
  if (period) {
    period.addEventListener("change", updateReport);
  }

  const exportButton = byId("exportReport");

  if (exportButton) {
    exportButton.addEventListener("click", () => {
      updateReport();
      window.print();
    });
  }
}

// ----------------------------------
// ЗАПУСК ПРИЛОЖЕНИЯ
// ----------------------------------

function initializeApp() {
  updateGreeting();
  renderVehicleList();
  updateMonthlyEarnings();

  navigationController.initializeNavigation();

  homeController.initializeHomeControls();
  profileController.initializeProfileControls();
  historyController.initializeHistoryControls();
  chatsController.initializeChats();

  tripController.initializeTripControls();

  initializeReportControls();
  updateReport();

  // Если поездка была активна до закрытия приложения,
  // восстанавливаем её состояние.
  if (appData.activeTrip) {
    tripController.resumeActiveTrip();
  }

  console.log("RUBER GO: приложение запущено");
}

initializeApp();

// ----------------------------------
// ОФЛАЙН-РЕЖИМ
// ----------------------------------

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(registration => {
        console.log(
          "RUBER GO: офлайн-режим подключён",
          registration.scope
        );
      })
      .catch(error => {
        console.error(
          "Ошибка подключения Service Worker:",
          error
        );
      });
  });
}
