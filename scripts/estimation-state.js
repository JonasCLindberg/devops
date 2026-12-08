(function initializeDevOpsEstimationState(global) {
  function create() {
    return {
      groupMode: 'projekt',
      targetappsFilter: '',
      sizingGuideOpen: '',
    };
  }

  global.DevOpsEstimationState = Object.freeze({ create });
})(window);