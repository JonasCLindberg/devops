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
    return `<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--border);background:var(--surface);flex-shrink:0;flex-wrap:wrap;">
      <span style="font-size:0.71rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;text-transform:uppercase;letter-spacing:.06em;">Team</span>
      <select class="col-filter sprint-team-filter" onchange="sprintTeamFilter=this.value;renderSprintGoals()">
        <option value="">Alla team</option>
        ${teams.map(t => `<option value="${escHtml(t)}" ${selectedTeam===t?'selected':''}>${escHtml(t)}</option>`).join('')}
      </select>

      <button class="btn btn-outline sprint-focus-current-btn${focusBtnClass}" data-focus-path="${escHtml(currentSprintFocusPath)}" ${focusBtnDisabled ? 'disabled' : ''} style="width:auto;padding:4px 10px;font-size:0.8rem;white-space:nowrap;">${focusBtnLabel}</button>

      <span style="margin-left:auto;font-family:'IBM Plex Mono',monospace;font-size:0.78rem;color:var(--muted);">Sprint goal: ${goalCount}</span>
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
    return `<div id="${d.id}" style="display:none;position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:9999;justify-content:center;align-items:center;">
      <div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:20px;max-width:400px;width:90%;box-shadow:0 4px 12px rgba(0,0,0,0.3);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3 style="margin:0;color:var(--text);">${d.title}</h3>
          <button style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:1.5rem;" onclick="${d.close}">×</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:0.875rem;color:var(--muted);margin-bottom:4px;">Namn</label>
            <input id="${d.prefix}Name" class="col-filter sprint-input-full" placeholder="Sprintnamn" />
          </div>

          <div>
            <label style="display:block;font-size:0.875rem;color:var(--muted);margin-bottom:4px;">Startdatum</label>
            <input id="${d.prefix}StartDate" type="date" class="col-filter sprint-input-full" />
          </div>

          <div>
            <label style="display:block;font-size:0.875rem;color:var(--muted);margin-bottom:4px;">Slutdatum</label>
            <input id="${d.prefix}FinishDate" type="date" class="col-filter sprint-input-full" />
          </div>

          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
            <button class="btn btn-outline" style="padding:6px 12px;" onclick="${d.close}">Avbryt</button>
            <button class="btn" style="padding:6px 12px;" onclick="${d.save}" id="${d.saveId}">${d.saveLabel}</button>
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
