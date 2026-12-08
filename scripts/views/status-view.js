(function initializeDevOpsStatusView(global) {
  function buildLanePanelContent(laneItems, notStartedItems, hasActiveFilter, globalEditMode, helpers) {
    const renderRows = (items, stateOverride) => items.map(item => helpers.renderLaneItem(item, stateOverride ? { stateOverride: stateOverride(item) } : undefined)).join('');
    const emptyHtml = helpers.emptyLaneHtml();
    const summarize = items => hasActiveFilter ? helpers.headerSummaryHtml(items) : '';
    const startedItems = (laneItems.started || []).map(row => row.item);
    const testingItems = (laneItems.testing || []).map(row => row.item);
    const doneItems = (laneItems.done || []).map(row => row.item);
    const startedBody = !hasActiveFilter
      ? '<div class="status-lane-empty">Välj en epic eller aktivera sprint-filter för att visa tickets.</div>'
      : (laneItems.started || []).length ? renderRows(startedItems, item => laneItems.started.find(row => row.item === item)?.transition?.state) : emptyHtml;
    const testingBody = !hasActiveFilter ? '' : (laneItems.testing || []).length
      ? (laneItems.testing || []).map(row => helpers.renderLaneItem(row.item, { stateOverride: row.transition?.state })).join('')
      : emptyHtml;
    const doneBody = !hasActiveFilter ? '' : (laneItems.done || []).length
      ? (laneItems.done || []).map(row => helpers.renderLaneItem(row.item, { stateOverride: row.transition?.state })).join('')
      : emptyHtml;
    let doneSummary = '';
    if (hasActiveFilter) {
      const doneCount = (laneItems.done || []).length;
      const disabled = !globalEditMode || doneCount === 0;
      const title = !globalEditMode ? 'Kräver Editera-läge'
        : doneCount === 0 ? 'Inga tickets i Klara' : 'Sätt Remaining Work = 0 för alla i Klara';
      const zeroButton = `<button id="statusLaneDoneZeroBtn" class="btn btn-outline" style="width:auto;padding:3px 7px;font-size:0.66rem;line-height:1.1;" onclick="statusSetDoneLaneRemainingZero(event)" title="${title}" ${disabled ? 'disabled' : ''}>Remaining=0</button>`;
      doneSummary = zeroButton + helpers.headerSummaryHtml(doneItems);
    }
    const notStartedBody = !hasActiveFilter ? '' : (notStartedItems || []).length
      ? renderRows(notStartedItems)
      : emptyHtml;
    return {
      started: { body: startedBody, summary: summarize(startedItems) },
      testing: { body: testingBody, summary: summarize(testingItems) },
      done: { body: doneBody, summary: doneSummary },
      notStarted: { body: notStartedBody, summary: summarize(notStartedItems || []) },
    };
  }

  function renderShell(options, helpers) {
    const {
      statusRowsHtml,
      filterBySprint,
      sprintOptions,
      selectedPath,
      fromDate,
      toDate,
      fromText,
      toText,
    } = options;
    const { escHtml } = helpers;
    return `<div class="status-layout">
      <div class="status-left">
        <section class="board-pane" style="flex:1;min-height:0;">
          <div class="board-pane-head">
            <span>Välj epics för att se status</span>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-outline" style="width:auto;padding:5px 8px;font-size:.72rem;line-height:1.1;" onclick="statusRefresh()" title="Uppdatera listan">↻</button>
            </div>
          </div>
          <div class="board-pane-list" style="gap:0;overflow-x:hidden;" id="statusLeftBody">
            ${statusRowsHtml || '<div style="padding:14px;color:var(--muted);font-size:0.8rem;">Hämtar statehistorik…</div>'}
          </div>
        </section>
      </div>
      <div class="status-right">
        <div class="status-menu-bar">
          <div class="status-sprint-filter-group">
            <label style="display:flex;align-items:center;gap:4px;color:var(--muted);font-size:0.78rem;font-family:'IBM Plex Mono',monospace;white-space:nowrap;">
              <input type="checkbox" id="statusFilterBySprintToggle" ${filterBySprint ? 'checked' : ''} onchange="statusToggleSprintFilter(this.checked)">
              <span>Filtrera sprint</span>
            </label>
            <select id="statusSprintSelect" class="col-filter" onchange="statusSetSprint(this.value)">
              ${(sprintOptions || []).map(path => `<option value="${escHtml(path)}" ${path === selectedPath ? 'selected' : ''}>${escHtml(helpers.statusSprintLabel(path))}</option>`).join('')}
            </select>
          </div>
          <div class="status-date-row">
            <label style="display:flex;align-items:center;gap:6px;color:var(--muted);font-size:0.78rem;font-family:'IBM Plex Mono',monospace;">
              <span>Från</span><input id="statusFromDate" type="date" class="col-filter" value="${escHtml(fromDate || '')}" onchange="statusSetFromDate(this.value)">
            </label>
            <label style="display:flex;align-items:center;gap:6px;color:var(--muted);font-size:0.78rem;font-family:'IBM Plex Mono',monospace;">
              <span>Till</span><input id="statusToDate" type="date" class="col-filter" value="${escHtml(toDate || '')}" onchange="statusSetToDate(this.value)">
            </label>
            <button class="btn btn-outline" style="width:auto;padding:5px 8px;font-size:0.72rem;line-height:1.1;" onclick="statusApplyDatePreset(2)">1 dag</button>
            <button class="btn btn-outline" style="width:auto;padding:5px 8px;font-size:0.72rem;line-height:1.1;" onclick="statusApplyDatePreset(7)">1 vecka</button>
            <button class="btn btn-outline" style="width:auto;padding:5px 10px;" onclick="statusRefresh()">↻</button>
            <button class="btn btn-outline" style="width:auto;padding:5px 10px;font-size:0.72rem;line-height:1.1;" onclick="statusExportPdf()" title="Exportera till PDF">⬇ PDF</button>
            <span style="margin-left:auto;color:var(--muted);font-size:0.75rem;font-family:'IBM Plex Mono',monospace;">${escHtml(fromText || '–')} → ${escHtml(toText || '–')}</span>
          </div>
        </div>
        <div class="status-right-body" id="statusRightBody">
          <div class="status-right-tabs" role="tablist" aria-label="Status högra panel">
            <button type="button" class="status-right-tab-btn" id="statusRightTabBtnTickets" onclick="statusSetRightTab('tickets')">Tickets</button>
            <button type="button" class="status-right-tab-btn" id="statusRightTabBtnTriage" onclick="statusSetRightTab('triage')">Triage</button>
            <button type="button" class="status-right-tab-btn" id="statusRightTabBtnBurndown" onclick="statusSetRightTab('burndown')">Burndown</button>
            <button type="button" class="status-right-tab-btn" id="statusRightTabBtnFeature" onclick="statusSetRightTab('feature')">Per feature</button>
            <button type="button" class="status-right-tab-btn" id="statusRightTabBtnFlow" onclick="statusSetRightTab('flow')">Flödesanalys</button>
          </div>
          <div class="status-right-tab-panels">
            <div class="status-right-tab-panel" id="statusRightPanelTickets">
              <div class="status-lanes-panel" id="statusLanesPanel">
                <div class="status-lane status-lane-started" id="statusLaneStarted">
                  <div class="status-lane-head" onclick="statusToggleLaneFocus('started')" title="Klicka för att visa endast denna lane"><div class="status-lane-head-title"><strong>Påbörjade</strong><span class="status-summary-chip">In progress</span></div><div class="status-lane-summary" id="statusLaneStartedSummary"></div></div>
                  <div class="status-lane-body" id="statusLaneStartedBody"><div class="status-lane-empty">Hämtar statehistorik…</div></div>
                </div>
                <div class="status-lane status-lane-testing" id="statusLaneTesting">
                  <div class="status-lane-head" onclick="statusToggleLaneFocus('testing')" title="Klicka för att visa endast denna lane"><div class="status-lane-head-title"><strong>In testing</strong><span class="status-summary-chip">Ready for test</span></div><div class="status-lane-summary" id="statusLaneTestingSummary"></div></div>
                  <div class="status-lane-body" id="statusLaneTestingBody"><div class="status-lane-empty">Hämtar statehistorik…</div></div>
                </div>
                <div class="status-lane status-lane-done" id="statusLaneDone">
                  <div class="status-lane-head" onclick="statusToggleLaneFocus('done')" title="Klicka för att visa endast denna lane"><div class="status-lane-head-title"><strong>Klara</strong><span class="status-summary-chip">Ready for deploy to production / In Production / Completed</span></div><div class="status-lane-summary" id="statusLaneDoneSummary"></div></div>
                  <div class="status-lane-body" id="statusLaneDoneBody"><div class="status-lane-empty">Hämtar statehistorik…</div></div>
                </div>
                <div class="status-lane" id="statusLaneNotStarted">
                  <div class="status-lane-head" onclick="statusToggleLaneFocus('notStarted')" title="Klicka för att visa endast denna lane"><div class="status-lane-head-title"><strong>Ej påbörjade</strong><span class="status-summary-chip">New / Pending / Ready to start</span></div><div class="status-lane-summary" id="statusLaneNotStartedSummary"></div></div>
                  <div class="status-lane-body" id="statusLaneNotStartedBody"><div class="status-lane-empty">Hämtar statehistorik…</div></div>
                </div>
              </div>
            </div>
            <div class="status-right-tab-panel" id="statusRightPanelBurndown"><div class="status-burndown-panel" id="statusBurndownPanel"></div></div>
            <div class="status-right-tab-panel" id="statusRightPanelTriage"><div class="status-triage-panel" id="statusTriagePanel"></div></div>
            <div class="status-right-tab-panel" id="statusRightPanelFeature"><div class="status-feature-panel" id="statusFeaturePanel"></div></div>
            <div class="status-right-tab-panel" id="statusRightPanelFlow"><div class="status-flow-panel" id="statusFlowPanel"></div></div>
          </div>
        </div>
      </div>
    </div>`;
  }

  async function renderStatusTab(state, helpers) {
    const {
      document,
      activeTab,
      allItems,
      showCompletedEpics,
      excludedStates,
      statusDefaultSprintPath,
      sprintColumnMetaForPath,
      statusSprintOptions,
      statusSelectedDateRange,
      getEpicItems,
      getFeatureItems,
      getStoryItems,
      workItemStateLower,
      standardBuildGroupedHierarchyRows,
      statusItemMatchesSprint,
      statusEpicFilterTypeAllowed,
      statusEligibleItemType,
      statusItemUnderSelectedEpic,
      statusTreeRowsHtml,
      escHtml,
      statusSprintLabel,
      statusSetRightTab,
      statusApplyLaneFocusUI,
      statusFetchWorkItemRevisions,
      workItemProject,
      statusPickTransition,
      debugWarn,
      workItemState,
      statusStateUsesOriginalFallback,
      statusItemCreatedInRange,
      globalEditMode,
      statusLaneItemHtml,
      statusLaneEmptyHtml,
      statusLaneHeaderSummaryHtml,
      statusRenderBurndownPanel,
      statusRenderTriagePanel,
      statusRenderPerFeaturePanel,
      statusRenderFlowAnalysisPanel,
      statusFlowData,
    } = helpers;
    const wrap = document.getElementById('tableWrap');
    if (!wrap) return;
    const statusTreeListWidth = 280;

    if (!state.selectedSprintPath) {
      state.selectedSprintPath = statusDefaultSprintPath();
    }
    const sprintMeta = sprintColumnMetaForPath(state.selectedSprintPath || '');
    if (!state.tabFromDate) state.tabFromDate = sprintMeta.startDate ? String(sprintMeta.startDate).slice(0, 10) : '';
    if (!state.tabToDate) state.tabToDate = sprintMeta.finishDate ? String(sprintMeta.finishDate).slice(0, 10) : '';

    const renderSeq = ++state.renderSeq;
    const sprintOptions = statusSprintOptions();
    const selectedPath = state.selectedSprintPath || sprintOptions[0] || '';
    if (selectedPath && selectedPath !== state.selectedSprintPath) state.selectedSprintPath = selectedPath;

    const { from, to } = statusSelectedDateRange();
    const statusListModel = statusFlowData.buildStatusListModel(allItems, {
      showCompletedEpics,
      excludedStates,
      nowMs: Date.now(),
      groupMode: 'projekt',
      filterBySprint: state.filterBySprint,
      selectedPath,
      hasSelectedEpics: state.selectedEpicIds.size > 0,
    }, {
      getEpicItems,
      getFeatureItems,
      getStoryItems,
      getStateLower: workItemStateLower,
      buildGroupedRows: standardBuildGroupedHierarchyRows,
      itemMatchesSprint: statusItemMatchesSprint,
      epicFilterTypeAllowed: statusEpicFilterTypeAllowed,
      eligibleItemType: statusEligibleItemType,
      itemUnderSelectedEpic: statusItemUnderSelectedEpic,
    });
    const { features: statusFeatures, stories: statusStories, rows: statusRows, hasActiveFilter, laneSourceItems } = statusListModel;

    wrap.innerHTML = renderShell({
      statusRowsHtml: statusRows.length
        ? statusTreeRowsHtml(statusRows, statusFeatures, statusStories, statusTreeListWidth)
        : '<div style="padding:14px;color:var(--muted);font-size:0.8rem;">Hämtar statehistorik…</div>',
      filterBySprint: state.filterBySprint,
      sprintOptions,
      selectedPath,
      fromDate: state.tabFromDate || '',
      toDate: state.tabToDate || '',
      fromText: from ? from.toLocaleDateString('sv-SE') : '–',
      toText: to ? to.toLocaleDateString('sv-SE') : '–',
    }, { escHtml, statusSprintLabel });

    wrap.querySelectorAll('#statusLeftBody input[data-indeterminate="true"]').forEach(input => {
      input.indeterminate = true;
    });
    statusSetRightTab(state.rightTab);
    statusApplyLaneFocusUI();

    const revisionResults = await Promise.all(laneSourceItems.map(async item => {
      const project = workItemProject(item, '');
      try {
        const revisions = await statusFetchWorkItemRevisions(item.id, project);
        const transition = statusPickTransition(revisions, from, to);
        return { item, transition, revisions };
      } catch (e) {
        debugWarn('renderStatusTab.revisions', e, { itemId: item.id, project });
        return { item, transition: null, revisions: [] };
      }
    }));

    if (renderSeq !== state.renderSeq || activeTab !== 'status') return;

    const { laneItems, notStartedItems } = statusFlowData.buildLaneGroups(revisionResults, laneSourceItems, {
      getItemState: workItemState,
      statusStateUsesOriginalFallback,
    });

    const triageItems = statusFlowData.buildTriageItems(allItems, {
      filterBySprint: state.filterBySprint,
      selectedPath,
      hasSelectedEpics: state.selectedEpicIds.size > 0,
      from,
      to,
      itemMatchesSprint: statusItemMatchesSprint,
      epicFilterTypeAllowed: statusEpicFilterTypeAllowed,
      eligibleItemType: statusEligibleItemType,
      itemUnderSelectedEpic: statusItemUnderSelectedEpic,
      statusStateUsesOriginalFallback,
      getItemState: workItemState,
      itemCreatedInRange: statusItemCreatedInRange,
    });

    const leftBody = document.getElementById('statusLeftBody');
    if (leftBody) {
      leftBody.innerHTML = statusRows.length
        ? statusTreeRowsHtml(statusRows, statusFeatures, statusStories, statusTreeListWidth)
        : '<div style="padding:14px;color:var(--muted);font-size:0.8rem;">Inga tickets i listan.</div>';
    }

    const lanePanels = buildLanePanelContent(laneItems, notStartedItems, hasActiveFilter, globalEditMode, {
      renderLaneItem: statusLaneItemHtml,
      emptyLaneHtml: statusLaneEmptyHtml,
      headerSummaryHtml: statusLaneHeaderSummaryHtml,
    });
    const startedBody = document.getElementById('statusLaneStartedBody');
    const startedSummary = document.getElementById('statusLaneStartedSummary');
    if (startedBody) startedBody.innerHTML = lanePanels.started.body;
    if (startedSummary) startedSummary.innerHTML = lanePanels.started.summary;

    const testingBody = document.getElementById('statusLaneTestingBody');
    const testingSummary = document.getElementById('statusLaneTestingSummary');
    if (testingBody) testingBody.innerHTML = lanePanels.testing.body;
    if (testingSummary) testingSummary.innerHTML = lanePanels.testing.summary;

    const doneBody = document.getElementById('statusLaneDoneBody');
    const doneSummary = document.getElementById('statusLaneDoneSummary');
    if (doneBody) doneBody.innerHTML = lanePanels.done.body;
    if (doneSummary) doneSummary.innerHTML = lanePanels.done.summary;

    const notStartedBody = document.getElementById('statusLaneNotStartedBody');
    const notStartedSummary = document.getElementById('statusLaneNotStartedSummary');
    if (notStartedBody) notStartedBody.innerHTML = lanePanels.notStarted.body;
    if (notStartedSummary) notStartedSummary.innerHTML = lanePanels.notStarted.summary;

    statusRenderBurndownPanel(document.getElementById('statusBurndownPanel'), revisionResults, from, to, hasActiveFilter, state.burndownMode);
    statusRenderTriagePanel(document.getElementById('statusTriagePanel'), triageItems, from, to);
    statusRenderPerFeaturePanel(document.getElementById('statusFeaturePanel'), revisionResults, hasActiveFilter, state.burndownMode);
    statusRenderFlowAnalysisPanel(document.getElementById('statusFlowPanel'), revisionResults, from, to, hasActiveFilter);

    const sprintSelect = document.getElementById('statusSprintSelect');
    if (sprintSelect) sprintSelect.value = selectedPath;
    const fromInput = document.getElementById('statusFromDate');
    if (fromInput) fromInput.value = state.tabFromDate || '';
    const toInput = document.getElementById('statusToDate');
    if (toInput) toInput.value = state.tabToDate || '';
  }

  global.DevOpsStatusView = Object.freeze({ buildLanePanelContent, renderShell, renderStatusTab });
})(window);
