
export function createHomeController({
  appData,
  byId,
  openPage,
  openProfileSection,
  updateMonthlyEarnings = () => {}
}) {
  function getSelectedVehicle() {
    return (appData.vehicles || []).find(
      (vehicle) => vehicle.id === appData.selectedVehicleId
    ) || appData.vehicles?.[0] || null;
  }

  function updateGreeting() {
    const personal = appData.personal || {};
    const firstName = personal.firstName || "Водитель";

    const greeting = byId("driverGreeting");
    if (greeting) {
      greeting.textContent = `Добро пожаловать, ${firstName}!`;
    }

    const displayName = byId("profileDisplayName");
    if (displayName) {
      displayName.textContent = [
        personal.firstName,
        personal.lastName
      ].filter(Boolean).join(" ") || "Ваш профиль";
    }
  }

  function updateHomeVehicle() {
    const vehicle = getSelectedVehicle();

    const carName = byId("homeCarName");
    if (carName) {
      carName.textContent = vehicle
        ? [vehicle.name, vehicle.year].filter(Boolean).join(" ")
        : "Автомобиль не выбран";
    }

    const photo = byId("homeCarPhoto");
    const placeholder = byId("homeCarPlaceholder");

    if (photo && placeholder) {
      if (vehicle?.photo) {
        photo.src = vehicle.photo;
        photo.hidden = false;
        placeholder.hidden = true;
      } else {
        photo.hidden = true;
        placeholder.hidden = false;
      }
    }
  }

  function initializeHomeControls() {
    const avatarButton = byId("avatarButton");

    if (avatarButton) {
      avatarButton.addEventListener("click", () => {
        openPage("profilePage");
        openProfileSection("personalSection");
      });
    }

    const addCarButton = byId("addCarFromHome");

    if (addCarButton) {
      addCarButton.addEventListener("click", () => {
        openPage("profilePage");
        openProfileSection("vehicleSection");
      });
    }

    updateGreeting();
    updateHomeVehicle();
    updateMonthlyEarnings();
  }

  return {
    getSelectedVehicle,
    updateGreeting,
    updateHomeVehicle,
    initializeHomeControls
  };
}
