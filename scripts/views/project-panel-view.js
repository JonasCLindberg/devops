(function initializeDevOpsProjectPanelView(global) {
  // Escapes a value for use inside a single-quoted JS string in an inline handler.
  function jsArg(value) {
    return String(value).replace(/'/g, "\\'");
  }

  // Keeps DOM ids collision-free (spaces vs underscores, etc.).
  function projectKeyToDomId(key) {
    return encodeURIComponent(String(key)).replace(/%/g, '_');
  }

  function emptyNote(text) {
    return `<div class="project-empty-note">${text}</div>`;
  }

  function groupToggleButton(project, expanded) {
    return `<button type="button" class="project-group-toggle" onclick="event.stopPropagation();toggleProjectGroup('${jsArg(project)}')" title="${expanded ? 'Kollapsa subteam' : 'Expandera subteam'}">${expanded ? '▾' : '▸'}</button>`;
  }

  // A selectable row: wrapper click and checkbox change both call the same handler.
  function checkboxRow({ key, checked, handler, label, labelStyle, prefix = '' }) {
    const domId = projectKeyToDomId(key);
    return `<div class="cb-item${checked ? ' checked' : ''}" id="pcb-wrap-${domId}" onclick="${handler}">
          ${prefix}<input type="checkbox" id="pcb-${domId}" data-key="${key}" ${checked ? 'checked' : ''} onclick="event.stopPropagation()" onchange="${handler}"/>
          <span style="${labelStyle}">${label}</span></div>`;
  }

  const PROJECT_LABEL_STYLE = 'font-size:0.8rem';
  const TEAM_LABEL_STYLE = 'font-size:0.84rem;padding-left:8px;color:var(--accent2)';
  const TEAM_HEADER_STYLE = 'padding:5px 2px 2px 2px;font-size:0.84rem;color:var(--muted);font-family:"IBM Plex Mono",monospace;letter-spacing:.04em;';

  function renderFavoriteList({ favorites, selectedFavoriteId, settingsFavoriteId }, escHtml) {
    if (!favorites.length) return emptyNote('Inga Team. Klicka + för att skapa ett team.');
    return favorites.map(fav => {
      const id = jsArg(fav.id);
      const row = `<div class="favorite-list-row">
          <span class="favorite-list-meta" onclick="setActiveFavorite('${id}', true)">
            <span class="favorite-list-name ${fav.id === selectedFavoriteId ? 'active' : ''}">${escHtml(fav.name)}</span>
            <span class="favorite-source">Projekt: ${escHtml(fav.wiProject || 'Okant')}</span>
          </span>
          <span class="favorite-row-actions">
            <button class="btn btn-outline favorite-row-btn" onclick="toggleFavoriteSettings('${id}')" title="Inställningar för team" aria-label="Inställningar för team">⚙</button>
          </span></div>`;
      if (settingsFavoriteId !== fav.id) return row;
      return `${row}<div class="favorite-settings-menu">
            <button class="btn btn-outline favorite-settings-btn" onclick="startManageFavorite('${id}')" title="Välj projekt" aria-label="Välj projekt">📋</button>
            <button class="btn btn-outline favorite-settings-btn" onclick="chooseFavoritesStorageProject('${id}')" title="Lagringsprojekt" aria-label="Lagringsprojekt">🗂</button>
            <button class="btn btn-outline favorite-settings-btn" onclick="renameFavorite('${id}')" title="Byt namn" aria-label="Byt namn">✎</button>
            <button class="btn btn-outline favorite-settings-btn" onclick="deleteFavorite('${id}')" title="Ta bort" aria-label="Ta bort">🗑</button>
            <button class="btn btn-outline favorite-settings-btn" onclick="toggleFavoriteSettings('${id}')" title="OK" aria-label="OK">OK</button></div>`;
    }).join('');
  }

  function renderFavoriteEditor({ favorite, favoriteKeys, visible, hasProjects, expandedGroups }, escHtml) {
    const header = `<div class="project-empty-note" style="padding:0 0 8px 0;">Redigerar team: <strong style="color:var(--accent2)">${escHtml(favorite.name)}</strong> <button class="btn btn-outline favorite-row-btn" style="margin-left:8px;" onclick="stopManageFavorite()" title="Klar" aria-label="Klar">✓</button></div>`;
    if (!hasProjects) return header + emptyNote('Ladda projekt först för att välja innehåll i teamet.');

    const favId = jsArg(favorite.id);
    const toggle = key => `toggleFavoriteEntry('${jsArg(key)}', '${favId}')`;
    const rows = visible.map(({ proj: p, teams }) => {
      const projectChecked = favoriteKeys.has(p);
      if ((teams || []).length <= 1) {
        return checkboxRow({ key: p, checked: projectChecked, handler: toggle(p), label: p, labelStyle: PROJECT_LABEL_STYLE });
      }
      const expanded = expandedGroups.has(p);
      const projectRow = checkboxRow({
        key: p, checked: projectChecked, handler: toggle(p), label: p, labelStyle: PROJECT_LABEL_STYLE,
        prefix: groupToggleButton(p, expanded) + '\n          ',
      });
      if (!expanded) return projectRow;
      const teamRows = teams.map(team => {
        const key = `${p}::${team}`;
        return checkboxRow({ key, checked: favoriteKeys.has(key) || projectChecked, handler: toggle(key), label: `↳ ${team}`, labelStyle: TEAM_LABEL_STYLE });
      }).join('');
      return `${projectRow}<div style='${TEAM_HEADER_STYLE}'>Team i ${escHtml(p)}</div>${teamRows}`;
    });
    return header + rows.join('');
  }

  function renderManageRow(project, isHidden) {
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;gap:6px;">
        <span style="font-size:0.84rem;color:${isHidden ? 'var(--muted)' : 'var(--text)'};text-decoration:${isHidden ? 'line-through' : 'none'};flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${project}</span>
        <button onclick="toggleProjectHidden('${jsArg(project)}') " title="${isHidden ? 'Visa projekt' : 'Dölj projekt'}"
          style="background:none;border:1px solid ${isHidden ? 'rgba(248,81,73,.4)' : 'var(--border)'};border-radius:4px;color:${isHidden ? '#ff8a80' : 'var(--muted)'};font-size:0.71rem;padding:1px 6px;cursor:pointer;white-space:nowrap;font-family:'IBM Plex Mono',monospace;">
          ${isHidden ? '👁 Visa' : '✕ Dölj'}
        </button></div>`;
  }

  function renderProjectList({ visible, manageMode, hiddenProjectNames, selectedProjects, expandedGroups }) {
    if (!visible.length) return emptyNote(manageMode ? 'Inga projekt.' : 'Alla projekt är dolda. Klicka ⚙ Hantera.');
    const toggle = key => `toggleProject('${jsArg(key)}')`;
    return visible.map(({ proj: p, teams }) => {
      if (manageMode) return renderManageRow(p, hiddenProjectNames.has(p));
      if ((teams || []).length <= 1) {
        return checkboxRow({ key: p, checked: selectedProjects.has(p), handler: toggle(p), label: p, labelStyle: PROJECT_LABEL_STYLE });
      }
      const expanded = expandedGroups.has(p);
      const groupRow = `<div class="cb-item" onclick="toggleProjectGroup('${jsArg(p)}')">
        ${groupToggleButton(p, expanded)}
        <span style="font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p}</span></div>`;
      if (!expanded) return groupRow;
      const teamRows = teams.map(team => {
        const key = `${p}::${team}`;
        return checkboxRow({ key, checked: selectedProjects.has(key), handler: toggle(key), label: `↳ ${team}`, labelStyle: TEAM_LABEL_STYLE });
      }).join('');
      return `${groupRow}<div class="project-group-children">${teamRows}</div>`;
    }).join('');
  }

  global.DevOpsProjectPanelView = Object.freeze({
    projectKeyToDomId,
    renderFavoriteList,
    renderFavoriteEditor,
    renderProjectList,
  });
})(window);
