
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
  function renderHistory() {
    const container = byId("historyList");

    if (!container) return;

    container.innerHTML = "";

    if (!Array.isArray(appData.trips) || appData.trips.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">◷</div>
          <h2>Пока нет поездок</h2>
          <p>Здесь появится история ваших поездок</p>
        </div>
      `;
      return;
    }

    appData.trips.forEach((trip, index) => {
      const start = trip.startTime || trip.date;
      const end = trip.endTime || null;
      const orderNumber = trip.orderNumber || (appData.trips.length - index);

      const item = document.createElement("article");
      item.className = "history-item";

      item.innerHTML = `
        <div class="history-item-header">
          <span class="history-item-date">
            Заказ №${escapeHTML(orderNumber)}
            · ${escapeHTML(formatDate(start))}
          </span>

          <strong class="history-item-price">
            ${formatMoney(calculateTripTotal(trip))} ₽
          </strong>
        </div>

        <div class="history-item-info">
          <span>◷ ${escapeHTML(formatDuration(trip.duration))}</span>
          <span>↗ ${escapeHTML(formatTime(start))}</span>
          <span>↘ ${escapeHTML(end ? formatTime(end) : "—")}</span>
        </div>

        <div class="history-item-footer">
          <span>${escapeHTML(trip.vehicleName || "Поездка")}</span>
          <span>
            Подробнее
            <span class="history-item-arrow">›</span>
          </span>
        </div>
      `;

      item.addEventListener("click", () => {
        showTripDetails(trip.id);
      });

      container.appendChild(item);
    });
  }

  function showTripDetails(tripId) {
    const trip = appData.trips.find(item => item.id === tripId);

    if (!trip) {
      showToast("Поездка не найдена");
      return;
    }

    const start = trip.startTime || trip.date;
    const end = trip.endTime;

    const movingPrice = Number.isFinite(Number(trip.movingEarnings))
      ? Number(trip.movingEarnings)
      : Number(trip.earnings) || 0;

    const waitingPrice = Number.isFinite(Number(trip.waitEarnings))
      ? Number(trip.waitEarnings)
      : 0;

    const total = calculateTripTotal(trip);

    const orderNumber = trip.orderNumber
      ? "Заказ №" + trip.orderNumber
      : "Поездка";

    const values = {
      detailTripDate: orderNumber + " · " + formatDate(start),
      detailTripTotal: formatMoney(total) + " ₽",
      detailTripStart: formatTime(start),
      detailTripEnd: end ? formatTime(end) : "—",
      detailTripDuration: formatDuration(trip.duration),
      detailTripWaitDuration: formatDuration(trip.waitDuration || 0),
      detailMovingPrice: formatMoney(movingPrice) + " ₽",
      detailWaitPrice: formatMoney(waitingPrice) + " ₽",
      detailTripTotalRow: formatMoney(total) + " ₽"
    };

    Object.entries(values).forEach(([id, value]) => {
      const element = byId(id);

      if (element) {
        element.textContent = value;
      }
    });

    const overlay = byId("tripDetailOverlay");

    if (overlay) {
      overlay.classList.add("visible");
    }
  }

  function closeTripDetails() {
    const overlay = byId("tripDetailOverlay");

    if (overlay) {
      overlay.classList.remove("visible");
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

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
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
