
export function createNavigationController({
  byId,
  onPageChange = () => {},
  canNavigate = () => true
}) {
  const pages = {
    home: "homePage",
    history: "historyPage",
    chats: "chatPage",
    profile: "profilePage"
  };

  function openPage(pageName) {
    const pageId = pages[pageName];

    if (!pageId) {
      console.warn(`RUBER GO: неизвестная страница: ${pageName}`);
      return;
    }

    if (!canNavigate(pageName)) {
      return;
    }

    Object.values(pages).forEach((id) => {
      const page = byId(id);
      if (page) {
        page.hidden = id !== pageId;
      }
    });

    document.querySelectorAll("[data-page]").forEach((button) => {
      button.classList.toggle(
        "active",
        button.dataset.page === pageName
      );
    });

    onPageChange(pageName);
  }

  function initializeNavigation() {
    document.querySelectorAll("[data-page]").forEach((button) => {
      button.addEventListener("click", () => {
        openPage(button.dataset.page);
      });
    });

    openPage("home");
  }

  return {
    openPage,
    initializeNavigation
  };
}
