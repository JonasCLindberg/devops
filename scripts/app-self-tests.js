// In-app self-tests (domain logic + UI smoke tests).
// Not loaded by the app: scripts/test_harness.html injects this file into the app frame,
// where it shares the app's global scope (classic script, not a module).

function runPhase6DomainTests() {
  const failures = [];
  const pass = [];

  const assertEqual = (name, actual, expected) => {
    if (actual !== expected) failures.push(`${name}: expected ${expected}, got ${actual}`);
    else pass.push(name);
  };

  const assert = (name, cond) => {
    if (!cond) failures.push(`${name}: assertion failed`);
    else pass.push(name);
  };

  // Rank midpoint / edge behavior
  assertEqual('rank midpoint', sprintComputeNewRank(1000, 2000), 1500);
  assertEqual('rank append', sprintComputeNewRank(1000, null), 2000);
  assertEqual('rank prepend', sprintComputeNewRank(null, 2000), 1000);
  assertEqual('rank first item', sprintComputeNewRank(null, null), 1000);
  assertEqual('rank non-monotonic guard', sprintComputeNewRank(2000, 1000), 2000.1);

  // Sort behavior: numeric rank first, null rank last
  const sorted = [
    { id: 3, fields: { 'Microsoft.VSTS.Common.StackRank': 2000 } },
    { id: 2, fields: {} },
    { id: 1, fields: { 'Microsoft.VSTS.Common.StackRank': 1000 } },
  ].sort(sprintSortByRank);
  assert('sort rank ascending', sorted[0].id === 1 && sorted[1].id === 3 && sorted[2].id === 2);

  const nullOnlySorted = [
    { id: 30, fields: {} },
    { id: 10, fields: {} },
    { id: 20, fields: {} },
  ].sort(sprintSortByRank);
  assert('sort null-rank fallback by id', nullOnlySorted.map(i => i.id).join(',') === '10,20,30');

  // Insertion scenarios against a ranked list
  const baseItems = [
    { id: 10, fields: { 'Microsoft.VSTS.Common.StackRank': 1000 } },
    { id: 20, fields: { 'Microsoft.VSTS.Common.StackRank': 2000 } },
    { id: 30, fields: { 'Microsoft.VSTS.Common.StackRank': 3000 } },
  ];

  const prependRank = sprintComputeNewRank(null, sprintRankValue(baseItems[0]));
  const prependSorted = [...baseItems, { id: 5, fields: { 'Microsoft.VSTS.Common.StackRank': prependRank } }].sort(sprintSortByRank);
  assert('insert prepend sorts first', prependSorted.map(i => i.id).join(',') === '5,10,20,30');

  const middleRank = sprintComputeNewRank(sprintRankValue(baseItems[0]), sprintRankValue(baseItems[1]));
  const middleSorted = [...baseItems, { id: 15, fields: { 'Microsoft.VSTS.Common.StackRank': middleRank } }].sort(sprintSortByRank);
  assert('insert middle sorts between neighbors', middleSorted.map(i => i.id).join(',') === '10,15,20,30');

  const appendRank = sprintComputeNewRank(sprintRankValue(baseItems[2]), null);
  const appendSorted = [...baseItems, { id: 40, fields: { 'Microsoft.VSTS.Common.StackRank': appendRank } }].sort(sprintSortByRank);
  assert('insert append sorts last', appendSorted.map(i => i.id).join(',') === '10,20,30,40');

  // Path identity: case-insensitive compare for project + leaf name
  const idA = sprintPathIdentity('Roadmap\\Sprint 24');
  const idB = sprintPathIdentity('roadmap\\sprint 24');
  assertEqual('path identity case-insensitive', idA, idB);

  const idC = sprintPathIdentity('Roadmap\\Sprint 24');
  const idD = sprintPathIdentity('Core\\Sprint 24');
  assert('path identity distinguishes project', idC !== idD);

  assert('custom iteration leaf is accepted', sprintIsIterationLikePath('Roadmap\\PI-2026\\Alpha Team Window'));
  assert('project root is not treated as iteration', !sprintIsIterationLikePath('Roadmap'));

  // Edge case: minimal gap (ranks differ by 1)
  const minGapMidpoint = sprintComputeNewRank(1000, 1001);
  assert('rank minimal gap produces midpoint', minGapMidpoint > 1000 && minGapMidpoint < 1001);

  // Edge case: repeated fractional insertions maintain monotonic ordering
  let fractionalItems = [
    { id: 10, fields: { 'Microsoft.VSTS.Common.StackRank': 1000 } },
    { id: 30, fields: { 'Microsoft.VSTS.Common.StackRank': 2000 } },
  ];
  // Insert 20 between 10 and 30
  const rank20 = sprintComputeNewRank(1000, 2000);
  fractionalItems.push({ id: 20, fields: { 'Microsoft.VSTS.Common.StackRank': rank20 } });
  fractionalItems.sort(sprintSortByRank);
  const fractionalOrder1 = fractionalItems.map(i => i.id).join(',');
  
  // Insert 15 between 10 and 20 (now at index 1)
  const rank15 = sprintComputeNewRank(sprintRankValue(fractionalItems[0]), sprintRankValue(fractionalItems[1]));
  fractionalItems.push({ id: 15, fields: { 'Microsoft.VSTS.Common.StackRank': rank15 } });
  fractionalItems.sort(sprintSortByRank);
  const fractionalOrder2 = fractionalItems.map(i => i.id).join(',');
  
  assert('fractional insertion maintains order after 2 inserts', fractionalOrder1 === '10,20,30' && fractionalOrder2 === '10,15,20,30');

  // Rebalance trigger rules
  assert('rebalance true on tiny neighbor gap', sprintRankNeedsRebalance(1000, 1000.0000004, 1000.0000002) === true);
  assert('rebalance true on non-finite rank', sprintRankNeedsRebalance(1000, 2000, Number.POSITIVE_INFINITY) === true);
  assert('rebalance false on healthy gap', sprintRankNeedsRebalance(1000, 2000, 1500) === false);

  const report = {
    ok: failures.length === 0,
    passed: pass.length,
    failed: failures.length,
    failures,
  };

  if (!report.ok) console.error('Phase 6 domain tests failed:', report);
  else console.log('Phase 6 domain tests passed:', report);
  return report;
}

