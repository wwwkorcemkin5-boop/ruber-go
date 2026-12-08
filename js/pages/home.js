
import { getPhoto } from "../services/photos.js";

export function createHomeController({
  appData,
  byId,
  openPage,
  openProfileSection,
  updateMonthlyEarnings = () => {}
}) {
  let currentPhotoUrl = null;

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

  async function updateHomeVehicle() {
    const vehicle = getSelectedVehicle();

    const carName = byId("homeCarName");
    if (carName) {
      carName.textContent = vehicle
        ? [vehicle.name, vehicle.year].filter(Boolean).join(" ")
        : "Автомобиль не выбран";
    }

    const headerName = byId("headerCarName");
    if (headerName) {
      headerName.textContent = vehicle?.name || "Автомобиль";
    }

    const headerNumber = byId("headerCarNumber");
    if (headerNumber) {
      headerNumber.textContent = vehicle?.number || "";
    }

    const photo = byId("homeCarPhoto");
    const placeholder = byId("homeCarPlaceholder");

    if (!photo || !placeholder) return;

    if (currentPhotoUrl) {
      URL.revokeObjectURL(currentPhotoUrl);
      currentPhotoUrl = null;
    }

    photo.hidden = true;
    placeholder.hidden = false;

    if (!vehicle?.photoKey) return;

    try {
      const blob = await getPhoto(vehicle.photoKey);

      // Проверяем, что за время загрузки автомобиль не сменился.
      if (getSelectedVehicle()?.id !== vehicle.id) return;

      if (!blob) return;

      currentPhotoUrl = URL.createObjectURL(blob);
      photo.src = currentPhotoUrl;
      photo.hidden = false;
      placeholder.hidden = true;
    } catch (error) {
      console.error("Не удалось загрузить фото автомобиля:", error);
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
