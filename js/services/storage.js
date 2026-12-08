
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

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

// Загрузка данных приложения
export function loadData() {
  const defaults = cloneDefaults();

  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return defaults;
    }

    const parsed = JSON.parse(saved);

    if (!parsed || typeof parsed !== "object") {
      return defaults;
    }

    return {
      ...defaults,
      ...parsed,

      personal: {
        ...defaults.personal,
        ...(parsed.personal || {})
      },

      tariff: {
        ...defaults.tariff,
        ...(parsed.tariff || {})
      },

      vehicles: Array.isArray(parsed.vehicles)
        ? parsed.vehicles
        : [],

      trips: Array.isArray(parsed.trips)
        ? parsed.trips
        : [],

      selectedVehicleId: parsed.selectedVehicleId ?? null,
      activeTrip: parsed.activeTrip ?? null,
      nextOrderNumber: Number(parsed.nextOrderNumber) || 1
    };

  } catch (error) {
    console.error("Ошибка загрузки RUBER GO:", error);
    return defaults;
  }
}

// Сохранение данных приложения
export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Ошибка сохранения RUBER GO:", error);
    return false;
  }
}

// Работа с фотографиями через IndexedDB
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

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Сохранить фотографию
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
  });
}

// Получить фотографию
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

// Удалить фотографию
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
  });
}
