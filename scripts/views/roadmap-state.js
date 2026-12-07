(function initializeRoadmapState(global) {
  function create() {
    return {
      swimBy: 'app',
      showAll: false,
      simpleMode: true,
      swimBySuperEpic: false,
    };
  }

  global.DevOpsRoadmapState = Object.freeze({ create });
})(window);