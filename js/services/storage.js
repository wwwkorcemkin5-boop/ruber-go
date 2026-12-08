
const STORAGE_KEY = "ruberGoData";

const DEFAULT_DATA = {
  personal: {
    firstName: "",
    lastName: "",
    middleName: "",
    phone: "",
    email: ""
  },

  tariff: {
    perMinute: 0,
    waitPerSecond: 1,
    nightSurcharge: 0,
    nightStart: "22:00",
    nightEnd: "06:00",
    holidaySurcharge: 0,
    holidayEnabled: false,
    otherSurcharge: 0
  },

  vehicles: [],
  selectedVehicleId: null,
  trips: [],
  activeTrip: null,
  nextOrderNumber: 1
};

let currentData = null;

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function createDefaultVehicle() {
  return {
    id: makeId(),
    name: "",
    year: "",
    number: "",
    color: "",
    photoKey: null
  };
}

export function loadData() {
  const defaults = cloneDefaults();
  let parsed = {};

  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const result = JSON.parse(saved);

      if (result && typeof result === "object" && !Array.isArray(result)) {
        parsed = result;
      }
    }
  } catch (error) {
    console.error("Ошибка загрузки RUBER GO:", error);
  }

  // Перенос личных данных из старого формата.
  const oldPersonal = {};

  [
    "firstName",
    "lastName",
    "middleName",
    "phone",
    "email"
  ].forEach(key => {
    if (parsed[key] !== undefined && parsed[key] !== null) {
      oldPersonal[key] = parsed[key];
    }
  });

  const savedPersonal =
    parsed.personal &&
    typeof parsed.personal === "object" &&
    !Array.isArray(parsed.personal)
      ? parsed.personal
      : {};

  const personal = {};

Object.keys(defaults.personal).forEach(key => {
  const savedValue = savedPersonal[key];
  const oldValue = oldPersonal[key];

  personal[key] =
    savedValue !== undefined && savedValue !== null && savedValue !== ""
      ? savedValue
      : oldValue !== undefined && oldValue !== null
        ? oldValue
        : savedValue ?? defaults.personal[key];
});

  // Сохранение старых тарифов и добавление новых настроек.
  const savedTariff =
    parsed.tariff &&
    typeof parsed.tariff === "object" &&
    !Array.isArray(parsed.tariff)
      ? parsed.tariff
      : {};

  const tariff = {
    ...defaults.tariff,
    ...savedTariff
  };

  // Сохранение существующих автомобилей.
  let vehicles = Array.isArray(parsed.vehicles)
    ? [...parsed.vehicles]
    : [];

  // Поддержка старого формата автомобиля.
  if (
    vehicles.length === 0 &&
    (parsed.car || parsed.carName || parsed.carNumber)
  ) {
    vehicles.push({
      id: makeId(),
      name: parsed.car || parsed.carName || "",
      year: parsed.carYear || "",
      number: parsed.carNumber || "",
      color: parsed.carColor || "",
      photoKey: null
    });
  }

  if (vehicles.length === 0) {
    vehicles.push(createDefaultVehicle());
  }

  // Сохраняем всю историю поездок.
  const trips = Array.isArray(parsed.trips)
    ? parsed.trips
    : [];

  // Проверяем выбранный автомобиль.
  const selectedExists = vehicles.some(
    vehicle =>
      vehicle &&
      vehicle.id === parsed.selectedVehicleId
  );

  const selectedVehicleId = selectedExists
    ? parsed.selectedVehicleId
    : vehicles[0].id;

  // Определяем следующий номер заказа.
  const largestOrderNumber = trips.reduce((largest, trip) => {
    const number = Number(trip?.orderNumber) || 0;
    return Math.max(largest, number);
  }, 0);

  const savedNextNumber = Number(parsed.nextOrderNumber);

  const nextOrderNumber =
    Number.isFinite(savedNextNumber) && savedNextNumber > 0
      ? Math.max(savedNextNumber, largestOrderNumber + 1)
      : Math.max(trips.length, largestOrderNumber) + 1;

  currentData = {
    ...defaults,
    ...parsed,
    personal,
    tariff,
    vehicles,
    selectedVehicleId,
    trips,
    activeTrip: parsed.activeTrip ?? null,
    nextOrderNumber
  };

  return currentData;
}

export function saveData(data = currentData) {
  if (!data || typeof data !== "object") {
    console.error("Нет данных для сохранения RUBER GO");
    return false;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    currentData = data;
    return true;
  } catch (error) {
    console.error("Ошибка сохранения RUBER GO:", error);
    return false;
  }
}
