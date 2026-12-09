(function initializeDevOpsEstimationState(global) {
  function create() {
    return {
      groupMode: 'projekt',
      targetappsFilter: '',
      typFilter: '',
      superFilter: '',
      sizingGuideOpen: '',
    };
  }

  global.DevOpsEstimationState = Object.freeze({ create });
})(window);