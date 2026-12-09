(function initializeDevOpsBacklogState(global) {
  function create() {
    return {
      onlyOrphans: false,
      columnFilters: {},
      groupMode: 'projekt',
      viewMode: 'alla',
      selectedEpicIds: new Set(),
      bulkField: 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14',
      bulkValue: '',
      bulkSaving: false,
      bulkMessage: '',
    };
  }

  global.DevOpsBacklogState = Object.freeze({ create });
})(window);