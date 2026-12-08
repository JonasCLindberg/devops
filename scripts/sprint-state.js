(function initializeDevOpsSprintState(global) {
  function create() {
    return {
      teamFilter: '',
      iterationsCatalog: [],
      dragItemId: null,
      linkDragTicketId: null,
      goalDropBeforeId: null,
      inlineCreatePath: null,
      inlineCreateBusy: false,
      inlineEditItemId: null,
      inlineEditBusy: false,
      focusPath: null,
      focusPhase: null,
      focusRestorePath: null,
      focusRestorePhase: null,
      focusListOnlyCurrent: false,
      focusGroupByGoal: false,
      focusListGroupMode: 'projekt',
      showGoalTicketGroups: false,
      linkedTicketIds: new Set(),
      linkRelationLoadedIds: new Set(),
      ticketGoalLinkMap: new Map(),
      editModalPath: null,
      editModalBusy: false,
      createModalProject: null,
      createModalBusy: false,
      createModalKeyHandler: null,
      createModalOverlayHandler: null,
      goalTypeByProject: new Map(),
      teamAreaPathsByProjectTeam: new Map(),
      renderQueued: false,
    };
  }

  global.DevOpsSprintState = Object.freeze({ create });
})(window);