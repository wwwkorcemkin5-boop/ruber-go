export function createVehiclesController({
  appData,
  byId,
  saveData,
  showToast,
  updateHomeVehicle = () => {}
}) {
  function getVehicles() {
    if (!Array.isArray(appData.vehicles)) {
      appData.vehicles = [];
    }

    return appData.vehicles;
  }

  function getSelectedVehicle() {
    const vehicles = getVehicles();

    return vehicles.find(
      (vehicle) => vehicle.id === appData.selectedVehicleId
    ) || vehicles[0] || null;
  }

  function selectVehicle(vehicleId) {
    const vehicle = getVehicles().find(
      (item) => item.id === vehicleId
    );

    if (!vehicle) return;

    appData.selectedVehicleId = vehicle.id;

    if (!saveData()) return;

    renderVehicleList();
    updateHomeVehicle();
    showToast("Автомобиль выбран");
  }

  function renderVehicleList() {
    const container = byId("profileVehicleList");
    if (!container) return;

    container.innerHTML = "";

    getVehicles().forEach((vehicle) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "vehicle-list-item";

      if (vehicle.id === appData.selectedVehicleId) {
        item.classList.add("active");
      }

      const name = document.createElement("span");
      name.textContent = [
        vehicle.name || "Автомобиль",
        vehicle.year || ""
      ].filter(Boolean).join(" ");

      const number = document.createElement("span");
      number.textContent = vehicle.number || "";

      item.append(name, number);

      item.addEventListener("click", () => {
        selectVehicle(vehicle.id);
      });

      container.appendChild(item);
    });
  }

  function initializeVehicles() {
    renderVehicleList();
    updateHomeVehicle();
  }

  return {
    getVehicles,
    getSelectedVehicle,
    selectVehicle,
    renderVehicleList,
    initializeVehicles
  };
}
