
// ==========================================
// RUBER GO — РАСЧЁТЫ ВРЕМЕНИ И ДЕНЕГ
// ==========================================

// Преобразование значения в число
export function safeNumber(value, fallback = 0) {
  const number = Number(value);

  return Number.isFinite(number) ? number : fallback;
}

// Преобразование даты в миллисекунды
function toTimestamp(value) {
  if (value instanceof Date) {
    return value.getTime();
  }

  if (typeof value === "number") {
    return value;
  }

  return new Date(value).getTime();
}

// Проверка корректности даты
function validTimestamp(value) {
  return Number.isFinite(value);
}

// ==========================================
// ФОРМАТИРОВАНИЕ
// ==========================================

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

  if (hours > 0) {
    return `${hours} ч ${minutes} мин`;
  }

  if (minutes > 0) {
    return `${minutes} мин ${remainingSeconds} сек`;
  }

  return `${remainingSeconds} сек`;
}

// ==========================================
// ПРОДОЛЖИТЕЛЬНОСТЬ
// ==========================================

export function calculateDuration(startTime, endTime = Date.now()) {
  const start = toTimestamp(startTime);
  const end = toTimestamp(endTime);

  if (!validTimestamp(start) || !validTimestamp(end)) {
    return 0;
  }

  return Math.max(0, Math.floor((end - start) / 1000));
}

// ==========================================
// ИНТЕРВАЛЫ ОЖИДАНИЯ
// ==========================================

// Получение общего времени ожидания.
// Незавершённый интервал автоматически заканчивается
// временем окончания поездки или текущим временем.

export function calculateWaitSeconds(
  waitIntervals = [],
  endTime = Date.now()
) {
  const end = toTimestamp(endTime);

  if (!validTimestamp(end) || !Array.isArray(waitIntervals)) {
    return 0;
  }

  let totalMilliseconds = 0;

  for (const interval of waitIntervals) {
    if (!interval || !interval.start) {
      continue;
    }

    const start = toTimestamp(interval.start);
    const finish = interval.end
      ? toTimestamp(interval.end)
      : end;

    if (!validTimestamp(start) || !validTimestamp(finish)) {
      continue;
    }

    totalMilliseconds += Math.max(0, finish - start);
  }

  return Math.floor(totalMilliseconds / 1000);
}

// ==========================================
// ПРОВЕРКА НОЧНОГО ТАРИФА
// ==========================================

function timeToMinutes(value, fallback) {
  if (typeof value !== "string") {
    return fallback;
  }

  const match = value.match(/^(\d{1,2}):(\d{2})$/);

  if (!match) {
    return fallback;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > 23 || minutes > 59) {
    return fallback;
  }

  return hours * 60 + minutes;
}

export function isNightTime(date, nightStart, nightEnd) {
  const start = timeToMinutes(nightStart, 22 * 60);
  const end = timeToMinutes(nightEnd, 6 * 60);

  // Если начало и окончание совпадают,
  // ночной тариф не применяется.
  if (start === end) {
    return false;
  }

  const current = date.getHours() * 60 + date.getMinutes();

  if (start < end) {
    return current >= start && current < end;
  }

  // Например, с 22:00 до 06:00
  return current >= start || current < end;
}

// ==========================================
// ИСКЛЮЧЕНИЕ ВРЕМЕНИ ОЖИДАНИЯ
// ==========================================

