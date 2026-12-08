
import {
  formatMoney,
  formatDuration,
  calculateWaitSeconds,
  calculateMovingFare
} from "../services/calculations.js";

/**
 * Управление поездками RUBER GO.
 * Данные активной поездки хранятся в appData.activeTrip.
 */

export function createTripController({
  appData,
  byId,
  saveData,
  getSelectedVehicle,
  openPage,
  openProfileSection,
  showToast,
  renderHistory,
  updateMonthlyEarnings
}) {
  let tripTimer = null;

  function getActiveTrip() {
    return appData.activeTrip || null;
  }

  function getWaitRate() {
    const rate = Number(appData.tariff?.waitPerSecond);
    return Number.isFinite(rate) && rate >= 0 ? rate : 1;
  }

  function calculateWaitEarnings(intervals, now = Date.now()) {
    return calculateWaitSeconds(intervals, now) * getWaitRate();
  }

  function updateTripDisplay() {
    const activeTrip = getActiveTrip();
    if (!activeTrip) return;

    const now = Date.now();
    const start = new Date(activeTrip.startTime).getTime();

    const totalDuration = Math.max(
      0,
      Math.floor((now - start) / 1000)
    );

    const waitSeconds = calculateWaitSeconds(
      activeTrip.waitIntervals || [],
      now
    );

    const waitEarnings = calculateWaitEarnings(
      activeTrip.waitIntervals || [],
      now
    );

    const movingEarnings = calculateMovingFare(
      activeTrip.startTime,
      new Date(now).toISOString(),
      activeTrip.waitIntervals || [],
      appData.tariff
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

  function startTrip() {
    if (getActiveTrip()) {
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

    appData.activeTrip = {
      id: makeId(),
      startTime: now.toISOString(),
      waitIntervals: [],
      waiting: false,
      waitStart: null,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      vehicleNumber: vehicle.number || ""
    };

    saveData();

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

  function toggleWaiting() {
    const activeTrip = getActiveTrip();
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

      showToast(
        "Ожидание включено: " + formatMoney(getWaitRate()) + " ₽ за секунду"
      );
    } else {
      closeCurrentWaitInterval(activeTrip, now.toISOString());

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

    saveData();
    updateTripDisplay();
  }

  function closeCurrentWaitInterval(activeTrip, endTime) {
    const intervals = activeTrip.waitIntervals || [];
    const lastInterval = intervals[intervals.length - 1];

    if (lastInterval && !lastInterval.end) {
      lastInterval.end = endTime;
    }
  }

  function stopTrip() {
    const activeTrip = getActiveTrip();

    if (!activeTrip) {
      showToast("Нет активной поездки");
      return;
    }

    const now = new Date();

    if (activeTrip.waiting) {
      closeCurrentWaitInterval(activeTrip, now.toISOString());
      activeTrip.waiting = false;
    }

    const duration = Math.max(
      0,
      Math.floor(
        (now.getTime() - new Date(activeTrip.startTime).getTime()) / 1000
      )
    );

    const waitDuration = calculateWaitSeconds(
      activeTrip.waitIntervals || [],
      now.getTime()
    );

    const waitEarnings = calculateWaitEarnings(
      activeTrip.waitIntervals || [],
      now.getTime()
    );

    const movingEarnings = calculateMovingFare(
      activeTrip.startTime,
      now.toISOString(),
      activeTrip.waitIntervals || [],
      appData.tariff
    );

    const totalEarnings = movingEarnings + waitEarnings;

    const trip = {
      id: activeTrip.id,
      orderNumber: Number(appData.nextOrderNumber) || 1,

      date: activeTrip.startTime,
      startTime: activeTrip.startTime,
      endTime: now.toISOString(),

      duration,
      waitDuration,
      movingDuration: Math.max(0, duration - waitDuration),

      movingEarnings: Math.round(movingEarnings * 100) / 100,
      waitEarnings: Math.round(waitEarnings * 100) / 100,
      waitRatePerSecond: getWaitRate(),
      earnings: Math.round(totalEarnings * 100) / 100,

      waitIntervals: activeTrip.waitIntervals || [],

      vehicleId: activeTrip.vehicleId,
      vehicleName: activeTrip.vehicleName,
      vehicleNumber: activeTrip.vehicleNumber
    };

    appData.trips.unshift(trip);
    appData.nextOrderNumber = trip.orderNumber + 1;
    appData.activeTrip = null;

    if (!saveData()) {
      appData.trips.shift();
      appData.activeTrip = activeTrip;
      appData.nextOrderNumber = trip.orderNumber;
      showToast("Не удалось сохранить поездку. Попробуйте ещё раз.");
      return;
    }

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

    if (byId("waitButtonText")) {
      byId("waitButtonText").textContent = "Ожидание";
    }

    if (byId("waitButton")) {
      byId("waitButton").classList.remove("is-waiting");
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

    updateMonthlyEarnings();
    renderHistory();

    showToast(
      "Поездка №" + trip.orderNumber +
      " завершена. Итог: " + formatMoney(totalEarnings) + " ₽"
    );
  }

  function setupSwipe(element, onComplete) {
    if (!element) return;

    const knob = element.querySelector(".swipe-knob");
    const progress = element.querySelector(".swipe-progress");

    if (!knob || !progress) return;

    let pointerStart = 0;
    let currentPosition = 0;
    let dragging = false;

    const maxPosition = () => Math.max(
      0,
      element.clientWidth - knob.offsetWidth - 10
    );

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

  function initializeTripControls() {
    if (byId("startSwipe")) {
      setupSwipe(byId("startSwipe"), startTrip);
    }

    if (byId("stopSwipe")) {
      setupSwipe(byId("stopSwipe"), stopTrip);
    }

    if (byId("waitButton")) {
      byId("waitButton").addEventListener("click", toggleWaiting);
    }

    if (byId("sheetHandle")) {
      byId("sheetHandle").addEventListener("click", () => {
        const sheet = byId("tripSheet");
        if (sheet) sheet.classList.toggle("collapsed");
      });
    }
  }

  function resumeActiveTrip() {
    const activeTrip = getActiveTrip();
    if (!activeTrip) return;

    document.body.classList.add("trip-active");

    if (byId("tripSheet")) {
      byId("tripSheet").classList.add("visible");
    }

    if (byId("startSwipe")) {
      byId("startSwipe").hidden = true;
    }

    if (byId("trackingStatus")) {
      byId("trackingStatus").textContent =
        activeTrip.waiting ? "Ожидание пассажира" : "Вы на линии";
    }

    if (byId("waitButtonText")) {
      byId("waitButtonText").textContent =
        activeTrip.waiting ? "Продолжить поездку" : "Ожидание";
    }

    if (byId("waitButton")) {
      byId("waitButton").classList.toggle("is-waiting", !!activeTrip.waiting);
    }

    updateTripDisplay();

    clearInterval(tripTimer);
    tripTimer = setInterval(updateTripDisplay, 1000);
  }

  return {
    startTrip,
    stopTrip,
    toggleWaiting,
    updateTripDisplay,
    initializeTripControls,
    resumeActiveTrip
  };
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}
