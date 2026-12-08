(function initializeDevOpsInfoState(global) {
  function create() {
    return {
      groupMode: 'projekt',
      selectedParentId: null,
      parentInfoMap: new Map(),
      parentInfoTypeMap: new Map(),
      frameResetForParentId: null,
      isApplyingTemplate: false,
    };
  }

  global.DevOpsInfoState = Object.freeze({ create });
})(window);