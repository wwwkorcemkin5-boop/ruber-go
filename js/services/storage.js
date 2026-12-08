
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

// Загрузка и безопасное объединение старых и новых данных.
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
  const oldPersonal = {
    firstName: parsed.firstName,
    lastName: parsed.lastName,
    middleName: parsed.middleName,
    phone: parsed.phone,
    email: parsed.email
  };

  const personal = {
    ...defaults.personal,
    ...oldPersonal,
    ...(parsed.personal || {})
  };

  // Сохранение старых тарифов с добавлением новых настроек.
  const tariff = {
    ...defaults.tariff,
    ...(parsed.tariff || {})
  };

  // Поддержка старого формата автомобиля.
  let vehicles = Array.isArray(parsed.vehicles)
    ? [...parsed.vehicles]
    : [];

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

  const trips = Array.isArray(parsed.trips)
    ? parsed.trips
    : [];

  // Проверяем выбранный автомобиль.
  const selectedExists = vehicles.some(
    vehicle => vehicle.id === parsed.selectedVehicleId
  );

  const selectedVehicleId = selectedExists
    ? parsed.selectedVehicleId
    : vehicles[0].id;

  // Определяем следующий номер заказа без повторений.
  const largestOrderNumber = trips.reduce((largest, trip) => {
    const number = Number(trip.orderNumber) || 0;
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

// Сохранение данных.
// Можно вызывать как saveData(data), так и saveData().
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

// ФОТОГРАФИИ — прежняя база IndexedDB.
// Название базы и хранилища не меняем, чтобы сохранить доступ
// к фотографиям, которые уже есть на телефоне.

const PHOTO_DB_NAME = "ruberGoPhotos";
const PHOTO_STORE_NAME = "photos";
const PHOTO_DB_VERSION = 1;

function openPhotoDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB не поддерживается"));
      return;
    }

    const request = indexedDB.open(
      PHOTO_DB_NAME,
      PHOTO_DB_VERSION
    );

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(PHOTO_STORE_NAME)) {
        database.createObjectStore(PHOTO_STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      database.onversionchange = () => {
        database.close();
      };

      resolve(database);
    };

    request.onerror = () => {
      reject(request.error || new Error("Не удалось открыть хранилище фото"));
    };
  });
}

// Сохранить фотографию.
export async function savePhoto(id, photo) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE_NAME).put(photo, id);

    transaction.oncomplete = () => {
      database.close();
      resolve(true);
    };

    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

// Получить фотографию.
export async function getPhoto(id) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readonly"
    );

    const request = transaction
      .objectStore(PHOTO_STORE_NAME)
      .get(id);

    request.onsuccess = () => {
      database.close();
      resolve(request.result || null);
    };

    request.onerror = () => {
      database.close();
      reject(request.error);
    };
  });
}

// Удалить фотографию.
export async function deletePhoto(id) {
  const database = await openPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      PHOTO_STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(PHOTO_STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      database.close();
      resolve(true);
    };

    transaction.onerror = () => {
      database.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}
