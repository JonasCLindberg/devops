(function initializeDevOpsKanbanState(global) {
  // All state of the Kanban tab in one object (previously ~23 separate globals named kanbanXxx).
  // The column order and the collapsed left panel are remembered in localStorage.
  const STORAGE_KEYS = Object.freeze({
    stateOrder: 'devops_kanban_state_order_v1',
    leftCollapsed: 'devops_kanban_left_collapsed_v1',
  });

  function readStateOrder(storage) {
    try {
      const parsed = JSON.parse(storage.getItem(STORAGE_KEYS.stateOrder) || '[]');
      return Array.isArray(parsed) ? parsed.map(v => String(v || '').trim()).filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function readLeftCollapsed(storage) {
    try {
      return storage.getItem(STORAGE_KEYS.leftCollapsed) === '1';
    } catch (_) {
      return false;
    }
  }

  function create(storage) {
    return {
      // Sprint picker
      selectedSprintPaths: new Set(),
      sprintSelectionInitialized: false,
      hideCompletedSprints: true,
      // Filters and columns
      assigneeFilter: '',
      typeFilter: { epic: true, feature: true, storyBug: true },
      showEmptyColumns: false,
      showDaysInState: false,
      updatedFromDate: '',
      updatedToDate: '',
      focusedState: '',
      stateOrder: readStateOrder(storage),
      leftCollapsed: readLeftCollapsed(storage),
      // Drag and drop
      dragItemId: null,
      dropBeforeItemId: null,
      dropTargetState: '',
      // Card selection (click, shift-range, marquee)
      selectedCardIds: new Set(),
      selectionBaseIds: new Set(),
      selecting: null,
      selectionAnchorId: null,
      // Fixed horizontal scrollbar
      fixedScrollbarSyncing: false,
      fixedScrollbarResizeObserver: null,
      // "Days in state" (loaded lazily from revisions)
      daysInStateCache: new Map(),
      daysInStatePending: new Set(),
      // Project colours on cards
      projectColors: global.DevOpsKanbanCardData.createProjectColors(),
    };
  }

  global.DevOpsKanbanState = Object.freeze({ STORAGE_KEYS, create });
})(window);
