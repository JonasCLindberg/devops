(function initializeDevOpsPrioriteringState(global) {
  function create() {
    return {
      groupMode: 'projekt',
      model: 'ranking',
      typFilter: '',
      superFilter: '',
      targetappsFilter: '',
    };
  }

  global.DevOpsPrioriteringState = Object.freeze({ create });
})(window);