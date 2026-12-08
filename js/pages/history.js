
import {
  formatMoney,
  formatDate,
  formatTime,
  formatDuration,
  calculateTripTotal
} from "../services/calculations.js";

export function createHistoryController({
  appData,
  byId,
  showToast
}) {
  let searchOrder = "";
  let sortDirection = "newest";

  function getTrips() {
    return Array.isArray(appData.trips) ? appData.trips : [];
  }

  function getTripTotal(trip) {
    const hasMoving = trip.movingEarnings !== undefined &&
      trip.movingEarnings !== null;
    const hasWaiting = trip.waitEarnings !== undefined &&
      trip.waitEarnings !== null;

    if (hasMoving || hasWaiting) {
      return calculateTripTotal(
        Number(trip.movingEarnings) || 0,
        Number(trip.waitEarnings) || 0
      );
    }

    return Number(trip.earnings) || 0;
  }

  function getOrderNumber(trip, index) {
    return Number(trip.orderNumber) || (getTrips().length - index);
  }

  function getVisibleTrips() {
    const trips = getTrips().map((trip, index) => ({
      trip,
      originalIndex: index,
      orderNumber: getOrderNumber(trip, index)
    }));

    const query = searchOrder.trim().replace(/^№/, "");

    const filtered = query
      ? trips.filter(item =>
          String(item.orderNumber).includes(query)
        )
      : trips;

    filtered.sort((a, b) => {
      if (sortDirection === "oldest") {
        return a.originalIndex - b.originalIndex;
      }

      return b.originalIndex - a.originalIndex;
    });

    return filtered;
  }

  function renderHistory() {
    const container = byId("historyList");
    if (!container) return;

    container.innerHTML = "";

    const trips = getVisibleTrips();

    if (trips.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";

      const title = document.createElement("h2");
      title.textContent = searchOrder
        ? "Заказ не найден"
        : "Пока нет поездок";

      const description = document.createElement("p");
      description.textContent = searchOrder
        ? "Проверьте номер заказа"
        : "Здесь появится история ваших поездок";

      empty.append(title, description);
      container.appendChild(empty);
      return;
    }

    trips.forEach(({ trip, orderNumber }) => {
      const start = trip.startTime || trip.date;
      const end = trip.endTime || null;

      const item = document.createElement("article");
      item.className = "history-item";

      const header = document.createElement("div");
      header.className = "history-item-header";

      const date = document.createElement("span");
      date.className = "history-item-date";
      date.textContent = `Заказ №${orderNumber} · ${formatDate(start)}`;

      const price = document.createElement("strong");
      price.className = "history-item-price";
      price.textContent = `${formatMoney(getTripTotal(trip))} ₽`;

      header.append(date, price);

      const info = document.createElement("div");
      info.className = "history-item-info";

      const duration = document.createElement("span");
      duration.textContent = `◷ ${formatDuration(trip.duration || 0)}`;

      const startTime = document.createElement("span");
      startTime.textContent = `↗ ${formatTime(start)}`;

      const endTime = document.createElement("span");
      endTime.textContent = `↘ ${end ? formatTime(end) : "—"}`;

      info.append(duration, startTime, endTime);

      const footer = document.createElement("div");
      footer.className = "history-item-footer";

      const vehicle = document.createElement("span");
      vehicle.textContent = trip.vehicleName || "Поездка";

      const details = document.createElement("span");
      details.textContent = "Подробнее ›";

      footer.append(vehicle, details);
      item.append(header, info, footer);

      item.addEventListener("click", () => {
        showTripDetails(trip.id);
      });

      container.appendChild(item);
    });
  }

  function searchHistory(value) {
    searchOrder = String(value || "");
    renderHistory();
  }

  function setSortDirection(direction) {
    sortDirection = direction === "oldest" ? "oldest" : "newest";
    renderHistory();
  }

  function showTripDetails(tripId) {
    const trip = getTrips().find(item => item.id === tripId);

    if (!trip) {
      showToast("Поездка не найдена");
      return;
    }

    const start = trip.startTime || trip.date;
    const end = trip.endTime;

    const movingPrice = Number(trip.movingEarnings) || 0;
    const waitingPrice = Number(trip.waitEarnings) || 0;
    const total = getTripTotal(trip);

    const index = getTrips().indexOf(trip);
    const orderNumber = Number(trip.orderNumber) || (getTrips().length - index);

    const values = {
      detailTripDate: `Заказ №${orderNumber} · ${formatDate(start)}`,
      detailTripTotal: `${formatMoney(total)} ₽`,
      detailTripStart: formatTime(start),
      detailTripEnd: end ? formatTime(end) : "—",
      detailTripDuration: formatDuration(trip.duration || 0),
      detailTripWaitDuration: formatDuration(trip.waitDuration || 0),
      detailMovingPrice: `${formatMoney(movingPrice)} ₽`,
      detailWaitPrice: `${formatMoney(waitingPrice)} ₽`,
      detailTripTotalRow: `${formatMoney(total)} ₽`
    };

    Object.entries(values).forEach(([id, value]) => {
      const element = byId(id);
      if (element) element.textContent = value;
    });

    const overlay = byId("tripDetailOverlay");

    if (overlay) {
      overlay.hidden = false;
      overlay.classList.add("visible");
    }
  }

  function closeTripDetails() {
    const overlay = byId("tripDetailOverlay");

    if (overlay) {
      overlay.classList.remove("visible");
      overlay.hidden = true;
    }
  }

  function initializeHistoryControls() {
    const closeButton = byId("closeTripDetail");
    const overlay = byId("tripDetailOverlay");

    closeButton?.addEventListener("click", closeTripDetails);

    overlay?.addEventListener("click", event => {
      if (event.target === overlay) {
        closeTripDetails();
      }
    });
  }

  return {
    renderHistory,
    showTripDetails,
    closeTripDetails,
    initializeHistoryControls,
    searchHistory,
    setSortDirection
  };
}
