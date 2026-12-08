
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
  function getTripTotal(trip) {
    if (
      Number.isFinite(Number(trip.movingEarnings)) ||
      Number.isFinite(Number(trip.waitEarnings))
    ) {
      return calculateTripTotal(
        trip.movingEarnings || 0,
        trip.waitEarnings || 0
      );
    }

    return Number(trip.earnings) || 0;
  }

  function renderHistory() {
    const container = byId("historyList");
    if (!container) return;

    container.innerHTML = "";

    const trips = Array.isArray(appData.trips)
      ? appData.trips
      : [];

    if (trips.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">◷</div>
          <h2>Пока нет поездок</h2>
          <p>Здесь появится история ваших поездок</p>
        </div>
      `;
      return;
    }

    trips.forEach((trip, index) => {
      const start = trip.startTime || trip.date;
      const end = trip.endTime || null;
      const orderNumber = trip.orderNumber || (trips.length - index);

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

  function showTripDetails(tripId) {
    const trip = (appData.trips || []).find(
      item => item.id === tripId
    );

    if (!trip) {
      showToast("Поездка не найдена");
      return;
    }

    const start = trip.startTime || trip.date;
    const end = trip.endTime;

    const movingPrice = Number(trip.movingEarnings) || 0;
    const waitingPrice = Number(trip.waitEarnings) || 0;
    const total = getTripTotal(trip);

    const orderNumber = trip.orderNumber
      ? `Заказ №${trip.orderNumber}`
      : "Поездка";

    const values = {
      detailTripDate: `${orderNumber} · ${formatDate(start)}`,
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
      overlay.classList.add("visible");
      overlay.hidden = false;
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

    if (closeButton) {
      closeButton.addEventListener("click", closeTripDetails);
    }

    if (overlay) {
      overlay.addEventListener("click", event => {
        if (event.target === overlay) {
          closeTripDetails();
        }
      });
    }
  }

  return {
    renderHistory,
    showTripDetails,
    closeTripDetails,
    initializeHistoryControls
  };
}
