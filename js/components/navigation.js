
export function createNavigationController({
  byId,
  onPageChange = () => {},
  canNavigate = () => true
}) {
  const pageIds = [
    "homePage",
    "historyPage",
    "chatPage",
    "profilePage"
  ];

  function openPage(pageId) {
    if (!pageIds.includes(pageId)) return false;

    if (!canNavigate(pageId)) return false;

    pageIds.forEach(id => {
      const page = byId(id);

      if (page) {
        page.classList.toggle("active", id === pageId);
      }
    });

    document.querySelectorAll("[data-page]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.page === pageId
      );
    });

    onPageChange(pageId);

    return true;
  }

  function initializeNavigation() {
    document.querySelectorAll("[data-page]").forEach(button => {
      button.addEventListener("click", () => {
        openPage(button.dataset.page);
      });
    });

    openPage("homePage");
  }

  return {
    openPage,
    initializeNavigation
  };
}