async function runStep7UiSmokeTests() {
  const failures = [];
  const pass = [];

  const assert = (name, cond) => {
    if (!cond) failures.push(`${name}: assertion failed`);
    else pass.push(name);
  };

  const assertEqual = (name, actual, expected) => {
    if (actual !== expected) failures.push(`${name}: expected ${expected}, got ${actual}`);
    else pass.push(name);
  };

  // Save/restore mutable global state used by smoke tests.
  const saved = {
    allItems,
    activeTab,
    backlogViewMode: backlogState.viewMode,
    expandedEpicIds: [...expandedEpicIds],
    expandedFeatureIds: [...expandedFeatureIds],
    focusPath: sprintState.focusPath,
    dragItemId: sprintState.dragItemId,
    linkDragTicketId: sprintState.linkDragTicketId,
    linkedTicketIds: sprintState.linkedTicketIds,
    linkRelationLoadedIds: sprintState.linkRelationLoadedIds,
    ticketGoalLinkMap: sprintState.ticketGoalLinkMap,
    saveField,
    witPatch,
    sprintFetchWorkItemWithRelations,
    renderSprintGoals,
    showToast,
    renderTimeline,
    renderActivityTab,
    renderPrioritering,
    renderEstimering,
    renderTable,
  };

  try {
    assert('portfolio back button hidden on startup', getComputedStyle(document.getElementById('portfolioBackBtn')).display === 'none');
    assert('default grouping hidden on startup', getComputedStyle(document.getElementById('defaultGroupingBar')).display === 'none');
    assert('status flow uses warning and blocked colors', statusFlowColorForState('Pending') === 'var(--chart-warn)' && statusFlowColorForState('Blocked') === 'var(--type-bug)' && statusFlowLabelColorForState('Blocked') === 'var(--chart-bad-label-ink)' && statusFlowLabelColorForState('Active') === 'var(--chart-label-ink)');
    assertEqual('backlog view buttons', [...document.querySelectorAll('.backlog-view-mode-btn')].map(button => button.dataset.view).join(','), 'alla,estimering,prioritering,timeline');
    const storagePrototype = Object.getPrototypeOf(localStorage);
    const originalGetItem = storagePrototype.getItem;
    const originalSetItem = storagePrototype.setItem;
    const originalColumnSettings = colSettings;
    let storedPrioritering = null;
    let storedEstimering = null;
    const priorityTest = document.createElement('div');
    priorityTest.innerHTML = PRIORITERING_COLUMNS.map(column => `<span data-prio-col="${column.key}"></span>`).join('') + '<span data-col="tshirt"></span>';
    document.body.appendChild(priorityTest);
    try {
      storagePrototype.getItem = key => key === LS_COL_PRIORITERING ? storedPrioritering : key === LS_COL_ESTIMERING ? storedEstimering : null;
      storagePrototype.setItem = (key, value) => {
        if (key === LS_COL_PRIORITERING) storedPrioritering = value;
        if (key === LS_COL_ESTIMERING) storedEstimering = value;
      };
      colSettings = loadColSettings();
      assert('priority columns default to T-shirt and Typ', PRIORITERING_COLUMNS.every(column => colSettings.prioritering[column.key] === ['tshirt', 'customtyp'].includes(column.key)));
      assert('estimation columns default hidden', ALL_COLUMNS.every(column => !colSettings.estimering[column.key]));
      for (const column of PRIORITERING_COLUMNS) {
        toggleColSetting('prioritering', column.key, false);
        assert(`${column.key} priority header and row setting hides column`, getComputedStyle(priorityTest.querySelector(`[data-prio-col="${column.key}"]`)).display === 'none');
      }
      assert('priority setting leaves all view column visible', getComputedStyle(priorityTest.querySelector('[data-col="tshirt"]')).display !== 'none');
      colSettings = loadColSettings();
      assert('priority column settings persist', PRIORITERING_COLUMNS.every(column => !colSettings.prioritering[column.key]));
      toggleColSetting('prioritering', 'tshirt', true);
      assert('priority column can be shown again', getComputedStyle(priorityTest.querySelector('[data-prio-col="tshirt"]')).display !== 'none');
      toggleColSetting('estimering', 'desc', true);
      colSettings = loadColSettings();
      assert('estimation column setting persists independently', colSettings.estimering.desc && colSettings.prioritering.tshirt && !colSettings.prioritering.desc);
    } finally {
      storagePrototype.getItem = originalGetItem;
      storagePrototype.setItem = originalSetItem;
      colSettings = originalColumnSettings;
      priorityTest.remove();
      applyColCSS();
    }
    const savedColumnSettings = colSettings;
    const savedBodyClass = document.body.className;
    const testTable = document.createElement('div');
    testTable.className = 'prio-all-view';
    testTable.innerHTML = ALL_COLUMNS.map(column => `<span class="prio-all-field" data-col="${column.key}"></span>`).join('');
    document.body.appendChild(testTable);
    try {
      colSettings = {
        normal: Object.fromEntries(ALL_COLUMNS.map(column => [column.key, true])),
        focus: Object.fromEntries(ALL_COLUMNS.map(column => [column.key, column.key === 'effort'])),
      };
      document.body.classList.remove('focus-mode', 'roadmap-selected');
      document.body.classList.add('ao-mode', 'edit-mode');
      applyColCSS();
      const visibleColumns = () => [...testTable.querySelectorAll('[data-col]')].filter(cell => getComputedStyle(cell).display !== 'none').map(cell => cell.dataset.col);
      assert('all view shows configured normal columns', visibleColumns().length === ALL_COLUMNS.length);
      document.body.classList.add('focus-mode');
      applyColCSS();
      assertEqual('all view respects focus columns', visibleColumns().join(','), 'effort');
    } finally {
      testTable.remove();
      colSettings = savedColumnSettings;
      document.body.className = savedBodyClass;
      applyColCSS();
    }
    const toolbarMount = document.getElementById('backlogViewToolbarMount');
    const savedToolbarChildren = [...toolbarMount.childNodes];
    const testWrap = document.createElement('div');
    activeTab = 'backlog';
    for (const mode of ['estimering', 'prioritering', 'timeline']) {
      backlogState.viewMode = mode;
      testWrap.innerHTML = `<div class="${mode === 'timeline' ? 'tl-toolbar' : 'prio-toolbar'}"><select class="grouping-select"></select></div>`;
      mountBacklogViewToolbar(testWrap, mode);
      assert(`${mode} grouping mounts beside view buttons`, !!toolbarMount.querySelector('.grouping-select') && !testWrap.querySelector('.grouping-select'));
      const currentToolbar = toolbarMount.firstChild;
      mountBacklogViewToolbar(testWrap, 'kolumn');
      assert(`${mode} ignores inactive toolbar`, toolbarMount.firstChild === currentToolbar);
    }
    toolbarMount.replaceChildren(...savedToolbarChildren);

    // 1) Sprint done toggle smoke
    allItems = [{ id: 5001, fields: { 'System.WorkItemType': 'Sprint Goal', 'System.State': 'New' } }];
    let saveFieldCall = null;
    saveField = async (itemId, field, value) => { saveFieldCall = { itemId, field, value }; };

    const fakeEvt = { preventDefault() {}, stopPropagation() {} };
    await sprintToggleGoalDone(fakeEvt, 5001);
    assert('toggle done calls saveField', !!saveFieldCall);
    assertEqual('toggle done item id', saveFieldCall?.itemId, 5001);
    assertEqual('toggle done field', saveFieldCall?.field, 'System.State');
    assertEqual('toggle done value', saveFieldCall?.value, 'Closed');

    // 2) Sprint reorder smoke (same iteration move-before)
    allItems = [
      { id: 6001, fields: { 'System.WorkItemType': 'Sprint Goal', 'System.TeamProject': 'Roadmap', 'System.IterationPath': 'Roadmap\\Sprint 24', 'Microsoft.VSTS.Common.StackRank': 1000 } },
      { id: 6002, fields: { 'System.WorkItemType': 'Sprint Goal', 'System.TeamProject': 'Roadmap', 'System.IterationPath': 'Roadmap\\Sprint 24', 'Microsoft.VSTS.Common.StackRank': 2000 } },
    ];
    const patchOps = [];
    witPatch = async (itemId, ops) => {
      patchOps.push({ itemId, ops });
      return { ok: true, status: 200, text: async () => '' };
    };
    renderSprintGoals = () => {};
    showToast = () => {};

    await sprintSaveMoveAndRank(6002, 'Roadmap\\Sprint 24', 6001);
    assertEqual('reorder same-iteration uses one patch', patchOps.length, 1);
    assertEqual('reorder patch item', patchOps[0]?.itemId, 6002);
    assert('reorder patch includes rank field', String(patchOps[0]?.ops?.[0]?.path || '').includes('StackRank'));
    assertEqual('reorder updates local rank', allItems.find(i => i.id === 6002)?.fields?.['Microsoft.VSTS.Common.StackRank'], 0);

    // 3) Sprint link smoke (already linked shortcut)
    allItems = [
      { id: 7001, fields: { 'System.WorkItemType': 'Feature', 'System.TeamProject': 'Roadmap' }, relations: [] },
      { id: 7002, fields: { 'System.WorkItemType': 'Sprint Goal', 'System.TeamProject': 'Roadmap' }, relations: [] },
    ];
    sprintState.linkedTicketIds = new Set();
    sprintState.linkRelationLoadedIds = new Set();
    sprintState.ticketGoalLinkMap = new Map();
    let linkPatchCalls = 0;
    witPatch = async () => {
      linkPatchCalls += 1;
      return { ok: true, status: 200, text: async () => '' };
    };
    sprintFetchWorkItemWithRelations = async () => ({
      relations: [{ rel: 'System.LinkTypes.Related', url: `https://dev.azure.com/${ORG}/_apis/wit/workItems/7002` }],
    });
    activeTab = 'sprint';
    sprintState.focusPath = 'Roadmap\\Sprint 24';

    await sprintLinkTicketToGoal(7001, 7002);
    assertEqual('existing link avoids patch', linkPatchCalls, 0);
    assert('existing link marks linked ticket', sprintState.linkedTicketIds.has(7001));
    assert('existing link map contains goal', sprintState.ticketGoalLinkMap.get(7001)?.has(7002) === true);

    // 3b) Sprint link smoke (relink replaces previous sprint-goal relation)
    allItems = [
      { id: 7101, fields: { 'System.WorkItemType': 'Feature', 'System.TeamProject': 'Roadmap' }, relations: [] },
      { id: 7102, fields: { 'System.WorkItemType': 'Sprint Goal', 'System.TeamProject': 'Roadmap' }, relations: [] },
      { id: 7103, fields: { 'System.WorkItemType': 'Sprint Goal', 'System.TeamProject': 'Roadmap' }, relations: [] },
    ];
    sprintState.linkedTicketIds = new Set();
    sprintState.linkRelationLoadedIds = new Set();
    sprintState.ticketGoalLinkMap = new Map();
    let relinkPatchBody = null;
    let toastMessage = '';
    let relinkSaved = false;
    witPatch = async (itemId, ops) => {
      relinkPatchBody = { itemId, ops };
      relinkSaved = true;
      return { ok: true, status: 200, text: async () => '' };
    };
    showToast = msg => { toastMessage = msg; };
    sprintFetchWorkItemWithRelations = async () => ({
      relations: [{ rel: 'System.LinkTypes.Related', url: `https://dev.azure.com/${ORG}/_apis/wit/workItems/${relinkSaved ? 7103 : 7102}` }],
    });

    await sprintLinkTicketToGoal(7101, 7103);
    assertEqual('relink patch item id', relinkPatchBody?.itemId, 7101);
    assert('relink removes old sprint-goal relation', relinkPatchBody?.ops?.some(op => op.op === 'remove' && op.path === '/relations/0'));
    assert('relink adds new sprint-goal relation', relinkPatchBody?.ops?.some(op => op.op === 'add' && String(op.value?.url || '').endsWith('/workItems/7103')));
    assert('relink map contains only new goal', sprintState.ticketGoalLinkMap.get(7101)?.size === 1 && sprintState.ticketGoalLinkMap.get(7101)?.has(7103) === true);
    assertEqual('relink toast', toastMessage, 'Ticket flyttad till nytt sprintmål');

    // 4) Primary list render routing smoke
    const calls = [];
    renderTimeline = () => calls.push('timeline');
    renderActivityTab = () => calls.push('aktivitet');
    renderPrioritering = () => calls.push('prioritering');
    renderEstimering = () => calls.push('estimering');
    renderTable = () => calls.push('table');

    activeTab = 'timeline'; renderActiveView();
    activeTab = 'aktivitet'; renderActiveView();
    activeTab = 'prioritering'; renderActiveView();
    activeTab = 'estimering'; renderActiveView();
    activeTab = 'backlog'; backlogState.viewMode = 'alla'; renderActiveView();

    assertEqual('render route timeline', calls[0], 'timeline');
    assertEqual('render route aktivitet', calls[1], 'aktivitet');
    assertEqual('render route prioritering', calls[2], 'prioritering');
    assertEqual('render route estimering', calls[3], 'estimering');
    assertEqual('render route backlog all', calls[4], 'prioritering');

    allItems = [{ id: 7201, fields: { 'System.WorkItemType': 'Epic' } }];
    for (const mode of ['alla', 'estimering', 'prioritering', 'timeline']) {
      backlogState.viewMode = mode;
      const expected = mode === 'alla' ? 'prioritering' : mode;
      calls.length = 0;
      toggleEpicFeatures(7201);
      toggleFeatureStories(7202);
      setAllEpicFeatures(true);
      assert(`${mode} expansion retains view`, calls.length === 3 && calls.every(call => call === expected));
    }

    const activityEvents = activityTransitionsInRange([
      { rev: 1, revisedDate: '2026-10-27T08:00:00Z', fields: { 'System.State': 'New' } },
      { rev: 2, revisedDate: '2026-10-27T09:00:00Z', fields: { 'System.State': 'In Progress' } },
      { rev: 3, revisedDate: '2026-10-27T10:00:00Z', fields: { 'System.State': 'In Progress' } },
      { rev: 4, revisedDate: '2026-10-28T09:00:00Z', fields: { 'System.State': 'Ready for test' } },
      { rev: 5, revisedDate: '2026-10-29T09:00:00Z', fields: { 'System.State': 'In Production' } },
      { rev: 6, revisedDate: '2026-10-30T09:00:00Z', fields: { 'System.State': 'Completed' } },
    ], new Date('2026-10-27T00:00:00Z'), new Date('2026-10-30T23:59:59Z'));
    assertEqual('activity captures qualifying state transitions', activityEvents.length, 3);
    assert('activity uses yellow and green states', activityEvents[0]?.color === 'var(--st-warn-ink)' && activityEvents[1]?.color === 'var(--st-ok-ink)' && activityEvents[2]?.color === 'var(--st-ok-ink)');

    const projectStateEvents = activityTransitionsInRange([
      { rev: 1, revisedDate: '2026-10-27T08:00:00Z', fields: { 'System.State': 'New' } },
      { rev: 2, revisedDate: '2026-10-27T08:30:00Z', fields: { 'System.State': 'Proposed' } },
      { rev: 3, revisedDate: '2026-10-27T09:00:00Z', fields: { 'System.State': 'Active' } },
      { rev: 4, revisedDate: '2026-10-28T09:00:00Z', fields: { 'System.State': 'Resolved' } },
      { rev: 5, revisedDate: '2026-10-29T09:00:00Z', fields: { 'System.State': 'Closed' } },
    ], new Date('2026-10-27T00:00:00Z'), new Date('2026-10-30T23:59:59Z'));
    assertEqual('Proposed is treated as the New/backlog phase', activityHeatmapStateKey('Proposed'), 'new');
    assert('Proposed does not add a separate heatmap activity count', projectStateEvents.length === 2);
    assert('Active maps to yellow In Progress activity', projectStateEvents[0]?.state === 'Active' && projectStateEvents[0]?.color === 'var(--st-warn-ink)');
    assert('Resolved maps to green completed activity', projectStateEvents[1]?.state === 'Resolved' && projectStateEvents[1]?.color === 'var(--st-ok-ink)' && projectStateEvents[1]?.isDone);
    const projectHeatmapCell = activityHeatmapCellsHtml(
      { type: 'feature', item: { id: 8501 } },
      activityStateTransitions([
        { rev: 1, revisedDate: '2026-10-27T08:00:00Z', fields: { 'System.State': 'New' } },
        { rev: 2, revisedDate: '2026-10-27T08:30:00Z', fields: { 'System.State': 'Proposed' } },
        { rev: 3, revisedDate: '2026-10-27T09:00:00Z', fields: { 'System.State': 'Active' } },
        { rev: 4, revisedDate: '2026-10-28T09:00:00Z', fields: { 'System.State': 'Resolved' } },
        { rev: 5, revisedDate: '2026-10-29T09:00:00Z', fields: { 'System.State': 'Closed' } },
      ]),
      [{ total: 0, done: 0, percent: 0 }],
      [{ startTs: Date.parse('2026-10-26T00:00:00Z'), endTs: Date.parse('2026-11-02T00:00:00Z'), week: 44 }]
    );
    assert('project-specific states count in Ticket heatmap', projectHeatmapCell.includes('2 statusbyten'));

    const closedEvents = activityTransitionsInRange([
      { rev: 1, revisedDate: '2026-10-27T08:00:00Z', fields: { 'System.State': 'New' } },
      { rev: 2, revisedDate: '2026-10-27T09:00:00Z', fields: { 'System.State': 'Active' } },
      { rev: 3, revisedDate: '2026-10-28T09:00:00Z', fields: { 'System.State': 'Closed' } },
    ], new Date('2026-10-27T00:00:00Z'), new Date('2026-10-29T23:59:59Z'));
    assert('Closed maps to green completed activity', closedEvents[1]?.state === 'Closed' && closedEvents[1]?.color === 'var(--st-ok-ink)' && closedEvents[1]?.isDone);
  } catch (e) {
    failures.push(`unexpected error: ${e?.message || e}`);
  } finally {
    allItems = saved.allItems;
    activeTab = saved.activeTab;
    backlogState.viewMode = saved.backlogViewMode;
    expandedEpicIds.clear();
    saved.expandedEpicIds.forEach(id => expandedEpicIds.add(id));
    expandedFeatureIds.clear();
    saved.expandedFeatureIds.forEach(id => expandedFeatureIds.add(id));
    sprintState.focusPath = saved.focusPath;
    sprintState.dragItemId = saved.dragItemId;
    sprintState.linkDragTicketId = saved.linkDragTicketId;
    sprintState.linkedTicketIds = saved.linkedTicketIds;
    sprintState.linkRelationLoadedIds = saved.linkRelationLoadedIds;
    sprintState.ticketGoalLinkMap = saved.ticketGoalLinkMap;
    saveField = saved.saveField;
    witPatch = saved.witPatch;
    sprintFetchWorkItemWithRelations = saved.sprintFetchWorkItemWithRelations;
    renderSprintGoals = saved.renderSprintGoals;
    showToast = saved.showToast;
    renderTimeline = saved.renderTimeline;
    renderActivityTab = saved.renderActivityTab;
    renderPrioritering = saved.renderPrioritering;
    renderEstimering = saved.renderEstimering;
    renderTable = saved.renderTable;
  }

  const report = {
    ok: failures.length === 0,
    passed: pass.length,
    failed: failures.length,
    failures,
  };

  if (!report.ok) console.error('Step 7 smoke tests failed:', report);
  else console.log('Step 7 smoke tests passed:', report);
  return report;
}
window.runPhase6DomainTests = runPhase6DomainTests;
window.runStep7UiSmokeTests = runStep7UiSmokeTests;
