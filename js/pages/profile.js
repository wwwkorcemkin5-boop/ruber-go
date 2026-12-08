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

  function openProfileSection(sectionId) {
    sections.forEach((id) => {
      const section = byId(id);
      if (section) {
        section.hidden = id !== sectionId;
      }
    });

    const menu = byId("profileMenu");
    if (menu) menu.hidden = sectionId !== "profileMenu";

    if (sectionId === "reportsSection") {
      loadReport();
    }

    if (sectionId === "vehicleSection") {
      renderVehicleList();
      loadVehiclePhoto();
    }
  }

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
      if (element) element.value = value;
    });

    updateGreeting();
  }

  function savePersonalData() {
    appData.personal = appData.personal || {};

    ["firstName", "lastName", "middleName", "phone", "email"]
      .forEach((id) => {
        const element = byId(id);
        if (element) {
          appData.personal[id] = element.value.trim();
        }
      });

    if (!saveData()) return;

    loadPersonalData();
    showToast("Личные данные сохранены");
  }

  function loadTariffData() {
    const tariff = appData.tariff || {};

    const fields = {
      ratePerMinute: tariff.perMinute ?? 0,
      waitPerSecond: tariff.waitPerSecond ?? 1,
      nightSurcharge: tariff.nightSurcharge ?? 0,
      nightStart: tariff.nightStart || "22:00",
      nightEnd: tariff.nightEnd || "06:00",
      holidaySurcharge: tariff.holidaySurcharge ?? 0,
      otherSurcharge: tariff.otherSurcharge ?? 0
    };

    Object.entries(fields).forEach(([id, value]) => {
      const element = byId(id);
      if (element) element.value = value;
    });

    const holidayToggle = byId("holidayEnabled");
    if (holidayToggle) {
      holidayToggle.checked = Boolean(tariff.holidayEnabled);
    }
  }

  function saveTariffData() {
    const numberValue = (id, fallback = 0) => {
      const element = byId(id);
      if (!element || element.value.trim() === "") return fallback;

      const value = Number(element.value.replace(",", "."));
      return Number.isFinite(value) && value >= 0 ? value : fallback;
    };

    const tariff = appData.tariff || {};

    tariff.perMinute = numberValue("ratePerMinute");
    tariff.waitPerSecond = numberValue("waitPerSecond", 1);
    tariff.nightSurcharge = numberValue("nightSurcharge");
    tariff.holidaySurcharge = numberValue("holidaySurcharge");
    tariff.otherSurcharge = numberValue("otherSurcharge");

    const nightStart = byId("nightStart");
    const nightEnd = byId("nightEnd");

    if (nightStart) tariff.nightStart = nightStart.value;
    if (nightEnd) tariff.nightEnd = nightEnd.value;

    const holidayToggle = byId("holidayEnabled");
    tariff.holidayEnabled = holidayToggle
      ? holidayToggle.checked
      : Boolean(tariff.holidayEnabled);

    appData.tariff = tariff;

    if (!saveData()) return;

    showToast("Тарифы сохранены");
  }

  function initializeProfileControls() {
    const savePersonalButton = byId("savePersonal");
    if (savePersonalButton) {
      savePersonalButton.addEventListener("click", savePersonalData);
    }

    const saveTariffButton = byId("saveTariff");
    if (saveTariffButton) {
      saveTariffButton.addEventListener("click", saveTariffData);
    }

    document.querySelectorAll("[data-profile-section]").forEach((button) => {
      button.addEventListener("click", () => {
        openProfileSection(button.dataset.profileSection);
      });
    });

    loadPersonalData();
    loadTariffData();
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