function subtractWaitIntervals(start, end, waitIntervals) {
  const waits = [];

  for (const interval of waitIntervals) {
    if (!interval || !interval.start) {
      continue;
    }

    const waitStart = toTimestamp(interval.start);
    const waitEnd = interval.end
      ? toTimestamp(interval.end)
      : end;

    if (!validTimestamp(waitStart) || !validTimestamp(waitEnd)) {
      continue;
    }

    const clippedStart = Math.max(start, waitStart);
    const clippedEnd = Math.min(end, waitEnd);

    if (clippedEnd > clippedStart) {
      waits.push({
        start: clippedStart,
        end: clippedEnd
      });
    }
  }

  // Сортируем и объединяем пересекающиеся интервалы
  waits.sort((a, b) => a.start - b.start);

  const merged = [];

  for (const wait of waits) {
    const last = merged[merged.length - 1];

    if (last && wait.start <= last.end) {
      last.end = Math.max(last.end, wait.end);
    } else {
      merged.push({ ...wait });
    }
  }

  // Возвращаем только время движения
  const movingIntervals = [];
  let cursor = start;

  for (const wait of merged) {
    if (wait.start > cursor) {
      movingIntervals.push({
        start: cursor,
        end: wait.start
      });
    }

    cursor = Math.max(cursor, wait.end);
  }

  if (cursor < end) {
    movingIntervals.push({
      start: cursor,
      end
    });
  }

  return movingIntervals;
}

// ==========================================
// РАСЧЁТ СТОИМОСТИ ДВИЖЕНИЯ
// ==========================================

export function calculateMovingFare(
  startTime,
  endTime = Date.now(),
  waitIntervals = [],
  tariff = {}
) {
  const start = toTimestamp(startTime);
  const end = toTimestamp(endTime);

  if (
    !validTimestamp(start) ||
    !validTimestamp(end) ||
    end <= start
  ) {
    return 0;
  }

  const perMinute = Math.max(
    0,
    safeNumber(tariff.perMinute)
  );

  const otherSurcharge = Math.max(
    0,
    safeNumber(tariff.otherSurcharge)
  );

  const nightSurcharge = Math.max(
    0,
    safeNumber(tariff.nightSurcharge)
  );

  const holidaySurcharge = tariff.holidayEnabled
    ? Math.max(0, safeNumber(tariff.holidaySurcharge))
    : 0;

  const nightStart = tariff.nightStart || "22:00";
  const nightEnd = tariff.nightEnd || "06:00";

  const baseRate = perMinute + otherSurcharge;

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

      // Следующая граница минуты
      const nextMinute = new Date(currentDate);
      nextMinute.setSeconds(0, 0);
      nextMinute.setMinutes(nextMinute.getMinutes() + 1);

      const nextBoundary = Math.min(
        interval.end,
        nextMinute.getTime()
      );

      const durationMinutes =
        (nextBoundary - cursor) / 60000;

      const isNight = isNightTime(
        currentDate,
        nightStart,
        nightEnd
      );

      // Надбавки складываются.
      // Например: ночь 20% + праздник 30% = 50%.
      let multiplier = 1;

      if (isNight) {
        multiplier += nightSurcharge / 100;
      }

      multiplier += holidaySurcharge / 100;

      totalFare +=
        baseRate * durationMinutes * multiplier;

      cursor = nextBoundary;
    }
  }

  return Math.round((totalFare + Number.EPSILON) * 100) / 100;
}

// ==========================================
// РАСЧЁТ СТОИМОСТИ ОЖИДАНИЯ
// ==========================================

export function calculateWaitFare(
  waitIntervals = [],
  tariff = {},
  endTime = Date.now()
) {
  const waitSeconds = calculateWaitSeconds(
    waitIntervals,
    endTime
  );

  const rate = Math.max(
    0,
    safeNumber(tariff.waitPerSecond, 1)
  );

  return Math.round(
    (waitSeconds * rate + Number.EPSILON) * 100
  ) / 100;
}

// ==========================================
// ИТОГОВАЯ СТОИМОСТЬ ПОЕЗДКИ
// ==========================================

export function calculateTripTotal(
  movingEarnings = 0,
  waitEarnings = 0
) {
  const moving = safeNumber(movingEarnings);
  const waiting = safeNumber(waitEarnings);

  return Math.round(
    (moving + waiting + Number.EPSILON) * 100
  ) / 100;
}
