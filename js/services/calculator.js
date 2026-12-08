
export function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toTimestamp(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  return new Date(value).getTime();
}

function validTimestamp(value) {
  return Number.isFinite(value);
}

// ФОРМАТИРОВАНИЕ

export function formatMoney(value) {
  return safeNumber(value).toLocaleString("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(safeNumber(seconds)));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) return `${hours} ч ${minutes} мин`;
  if (minutes > 0) return `${minutes} мин ${remainingSeconds} сек`;
  return `${remainingSeconds} сек`;
}

export function formatDate(value) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) return "Дата неизвестна";

  return date.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

export function formatTime(value) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) return "--:--";

  return date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

// ПРОДОЛЖИТЕЛЬНОСТЬ

export function calculateDuration(startTime, endTime = Date.now()) {
  const start = toTimestamp(startTime);
  const end = toTimestamp(endTime);

  if (!validTimestamp(start) || !validTimestamp(end)) return 0;

  return Math.max(0, Math.floor((end - start) / 1000));
}

// ОБЪЕДИНЕНИЕ ИНТЕРВАЛОВ ОЖИДАНИЯ

function getMergedWaitIntervals(waitIntervals = [], endTime = Date.now()) {
  const end = toTimestamp(endTime);

  if (!validTimestamp(end) || !Array.isArray(waitIntervals)) return [];

  const intervals = [];

  for (const interval of waitIntervals) {
    if (!interval?.start) continue;

    const start = toTimestamp(interval.start);
    const finish = interval.end ? toTimestamp(interval.end) : end;

    if (!validTimestamp(start) || !validTimestamp(finish)) continue;

    const clippedStart = start;
    const clippedEnd = Math.min(finish, end);

    if (clippedEnd > clippedStart) {
      intervals.push({ start: clippedStart, end: clippedEnd });
    }
  }

  intervals.sort((a, b) => a.start - b.start);

  const merged = [];

  for (const interval of intervals) {
    const last = merged[merged.length - 1];

    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }

  return merged;
}

export function calculateWaitSeconds(waitIntervals = [], endTime = Date.now()) {
  const merged = getMergedWaitIntervals(waitIntervals, endTime);

  const milliseconds = merged.reduce(
    (total, interval) => total + interval.end - interval.start,
    0
  );

  return Math.floor(milliseconds / 1000);
}

// НОЧНОЙ ТАРИФ

function timeToMinutes(value, fallback) {
  if (typeof value !== "string") return fallback;

  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > 23 || minutes > 59) return fallback;

  return hours * 60 + minutes;
}

export function isNightTime(date, nightStart, nightEnd) {
  const start = timeToMinutes(nightStart, 1320);
  const end = timeToMinutes(nightEnd, 360);

  if (start === end) return false;

  const current = date.getHours() * 60 + date.getMinutes();

  if (start < end) {
    return current >= start && current < end;
  }

  return current >= start || current < end;
}

// ВРЕМЯ ДВИЖЕНИЯ БЕЗ ОЖИДАНИЯ

function subtractWaitIntervals(start, end, waitIntervals) {
  const waits = getMergedWaitIntervals(waitIntervals, end)
    .map((wait) => ({
      start: Math.max(start, wait.start),
      end: Math.min(end, wait.end)
    }))
    .filter((wait) => wait.end > wait.start);

  const moving = [];
  let cursor = start;

  for (const wait of waits) {
    if (wait.start > cursor) {
      moving.push({ start: cursor, end: wait.start });
    }

    cursor = Math.max(cursor, wait.end);
  }

  if (cursor < end) {
    moving.push({ start: cursor, end });
  }

  return moving;
}

// РАСЧЁТ СТОИМОСТИ ДВИЖЕНИЯ

export function calculateMovingFare(
  startTime,
  endTime = Date.now(),
  waitIntervals = [],
  tariff = {}
) {
  const start = toTimestamp(startTime);
  const end = toTimestamp(endTime);

  if (!validTimestamp(start) || !validTimestamp(end) || end <= start) {
    return 0;
  }

  const perMinute = Math.max(0, safeNumber(tariff.perMinute));
  const otherSurcharge = Math.max(0, safeNumber(tariff.otherSurcharge));
  const nightSurcharge = Math.max(0, safeNumber(tariff.nightSurcharge));

  const holidaySurcharge = tariff.holidayEnabled
    ? Math.max(0, safeNumber(tariff.holidaySurcharge))
    : 0;

  const baseRate = perMinute + otherSurcharge;
  const nightStart = tariff.nightStart || "22:00";
  const nightEnd = tariff.nightEnd || "06:00";

  const movingIntervals = subtractWaitIntervals(
    start,
    end,
    Array.isArray(waitIntervals) ? waitIntervals : []
  );

  let totalFare = 0;

  for (const interval of movingIntervals) {
    let cursor = interval.start;

    while (cursor < interval.end) {
      const currentDate = new Date(cursor);

      const nextMinute = new Date(currentDate);
      nextMinute.setSeconds(0, 0);
      nextMinute.setMinutes(nextMinute.getMinutes() + 1);

      const nextBoundary = Math.min(
        interval.end,
        nextMinute.getTime()
      );

      const minutes = (nextBoundary - cursor) / 60000;

      let multiplier = 1;

      if (isNightTime(currentDate, nightStart, nightEnd)) {
        multiplier += nightSurcharge / 100;
      }

      multiplier += holidaySurcharge / 100;

      totalFare += baseRate * minutes * multiplier;
      cursor = nextBoundary;
    }
  }

  return Math.round((totalFare + Number.EPSILON) * 100) / 100;
}

// РАСЧЁТ ОЖИДАНИЯ

export function calculateWaitFare(
  waitIntervals = [],
  tariff = {},
  endTime = Date.now()
) {
  const seconds = calculateWaitSeconds(waitIntervals, endTime);
  const rate = Math.max(0, safeNumber(tariff.waitPerSecond, 1));

  return Math.round((seconds * rate + Number.EPSILON) * 100) / 100;
}

// ИТОГО

export function calculateTripTotal(movingEarnings = 0, waitEarnings = 0) {
  const moving = safeNumber(movingEarnings);
  const waiting = safeNumber(waitEarnings);

  return Math.round((moving + waiting + Number.EPSILON) * 100) / 100;
}
