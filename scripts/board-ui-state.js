(function initializeDevOpsBoardUiState(global) {
  function create() {
    return {
      panMode: false,
      sprintPanelOpen: false,
      activeTicketId: null,
    };
  }

  global.DevOpsBoardUiState = Object.freeze({ create });
})(window);