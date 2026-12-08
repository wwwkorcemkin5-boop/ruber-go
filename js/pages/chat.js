
export function createChatsController({ byId }) {
  function initializeChats() {
    const chatPage = byId("chatPage");

    if (!chatPage) {
      console.warn("RUBER GO: страница чатов не найдена");
      return;
    }

    // Подготовка страницы чатов.
    // Сами сообщения и переписка будут добавлены отдельно.
  }

  return {
    initializeChats
  };
}
