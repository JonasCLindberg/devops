(function initializeDevOpsKanbanBoardView(global) {
  function buildRenderModel(state, items, helpers) {
    const baseItems = (items || []).filter(helpers.eligibleItemType);
    const visibleProjects = helpers.visibleSprintProjects(baseItems);
    const selectablePaths = visibleProjects.flatMap(projectRow => projectRow.sprints.map(sprint => sprint.path));
    const validPaths = new Set(selectablePaths);

    if (!state.sprintSelectionInitialized) {
      const currentPaths = helpers.currentSprintPaths(visibleProjects);
      state.selectedSprintPaths = new Set(currentPaths.length ? currentPaths : selectablePaths);
      state.sprintSelectionInitialized = true;
    }
    state.selectedSprintPaths = new Set([...state.selectedSprintPaths].filter(path => validPaths.has(path)));

    const selectedSprintIdentities = helpers.selectedSprintIdentitySet(state.selectedSprintPaths);
    const sprintScopedItems = baseItems.filter(item => {
      const iterationPath = String(item?.fields?.['System.IterationPath'] || '').trim();
      const selectablePath = helpers.selectablePath(iterationPath);
      if (!selectablePath) return false;
      if (helpers.isNoSprintPath(selectablePath) && ['closed', 'completed', 'archived'].includes(helpers.workItemStateLower(item))) return false;
      const identity = helpers.sprintIdentity(selectablePath, helpers.workItemProject(item, ''));
      return selectedSprintIdentities.has(identity);
    });
    const typeScopedItems = sprintScopedItems.filter(item => helpers.matchesTypeFilter(item, state.typeFilter));
    const assignees = [...new Set(typeScopedItems.map(helpers.assigneeText))]
      .sort((first, second) => {
        const firstUnassigned = String(first || '').trim().toLowerCase() === 'ej tilldelad';
        const secondUnassigned = String(second || '').trim().toLowerCase() === 'ej tilldelad';
        if (firstUnassigned !== secondUnassigned) return firstUnassigned ? -1 : 1;
        return String(first || '').localeCompare(String(second || ''), 'sv-SE', { numeric: true, sensitivity: 'base' });
      });

    if (state.assigneeFilter && !assignees.includes(state.assigneeFilter)) state.assigneeFilter = '';
    const visibleItems = state.assigneeFilter
      ? typeScopedItems.filter(item => helpers.assigneeText(item) === state.assigneeFilter)
      : typeScopedItems;
    const { from: updatedFrom, to: updatedTo } = helpers.selectedUpdateRange(state);
    const visibleItemIds = new Set(visibleItems.map(item => Number(item?.id || 0)));
    state.selectedCardIds = new Set([...state.selectedCardIds].filter(id => visibleItemIds.has(id)));
    if (state.selectionAnchorId != null && !visibleItemIds.has(Number(state.selectionAnchorId))) {
      state.selectionAnchorId = [...state.selectedCardIds].slice(-1)[0] || null;
    }

    const stateUniverse = [...new Set(typeScopedItems.map(item => helpers.columnState(helpers.workItemState(item))).filter(Boolean))]
      .sort(helpers.stateSort);
    const states = state.showEmptyColumns
      ? helpers.canonicalStates.slice()
      : helpers.normalizeStateOrder(stateUniverse.length ? stateUniverse : ['New', 'Active', 'Done']);
    const visibleStates = state.focusedState ? states.filter(columnState => columnState === state.focusedState) : states;
    const itemById = new Map((items || []).map(item => [Number(item?.id || 0), item]));

    return { visibleProjects, visibleStates, visibleItems, assignees, itemById, updatedFrom, updatedTo };
  }

  function renderShell(state, model, helpers) {
    const {
      visibleProjects,
      visibleStates,
      visibleItems,
      assignees,
      itemById,
      updatedFrom,
      updatedTo,
    } = model;
    const {
      escHtml,
      kanbanProjectColor,
      kanbanSprintDateText,
      kanbanColumnState,
      workItemState,
      kanbanSortByRank,
      kanbanSelectedSprintLabel,
      renderCard,
      cardHelpers,
      globalEditMode,
    } = helpers;

    const leftPanelHtml = visibleProjects.length
      ? visibleProjects.map(projectRow => {
        const projectColor = kanbanProjectColor(projectRow.project);
        return `<div class="kanban-project-block" style="--kanban-project-color:${projectColor};">
          <div class="kanban-project-title">
            <span class="kanban-project-name" title="${escHtml(projectRow.project)}">${escHtml(projectRow.project)}</span>
            <span class="kanban-project-actions">
              <button class="btn btn-outline kanban-project-select-btn" data-project="${escHtml(projectRow.project)}" data-selected="1" style="width:auto;padding:2px 6px;font-size:0.66rem;line-height:1;">alla</button>
              <button class="btn btn-outline kanban-project-select-btn" data-project="${escHtml(projectRow.project)}" data-selected="0" style="width:auto;padding:2px 6px;font-size:0.66rem;line-height:1;">ingen</button>
            </span>
          </div>
          <div class="kanban-sprint-list">
            ${projectRow.sprints.map(sprint => {
              const checked = state.selectedSprintPaths.has(sprint.path);
              const sprintLabel = sprint.name || sprint.path;
              const dateText = kanbanSprintDateText(sprint);
              return `<label class="kanban-sprint-row" data-kanban-sprint="1" data-path="${escHtml(sprint.path)}" data-selected="${checked ? '0' : '1'}">
                <input type="checkbox" ${checked ? 'checked' : ''} tabindex="-1" />
                <span class="kanban-sprint-label" title="${escHtml(sprint.path)}">${escHtml(sprintLabel)}${dateText ? `<span class="kanban-sprint-label-meta">${escHtml(dateText)}</span>` : ''}</span>
              </label>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')
      : '<div class="kanban-empty">Inga sprintar att visa i vald scope.</div>';

    const columnsHtml = visibleStates.map((columnState, index) => {
      const stateItems = visibleItems
        .filter(item => kanbanColumnState(workItemState(item)) === columnState)
        .sort(kanbanSortByRank);
      const stateEsc = String(columnState).replace(/'/g, "\\'");
      const editControls = globalEditMode
        ? `<span class="kanban-col-edit-controls">
            <button class="kanban-col-move-btn" onclick="kanbanMoveStateColumn('${stateEsc}', -1)" title="Flytta kolumn åt vänster" ${index === 0 ? 'disabled' : ''}>←</button>
            <button class="kanban-col-move-btn" onclick="kanbanMoveStateColumn('${stateEsc}', 1)" title="Flytta kolumn åt höger" ${index === (visibleStates.length - 1) ? 'disabled' : ''}>→</button>
          </span>`
        : '';

      return `<section class="kanban-col"
          ondragover="kanbanDragOverColumn(event, '${stateEsc}')"
          ondrop="kanbanDropOnColumn(event, '${stateEsc}')">
        <div class="kanban-col-head" onclick="kanbanToggleFocusedState('${stateEsc}'); event.stopPropagation();">
          <span class="kanban-col-head-main" title="${escHtml(columnState)}">${escHtml(columnState)}</span>
          <span style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0;">
            <button class="btn btn-outline" type="button" style="width:auto;padding:2px 7px;font-size:0.62rem;line-height:1.1;white-space:nowrap;" onclick="event.stopPropagation(); kanbanToggleFocusedState('${stateEsc}');" title="${state.focusedState === columnState ? 'Visa alla kolumner' : 'Visa bara denna kolumn'}">${state.focusedState === columnState ? 'Visa alla' : 'Endast'}</button>
            <span class="kanban-col-count">${stateItems.length}</span>
            ${editControls}
          </span>
        </div>
        <div class="kanban-col-body"
          ondragover="kanbanDragOverColumn(event, '${stateEsc}')"
          ondrop="kanbanDropOnColumn(event, '${stateEsc}')">
          ${stateItems.length ? stateItems.map(item => renderCard(item, {
            state: columnState,
            stateEsc,
            itemById,
            selected: state.selectedCardIds.has(Number(item.id)),
            updatedRecently: helpers.kanbanItemUpdatedInRange(item, updatedFrom, updatedTo),
            showDaysInState: state.showDaysInState,
            helpers: cardHelpers,
          })).join('') : '<div class="kanban-empty">Inga tickets</div>'}
          <div class="kanban-col-drop-zone"
            ondragover="kanbanDragOverColumn(event, '${stateEsc}')"
            ondrop="kanbanDropOnColumn(event, '${stateEsc}')"
            title="Släpp här för att lägga kortet sist i kolumnen"></div>
        </div>
      </section>`;
    }).join('');

    return `
      <div class="kanban-layout${state.leftCollapsed ? ' kanban-left-collapsed' : ''}">
        <div class="kanban-left-shell">
        <aside class="kanban-left">
          <div class="kanban-left-head">
            <span class="kanban-left-head-text">Sprintfilter</span>
            <span class="kanban-left-head-actions" style="display:flex;align-items:center;gap:6px;">
              <button class="btn btn-outline" style="width:auto;padding:3px 8px;font-size:0.68rem;line-height:1.1;" onclick="kanbanRefreshSprints()" title="Läs in alla sprintar på nytt" aria-label="Läs in alla sprintar på nytt">↻</button>
              <button class="btn btn-outline" style="width:auto;padding:3px 8px;font-size:0.68rem;line-height:1.1;" onclick="kanbanSetAllSprints(true)">Alla</button>
              <button class="btn btn-outline" style="width:auto;padding:3px 8px;font-size:0.68rem;line-height:1.1;" onclick="kanbanSetAllSprints(false)">Ingen</button>
              <button class="btn btn-outline" style="width:auto;padding:3px 8px;font-size:0.68rem;line-height:1.1;" onclick="kanbanSetCurrentSprints()">Nuvarande</button>
            </span>
          </div>
          <div class="kanban-left-options">
            <label>
              <input type="checkbox" ${!state.hideCompletedSprints ? 'checked' : ''} onchange="kanbanToggleHideCompletedSprints(!this.checked)">
              Visa completed
            </label>
          </div>
          <div class="kanban-left-body">${leftPanelHtml}</div>
        </aside>
        <button class="kanban-sidebar-collapse-btn" onclick="kanbanToggleLeftCollapsed()" title="${state.leftCollapsed ? 'Expandera vänsterpanelen' : 'Kollapsa vänsterpanelen'}" aria-label="${state.leftCollapsed ? 'Expandera vänsterpanelen' : 'Kollapsa vänsterpanelen'}">${state.leftCollapsed ? '›' : '‹'}</button>
        </div>
        <section class="kanban-right" id="kanbanRightPane">
          <div class="kanban-right-head">
            <span>Tickets per state</span>
            <span style="font-size:0.68rem;color:var(--muted);">${kanbanSelectedSprintLabel()}</span>
            <button class="btn btn-outline" type="button" style="width:auto;padding:4px 8px;font-size:0.72rem;" onclick="kanbanDownloadCsv()" title="Exportera visade tickets till CSV">Exportera CSV</button>
          </div>
          <div class="kanban-filter-bar">
            <div class="kanban-filter-row">
              <label style="display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:0.78rem;font-family:'IBM Plex Mono',monospace;">
                <span>Från</span>
                <input type="date" class="col-filter" value="${escHtml(state.updatedFromDate || '')}" onchange="kanbanSetUpdatedFromDate(this.value)">
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:0.78rem;font-family:'IBM Plex Mono',monospace;">
                <span>Till</span>
                <input type="date" class="col-filter" value="${escHtml(state.updatedToDate || '')}" onchange="kanbanSetUpdatedToDate(this.value)">
              </label>
              <button class="btn btn-outline" style="width:auto;padding:5px 8px;font-size:0.72rem;line-height:1.1;" onclick="kanbanApplyDatePreset(1)">1 dag</button>
              <button class="btn btn-outline" style="width:auto;padding:5px 8px;font-size:0.72rem;line-height:1.1;" onclick="kanbanApplyDatePreset(7)">1 vecka</button>
              <label style="display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:0.72rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.04em;user-select:none;cursor:pointer;">
                <input type="checkbox" ${state.showEmptyColumns ? 'checked' : ''} onchange="kanbanToggleShowEmptyColumns(this.checked)" style="margin:0;accent-color:var(--accent2);" />
                Visa tomma kolumner
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-size:0.72rem;font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.04em;user-select:none;cursor:pointer;">
                <input type="checkbox" ${state.showDaysInState ? 'checked' : ''} onchange="kanbanToggleShowDaysInState(this.checked)" style="margin:0;accent-color:var(--accent2);" />
                Dagar i state
              </label>
              <span class="kanban-type-filters">
                <label><input type="checkbox" ${state.typeFilter.epic ? 'checked' : ''} onchange="kanbanSetTypeFilter('epic', this.checked)">Epic</label>
                <label><input type="checkbox" ${state.typeFilter.feature ? 'checked' : ''} onchange="kanbanSetTypeFilter('feature', this.checked)">Feature</label>
                <label><input type="checkbox" ${state.typeFilter.storyBug ? 'checked' : ''} onchange="kanbanSetTypeFilter('storyBug', this.checked)">Story/Bug</label>
              </span>
            </div>
            <div class="kanban-filter-row">
              <span class="kanban-filter-label">Assignee</span>
              <span class="kanban-assignee-filter">
                <button class="btn btn-outline kanban-assignee-filter-btn${!state.assigneeFilter ? ' active' : ''}" type="button" onclick="kanbanSetAssigneeFilter('')">Alla</button>
                ${assignees.map(name => `<button class="btn btn-outline kanban-assignee-filter-btn${state.assigneeFilter === name ? ' active' : ''}" type="button" onclick="kanbanSetAssigneeFilter(${JSON.stringify(name).replace(/"/g, '&quot;')})">${escHtml(name)}</button>`).join('')}
              </span>
            </div>
          </div>
          <div class="kanban-columns" onpointerdown="kanbanColumnsPointerDown(event)">${columnsHtml}</div>
          <div id="kanbanSelection" class="kanban-selection" style="display:none;"></div>
          <div id="kanbanFixedScrollbar" class="kanban-fixed-scrollbar" style="display:none;">
            <div id="kanbanFixedScrollbarInner" class="kanban-fixed-scrollbar-inner"></div>
          </div>
        </section>
      </div>`;
  }

  function afterRender(state, wrap, helpers) {
    helpers.bindSprintPicker(wrap);
    helpers.setupFixedScrollbar();
    helpers.syncSelectedCardClasses();
    if (state.selectionAnchorId != null) {
      state.selectionAnchorId = Number(state.selectionAnchorId) || null;
    }
  }

  global.DevOpsKanbanBoardView = Object.freeze({ buildRenderModel, renderShell, afterRender });
})(window);