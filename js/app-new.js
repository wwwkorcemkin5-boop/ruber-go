
import { loadData, saveData } from "./services/storage.js";

import {
  formatMoney,
  formatDuration,
  formatDate,
  formatTime,
  calculateDuration,
  calculateWaitSeconds,
  calculateMovingFare,
  calculateWaitFare,
  calculateTripTotal,
  isNightTime
} from "./services/calculations.js";

import {
  savePhoto,
  getPhoto,
  deletePhoto
} from "./services/photos.js";

import {
  createReportData,
  createReportHtml,
  calculateReportStats,
  filterTripsByPeriod
} from "./services/reports.js";

import { createNavigationController } from "./components/navigation.js";
import { createTripController } from "./components/trip.js";
import { createVehiclesController } from "./components/vehicles.js";

import { createHomeController } from "./pages/home.js";
import { createHistoryController } from "./pages/history.js";
import { createChatsController } from "./pages/chat.js";
import { createProfileController } from "./pages/profile.js";

// Проверяем, что модули загружаются.
console.log("RUBER GO: модули успешно подключены");

// Пока не запускаем новую логику приложения.
// Сначала проверим все импорты и совместимость файлов.
