(function initializeDevOpsTimelineState(global) {
  function create(roadmapValues, monthColumnWidth) {
    return {
      roadmapFilter: new Set([...(roadmapValues || []), '__MISSING__']),
      groupMode: 'projekt',
      targetappsFilter: '',
      monthColumnWidth,
    };
  }

  global.DevOpsTimelineState = Object.freeze({ create });
})(window);