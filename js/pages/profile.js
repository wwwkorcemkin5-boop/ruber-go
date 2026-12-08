
export function createProfileController({
  appData,
  byId,
  saveData,
  showToast,
  updateGreeting = () => {},
  renderVehicleList = () => {},
  loadVehiclePhoto = () => {},
  loadReport = () => {}
}) {
  const sections = [
    "personalSection",
    "vehicleSection",
    "tariffSection",
    "reportsSection"
  ];

  // Открыть нужный раздел профиля.
  function openProfileSection(sectionId) {
    sections.forEach((id) => {
      const section = byId(id);

      if (section) {
        section.hidden = id !== sectionId;
      }
    });

    const menu = byId("profileMenu");

    if (menu) {
      menu.hidden = sectionId !== "profileMenu";
    }

    if (sectionId === "reportsSection") {
      loadReport();
    }

    if (sectionId === "vehicleSection") {
      renderVehicleList();
      loadVehiclePhoto();
    }
  }

  // Загрузить личные данные.
  function loadPersonalData() {
    const personal = appData.personal || {};

    const fields = {
      firstName: personal.firstName || "",
      lastName: personal.lastName || "",
      middleName: personal.middleName || "",
      phone: personal.phone || "",
      email: personal.email || ""
    };

    Object.entries(fields).forEach(([id, value]) => {
      const element = byId(id);

      if (element) {
        element.value = value;
      }
    });

    updateGreeting();
  }

  // Сохранить личные данные.
  function savePersonalData() {
    appData.personal = appData.personal || {};

    [
      "firstName",
      "lastName",
      "middleName",
      "phone",
      "email"
    ].forEach((id) => {
      const element = byId(id);

      if (element) {
        appData.personal[id] = element.value.trim();
      }
    });

    if (!saveData()) {
      showToast("Не удалось сохранить личные данные");
      return;
    }

    loadPersonalData();
    showToast("Личные данные сохранены");
  }

  // Загрузить настройки тарифов.
  function loadTariffData() {
    const tariff = appData.tariff || {};

    const fields = {
      ratePerMinute: tariff.perMinute ?? 0,

      // В HTML поле называется waitRatePerSecond.
      waitRatePerSecond: tariff.waitPerSecond ?? 1,

      nightSurcharge: tariff.nightSurcharge ?? 0,
      nightStart: tariff.nightStart || "22:00",
      nightEnd: tariff.nightEnd || "06:00",
      holidaySurcharge: tariff.holidaySurcharge ?? 0,
      otherSurcharge: tariff.otherSurcharge ?? 0
    };

    Object.entries(fields).forEach(([id, value]) => {
      const element = byId(id);

      if (element) {
        element.value = value;
      }
    });

    const holidayToggle = byId("holidayEnabled");

    if (holidayToggle) {
      holidayToggle.checked = Boolean(tariff.holidayEnabled);
    }
  }

  // Получить числовое значение из поля.
  function numberValue(id, fallback = 0) {
    const element = byId(id);

    if (!element || element.value.trim() === "") {
      return fallback;
    }

    const value = Number(element.value.replace(",", "."));

    if (!Number.isFinite(value) || value < 0) {
      return null;
    }

    return value;
  }

  // Сохранить настройки тарифов.
  function saveTariffData() {
    const perMinute = numberValue("ratePerMinute");
    const waitPerSecond = numberValue("waitRatePerSecond", 1);
    const nightSurcharge = numberValue("nightSurcharge");
    const holidaySurcharge = numberValue("holidaySurcharge");
    const otherSurcharge = numberValue("otherSurcharge");

    const values = [
      perMinute,
      waitPerSecond,
      nightSurcharge,
      holidaySurcharge,
      otherSurcharge
    ];

    if (values.some(value => value === null)) {
      showToast("Проверьте значения тарифов");
      return;
    }

    const tariff = {
      ...(appData.tariff || {})
    };

    tariff.perMinute = perMinute;
    tariff.waitPerSecond = waitPerSecond;
    tariff.nightSurcharge = nightSurcharge;
    tariff.holidaySurcharge = holidaySurcharge;
    tariff.otherSurcharge = otherSurcharge;

    const nightStart = byId("nightStart");
    const nightEnd = byId("nightEnd");

    if (nightStart) {
      tariff.nightStart = nightStart.value || "22:00";
    }

    if (nightEnd) {
      tariff.nightEnd = nightEnd.value || "06:00";
    }

    const holidayToggle = byId("holidayEnabled");

    tariff.holidayEnabled = holidayToggle
      ? holidayToggle.checked
      : Boolean(tariff.holidayEnabled);

    appData.tariff = tariff;

    if (!saveData()) {
      showToast("Не удалось сохранить тарифы");
      return;
    }

    showToast("Тарифы сохранены");
  }

  // Подключить кнопки и обработчики профиля.
  function initializeProfileControls() {
    const savePersonalButton = byId("savePersonal");

    if (savePersonalButton) {
      savePersonalButton.addEventListener(
        "click",
        savePersonalData
      );
    }

    const saveTariffButton = byId("saveTariff");

    if (saveTariffButton) {
      saveTariffButton.addEventListener(
        "click",
        saveTariffData
      );
    }

    // Открытие подразделов профиля.
    document.querySelectorAll("[data-profile-section]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          openProfileSection(button.dataset.profileSection);
        });
      });

    // Возврат из подраздела в меню профиля.
    document.querySelectorAll(".profile-section .back-button")
      .forEach((button) => {
        button.addEventListener("click", () => {
          openProfileSection("profileMenu");
        });
      });

    // Первоначальное состояние профиля.
    loadPersonalData();
    loadTariffData();
    openProfileSection("profileMenu");
  }

  return {
    openProfileSection,
    loadPersonalData,
    savePersonalData,
    loadTariffData,
    saveTariffData,
    initializeProfileControls
  };
}
