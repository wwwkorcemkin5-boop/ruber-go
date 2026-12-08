
// ==========================================
// RUBER GO — ОТЧЁТЫ И СТАТИСТИКА
// ==========================================

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

// Получение даты поездки
export function getTripDate(trip) {
  const value = trip?.date || trip?.startTime;

  if (!value) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

// Получение заработка поездки
export function getTripEarnings(trip) {
  if (trip?.earnings !== undefined && trip?.earnings !== null) {
    return safeNumber(trip.earnings);
  }

  const moving = safeNumber(trip?.movingEarnings);
  const waiting = safeNumber(
    trip?.waitEarnings,
    safeNumber(trip?.waitDuration) 
  );

  return moving + waiting;
}

// Получение продолжительности поездки
export function getTripDuration(trip) {
  if (trip?.duration !== undefined && trip?.duration !== null) {
    return Math.max(0, safeNumber(trip.duration));
  }

  if (trip?.startTime && trip?.endTime) {
    const start = new Date(trip.startTime).getTime();
    const end = new Date(trip.endTime).getTime();

    if (Number.isFinite(start) && Number.isFinite(end)) {
      return Math.max(0, Math.floor((end - start) / 1000));
    }
  }

  return 0;
}

// Начало дня
function startOfDay(date) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

// Начало недели: понедельник
function startOfWeek(date) {
  const result = startOfDay(date);
  const day = result.getDay();
  const difference = day === 0 ? 6 : day - 1;

  result.setDate(result.getDate() - difference);

  return result;
}

// Начало месяца
function startOfMonth(date) {
  const result = startOfDay(date);
  result.setDate(1);

  return result;
}

// ==========================================
// ФИЛЬТРАЦИЯ ПО ПЕРИОДУ
// ==========================================

export function filterTripsByPeriod(
  trips = [],
  period = "month",
  now = new Date()
) {
  if (!Array.isArray(trips)) {
    return [];
  }

  if (period === "all") {
    return [...trips];
  }

  let start;

  switch (period) {
    case "day":
      start = startOfDay(now);
      break;

    case "week":
      start = startOfWeek(now);
      break;

    case "month":
      start = startOfMonth(now);
      break;

    default:
      return [...trips];
  }

  return trips.filter((trip) => {
    const date = getTripDate(trip);

    return date && date >= start && date <= now;
  });
}

// ==========================================
// СТАТИСТИКА
// ==========================================

export function calculateReportStats(trips = []) {
  const safeTrips = Array.isArray(trips) ? trips : [];

  let totalDuration = 0;
  let totalEarnings = 0;
  let totalWaitDuration = 0;

  for (const trip of safeTrips) {
    totalDuration += getTripDuration(trip);
    totalEarnings += getTripEarnings(trip);
    totalWaitDuration += Math.max(
      0,
      safeNumber(trip?.waitDuration)
    );
  }

  return {
    tripCount: safeTrips.length,
    totalDuration,
    totalWaitDuration,
    totalMovingDuration: Math.max(
      0,
      totalDuration - totalWaitDuration
    ),
    totalEarnings: Math.round(
      (totalEarnings + Number.EPSILON) * 100
    ) / 100
  };
}

// ==========================================
// ФОРМАТИРОВАНИЕ ДАННЫХ
// ==========================================

export function formatReportMoney(value) {
  return `${safeNumber(value).toLocaleString("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })} ₽`;
}

export function formatReportDuration(seconds) {
  const total = Math.max(0, Math.floor(safeNumber(seconds)));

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

export function formatReportDate(value) {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Дата неизвестна";
  }

  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

// ==========================================
// ПОДГОТОВКА ДАННЫХ ОТЧЁТА
// ==========================================

export function createReportData(
  trips = [],
  period = "month",
  now = new Date()
) {
  const filteredTrips = filterTripsByPeriod(
    trips,
    period,
    now
  );

  const stats = calculateReportStats(filteredTrips);

  return {
    period,
    createdAt: new Date(now),
    trips: filteredTrips,
    stats
  };
}

// ==========================================
// HTML ДЛЯ ПЕЧАТИ И СОХРАНЕНИЯ PDF
// ==========================================

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[character];
  });
}

function getPeriodTitle(period) {
  const titles = {
    day: "За сегодня",
    week: "За эту неделю",
    month: "За этот месяц",
    all: "За всё время"
  };

  return titles[period] || "Отчёт";
}

export function createReportHtml(reportData) {
  const { period, createdAt, trips, stats } = reportData;

  const tripRows = trips.map((trip, index) => {
    const date = getTripDate(trip);
    const orderNumber = trip.orderNumber ?? index + 1;

    return `
      <tr>
        <td>${escapeHtml(orderNumber)}</td>
        <td>${escapeHtml(
          date ? formatReportDate(date) : "—"
        )}</td>
        <td>${escapeHtml(
          formatReportDuration(getTripDuration(trip))
        )}</td>
        <td>${escapeHtml(
          formatReportMoney(getTripEarnings(trip))
        )}</td>
      </tr>
    `;
  }).join("");

  return `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Отчёт RUBER GO</title>

  <style>
    body {
      font-family: Arial, sans-serif;
      color: #171717;
      padding: 28px;
      max-width: 900px;
      margin: auto;
    }

    h1 {
      margin-bottom: 5px;
    }

    .muted {
      color: #777;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin: 28px 0;
    }

    .stat {
      border: 1px solid #ddd;
      border-radius: 12px;
      padding: 15px;
    }

    .stat strong {
      display: block;
      font-size: 21px;
      margin-top: 8px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }

    th, td {
      border-bottom: 1px solid #ddd;
      padding: 12px 8px;
      text-align: left;
    }

    th {
      background: #f3f3f3;
    }

    @media print {
      body {
        padding: 0;
      }

      .no-print {
        display: none;
      }

      tr {
        page-break-inside: avoid;
      }
    }

    @media (max-width: 600px) {
      body {
        padding: 12px;
      }

      .stats {
        grid-template-columns: 1fr;
      }
    }
  </style>
</head>

<body>
  <h1>RUBER GO</h1>
  <p class="muted">Отчёт о поездках — ${escapeHtml(
    getPeriodTitle(period)
  )}</p>
  <p class="muted">Сформирован: ${escapeHtml(
    formatReportDate(createdAt)
  )}</p>

  <div class="stats">
    <div class="stat">
      Количество поездок
      <strong>${stats.tripCount}</strong>
    </div>

    <div class="stat">
      Общее время
      <strong>${escapeHtml(
        formatReportDuration(stats.totalDuration)
      )}</strong>
    </div>

    <div class="stat">
      Общий заработок
      <strong>${escapeHtml(
        formatReportMoney(stats.totalEarnings)
      )}</strong>
    </div>
  </div>

  <h2>Подробности поездок</h2>

  <table>
    <thead>
      <tr>
        <th>Заказ</th>
        <th>Дата</th>
        <th>Продолжительность</th>
        <th>Заработок</th>
      </tr>
    </thead>

    <tbody>
      ${tripRows || `
        <tr>
          <td colspan="4">За выбранный период поездок нет</td>
        </tr>
      `}
    </tbody>
  </table>

  <p class="no-print muted">
    Для сохранения в PDF выберите «Печать» → «Сохранить как PDF».
  </p>

  <script>
    window.addEventListener("load", () => {
      setTimeout(() => window.print(), 300);
    });
  <\/script>
</body>
</html>
  `;
}
