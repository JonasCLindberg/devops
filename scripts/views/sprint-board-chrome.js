(function initializeDevOpsSprintBoardChrome(global) {
  // Toolbar, "Skapa sprint" buttons, content wrapper and the sprint edit/create dialogs of the
  // Sprint tab. helpers: { escHtml, columnMeta(path) } where needed.

  function renderToolbar({ teams, selectedTeam, goalCount, currentSprintFocusPath = '', focusPhase, focusPath, focusRestorePhase }, escHtml) {
    const isCurrentFocus = focusPhase === 'Nu';
    const canRestoreCurrentSprints = !focusPhase && !!focusPath && focusRestorePhase === 'Nu';
    const focusBtnDisabled = !currentSprintFocusPath && !isCurrentFocus && !canRestoreCurrentSprints;
    const focusBtnLabel = canRestoreCurrentSprints
      ? 'Visa alla nuvarande sprintar'
      : (isCurrentFocus ? 'Avsluta fokus' : 'Fokus på nuvarande sprint');
    const focusBtnClass = (isCurrentFocus || canRestoreCurrentSprints) ? ' active text-accent-sm' : '';
    return `<div class="sprint-toolbar">
      <span class="sprint-toolbar-label">Team</span>
      <select class="col-filter sprint-team-filter" onchange="setSprintTeamFilter(this.value)">
        <option value="">Alla team</option>
        ${teams.map(t => `<option value="${escHtml(t)}" ${selectedTeam===t?'selected':''}>${escHtml(t)}</option>`).join('')}
      </select>

      <button class="btn btn-outline sprint-focus-current-btn sprint-toolbar-button${focusBtnClass}" data-focus-path="${escHtml(currentSprintFocusPath)}" ${focusBtnDisabled ? 'disabled' : ''}>${focusBtnLabel}</button>

      <span class="sprint-toolbar-goal">Sprint goal: ${goalCount}</span>
    </div>`;
  }

  // Latest sprint (by start date) among the displayed columns of a project. The focus card skips
  // every backlog column; the button row only skips the shared backlog and "Ej satt" columns.
  function lastSprintForProject(displayColumnKeys, project, columnMeta, { skipProjectBacklogs }) {
    const sprints = displayColumnKeys
      .filter(key => {
        const meta = columnMeta(key);
        if (meta.project !== project || key === '__backlog__' || key === '__unscheduled__') return false;
        const trimmedKey = String(key || '').trim();
        return !(skipProjectBacklogs && (trimmedKey === '__backlog__' || trimmedKey.startsWith('__backlog__::')));
      })
      .map(key => ({ path: key, meta: columnMeta(key) }))
      .sort((a, b) => {
        const da = a.meta.startDate ? new Date(a.meta.startDate).getTime() : 0;
        const db = b.meta.startDate ? new Date(b.meta.startDate).getTime() : 0;
        return db - da;
      });
    const last = sprints[0] || null;
    return {
      name: last ? last.meta.name : '',
      startDate: last ? last.meta.startDate : '',
      finishDate: last ? last.meta.finishDate : '',
    };
  }

  function createSprintButton(project, last, escHtml) {
    return `<button class="btn sprint-create-btn sprint-create-btn-pad" data-project="${escHtml(project)}" data-last-name="${escHtml(last.name)}" data-last-start="${last.startDate}" data-last-finish="${last.finishDate}">+ Skapa sprint</button>`;
  }

  function renderCreateSprintCard(project, displayColumnKeys, helpers) {
    const last = lastSprintForProject(displayColumnKeys, project, helpers.columnMeta, { skipProjectBacklogs: true });
    return `<div class="sprint-create-card" style="align-self:flex-start;margin-top:34px;">
    ${createSprintButton(project, last, helpers.escHtml)}
  </div>`;
  }

  function renderCreateSprintButtons(displayColumnKeys, hasFocusPath, helpers) {
    if (hasFocusPath) return '';
    const projects = [...new Set(displayColumnKeys.map(key => helpers.columnMeta(key).project).filter(p => p && p !== ''))];
    return projects.map(project => {
      const last = lastSprintForProject(displayColumnKeys, project, helpers.columnMeta, { skipProjectBacklogs: false });
      return `<div class="sprint-create-card">
      <div class="sprint-create-project-label">${helpers.escHtml(project)}</div>
      ${createSprintButton(project, last, helpers.escHtml)}
    </div>`;
    }).join('');
  }

  function renderContent(hasFocusPath, leftPanelHtml, allColumnsHtml) {
    return hasFocusPath
      ? `<div style="display:flex;gap:12px;align-items:flex-start;flex:1;overflow:auto;padding:12px;">
         ${leftPanelHtml}
         ${allColumnsHtml}
       </div>`
      : `<div style="flex:1;overflow:auto;padding:12px;display:flex;gap:12px;align-items:flex-start;">
         ${allColumnsHtml}
       </div>`;
  }

  const SPRINT_DIALOGS = Object.freeze({
    edit: Object.freeze({ id: 'sprintEditModal', title: 'Redigera Sprint', prefix: 'sprintEdit', close: 'sprintCloseEditModal()', save: 'sprintSaveEditModal()', saveId: 'sprintSaveBtn', saveLabel: 'Spara' }),
    create: Object.freeze({ id: 'sprintCreateModal', title: 'Skapa Sprint', prefix: 'sprintCreate', close: 'sprintCloseCreateModal()', save: 'sprintSaveCreateModal()', saveId: 'sprintCreateBtn', saveLabel: 'Skapa' }),
  });

  // Name/start/finish dialog for editing (kind "edit") or creating (kind "create") a sprint.
  function renderSprintDialog(kind) {
    const d = SPRINT_DIALOGS[kind];
    return `<div id="${d.id}" class="sprint-dialog-overlay">
      <div class="sprint-dialog-panel">
        <div class="sprint-dialog-header">
          <h3>${d.title}</h3>
          <button class="sprint-dialog-close" onclick="${d.close}" aria-label="Stäng">×</button>
        </div>

        <div class="sprint-dialog-fields">
          <div>
            <label>Namn</label>
            <input id="${d.prefix}Name" class="col-filter sprint-input-full" placeholder="Sprintnamn" />
          </div>

          <div>
            <label>Startdatum</label>
            <input id="${d.prefix}StartDate" type="date" class="col-filter sprint-input-full" />
          </div>

          <div>
            <label>Slutdatum</label>
            <input id="${d.prefix}FinishDate" type="date" class="col-filter sprint-input-full" />
          </div>

          <div class="sprint-dialog-actions">
            <button class="btn btn-outline sprint-dialog-button" onclick="${d.close}">Avbryt</button>
            <button class="btn sprint-dialog-button" onclick="${d.save}" id="${d.saveId}">${d.saveLabel}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  global.DevOpsSprintBoardChrome = Object.freeze({
    renderToolbar,
    lastSprintForProject,
    renderCreateSprintCard,
    renderCreateSprintButtons,
    renderContent,
    renderSprintDialog,
  });
})(window);
