
function makeVehicleId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return "car-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

export function createVehiclesController({
  appData,
  byId,
  saveData,
  showToast,
  updateHomeVehicle = () => {},
  openProfileSection = () => {}
}) {
  let editingVehicleId = null;

  function getSelectedVehicle() {
    return appData.vehicles.find(
      vehicle => vehicle.id === appData.selectedVehicleId
    ) || appData.vehicles[0] || null;
  }

  function loadVehicleForm(vehicle = getSelectedVehicle()) {
    editingVehicleId = vehicle?.id || null;

    const fields = {
      carName: vehicle?.name || "",
      carYear: vehicle?.year || "",
      carNumber: vehicle?.number || "",
      carColor: vehicle?.color || ""
    };

    Object.entries(fields).forEach(([id, value]) => {
      const field = byId(id);
      if (field) field.value = value;
    });
  }

  function selectVehicle(vehicleId) {
    const vehicle = appData.vehicles.find(
      item => item.id === vehicleId
    );

    if (!vehicle) return;

    const previousSelectedId = appData.selectedVehicleId;
    appData.selectedVehicleId = vehicle.id;

    if (!saveData()) {
      appData.selectedVehicleId = previousSelectedId;
      showToast("Не удалось сохранить выбор автомобиля");
      return;
    }

    loadVehicleForm(vehicle);
    renderVehicleList();
    renderVehicleDropdown();
    updateHomeVehicle();
  }

  function renderVehicleList() {
    const container = byId("profileVehicleList");
    if (!container) return;

    container.innerHTML = "";

    appData.vehicles.forEach(vehicle => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "profile-menu-item glass";

      if (vehicle.id === appData.selectedVehicleId) {
        button.classList.add("active");
      }

      const title = document.createElement("strong");
      title.textContent = vehicle.name || "Новый автомобиль";

      const details = document.createElement("small");
      details.textContent = [
        vehicle.number,
        vehicle.year
      ].filter(Boolean).join(" · ") || "Данные не заполнены";

      const text = document.createElement("span");
      text.className = "profile-menu-text";
      text.append(title, details);

      const marker = document.createElement("span");
      marker.className = "menu-chevron";
      marker.textContent =
        vehicle.id === appData.selectedVehicleId ? "✓" : "›";

      button.append(text, marker);

      button.addEventListener("click", () => {
        selectVehicle(vehicle.id);
      });

      container.appendChild(button);
    });
  }

  function renderVehicleDropdown() {
    const container = byId("vehicleDropdownList");
    if (!container) return;

    container.innerHTML = "";

    appData.vehicles.forEach(vehicle => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "vehicle-dropdown-item";

      const name = document.createElement("strong");
      name.textContent = vehicle.name || "Новый автомобиль";

      const number = document.createElement("small");
      number.textContent = vehicle.number || "Номер не указан";

      button.append(name, number);

      if (vehicle.id === appData.selectedVehicleId) {
        button.classList.add("active");
      }

      button.addEventListener("click", () => {
        selectVehicle(vehicle.id);

        const dropdown = byId("vehicleDropdown");
        if (dropdown) dropdown.hidden = true;

        byId("vehicleSwitcherButton")?.setAttribute(
          "aria-expanded",
          "false"
        );
      });

      container.appendChild(button);
    });
  }

  function addVehicle() {
    const previousSelectedId = appData.selectedVehicleId;

    const vehicle = {
      id: makeVehicleId(),
      name: "",
      year: "",
      number: "",
      color: "",
      photoKey: null
    };

    appData.vehicles.push(vehicle);
    appData.selectedVehicleId = vehicle.id;

    if (!saveData()) {
      appData.vehicles = appData.vehicles.filter(
        item => item.id !== vehicle.id
      );
      appData.selectedVehicleId = previousSelectedId;

      showToast("Не удалось добавить автомобиль");
      return;
    }

    loadVehicleForm(vehicle);
    renderVehicleList();
    renderVehicleDropdown();
    updateHomeVehicle();
    openProfileSection("vehicleSection");

    showToast("Добавьте данные нового автомобиля");
  }

  function saveVehicle() {
    const name = byId("carName")?.value.trim() || "";
    const year = byId("carYear")?.value.trim() || "";
    const number = byId("carNumber")?.value.trim() || "";
    const color = byId("carColor")?.value.trim() || "";

    if (!name) {
      showToast("Укажите название автомобиля");
      return;
    }

    let vehicle = appData.vehicles.find(
      item => item.id === editingVehicleId
    );

    let isNew = false;

    if (!vehicle) {
      vehicle = {
        id: makeVehicleId(),
        name: "",
        year: "",
        number: "",
        color: "",
        photoKey: null
      };

      appData.vehicles.push(vehicle);
      isNew = true;
    }

    const previous = {
      name: vehicle.name,
      year: vehicle.year,
      number: vehicle.number,
      color: vehicle.color
    };

    const previousSelectedId = appData.selectedVehicleId;

    vehicle.name = name;
    vehicle.year = year;
    vehicle.number = number;
    vehicle.color = color;

    appData.selectedVehicleId = vehicle.id;

    if (!saveData()) {
      if (isNew) {
        appData.vehicles = appData.vehicles.filter(
          item => item.id !== vehicle.id
        );
      } else {
        Object.assign(vehicle, previous);
      }

      appData.selectedVehicleId = previousSelectedId;
      showToast("Не удалось сохранить автомобиль");
      return;
    }

    editingVehicleId = vehicle.id;

    renderVehicleList();
    renderVehicleDropdown();
    updateHomeVehicle();

    showToast("Автомобиль сохранён");
  }

  function deleteVehicle(vehicleId) {
    if (appData.vehicles.length <= 1) {
      showToast("Нужно оставить хотя бы один автомобиль");
      return;
    }

    const vehicle = appData.vehicles.find(
      item => item.id === vehicleId
    );

    if (!vehicle) return;

    if (!window.confirm("Удалить этот автомобиль?")) return;

    const previousVehicles = [...appData.vehicles];
    const previousSelectedId = appData.selectedVehicleId;

    appData.vehicles = appData.vehicles.filter(
      item => item.id !== vehicleId
    );

    if (appData.selectedVehicleId === vehicleId) {
      appData.selectedVehicleId = appData.vehicles[0].id;
    }

    if (!saveData()) {
      appData.vehicles = previousVehicles;
      appData.selectedVehicleId = previousSelectedId;

      showToast("Не удалось удалить автомобиль");
      return;
    }

    loadVehicleForm();
    renderVehicleList();
    renderVehicleDropdown();
    updateHomeVehicle();

    showToast("Автомобиль удалён");
  }

  function initializeVehicleControls() {
    byId("saveVehicle")?.addEventListener("click", saveVehicle);
    byId("addVehicleButton")?.addEventListener("click", addVehicle);
    byId("addCarFromHome")?.addEventListener("click", addVehicle);

    byId("vehicleSwitcherButton")?.addEventListener("click", () => {
      const dropdown = byId("vehicleDropdown");
      if (!dropdown) return;

      dropdown.hidden = !dropdown.hidden;

      byId("vehicleSwitcherButton")?.setAttribute(
        "aria-expanded",
        String(!dropdown.hidden)
      );
    });

    loadVehicleForm();
    renderVehicleList();
    renderVehicleDropdown();
  }

  return {
    getSelectedVehicle,
    loadVehicleForm,
    selectVehicle,
    renderVehicleList,
    renderVehicleDropdown,
    initializeVehicleControls,
    addVehicle,
    saveVehicle,
    deleteVehicle
  };
}
