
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
    sections.forEach(id => {
      const section = byId(id);
      if (section) section.hidden = id !== sectionId;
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
    const previous = { ...(appData.personal || {}) };
    const updated = { ...previous };

    [
      "firstName",
      "lastName",
      "middleName",
      "phone",
      "email"
    ].forEach(id => {
      const element = byId(id);
      if (element) updated[id] = element.value.trim();
    });

    appData.personal = updated;

    if (!saveData()) {
      appData.personal = previous;
      loadPersonalData();
      showToast("Не удалось сохранить личные данные");
      return;
    }

    loadPersonalData();
    showToast("Личные данные сохранены");
  }

  function loadTariffData() {
    const tariff = appData.tariff || {};

    const fields = {
      ratePerMinute: tariff.perMinute ?? 0,
      waitRatePerSecond: tariff.waitPerSecond ?? 1,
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

  function saveTariffData() {
    const values = {
      perMinute: numberValue("ratePerMinute"),
      waitPerSecond: numberValue("waitRatePerSecond", 1),
      nightSurcharge: numberValue("nightSurcharge"),
      holidaySurcharge: numberValue("holidaySurcharge"),
      otherSurcharge: numberValue("otherSurcharge")
    };

    if (Object.values(values).some(value => value === null)) {
      showToast("Проверьте значения тарифов");
      return;
    }

    const previous = { ...(appData.tariff || {}) };

    const tariff = {
      ...previous,
      ...values,
      nightStart: byId("nightStart")?.value || "22:00",
      nightEnd: byId("nightEnd")?.value || "06:00",
      holidayEnabled: byId("holidayEnabled")
        ? byId("holidayEnabled").checked
        : Boolean(previous.holidayEnabled)
    };

    appData.tariff = tariff;

    if (!saveData()) {
      appData.tariff = previous;
      loadTariffData();
      showToast("Не удалось сохранить тарифы");
      return;
    }

    showToast("Тарифы сохранены");
  }

  function initializeProfileControls() {
    byId("savePersonal")?.addEventListener(
      "click",
      savePersonalData
    );

    byId("saveTariff")?.addEventListener(
      "click",
      saveTariffData
    );

    document.querySelectorAll("[data-profile-section]")
      .forEach(button => {
        button.addEventListener("click", () => {
          openProfileSection(button.dataset.profileSection);
        });
      });

    document.querySelectorAll(".profile-section .back-button")
      .forEach(button => {
        button.addEventListener("click", () => {
          openProfileSection("profileMenu");
        });
      });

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
