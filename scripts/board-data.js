(function initializeDevOpsBoardData(global) {
  // Board helpers that do not touch the DOM or the API: project scope, saved state parsing,
  // node status, sprint phase grouping and the Visual board ticket list.
  const svCompare = (a, b) => a.localeCompare(b, 'sv-SE', { numeric: true, sensitivity: 'base' });

  // Project names from the selection ("Project" or "Project::Team").
  function selectedProjectNames(selectedProjects) {
    return [...new Set([...selectedProjects].map(entry => String(entry || '').split('::')[0]).filter(Boolean))];
  }

  function selectedProjectScopeKey(selectedProjects) {
    return selectedProjectNames(selectedProjects).slice().sort(svCompare).join('||');
  }

  function projectForTicket(item) {
    return ((item?.fields?.['System.TeamProject'] || item?.fields?.['System.AreaPath'] || '') + '').split('\\')[0] || '';
  }

  const EMPTY_STATE = Object.freeze({ version: 1, nodes: [], panX: 0, panY: 0, zoom: 1 });

  // Board state JSON stored in a DevOps field. HTML fields are reduced to text (htmlToText) and
  // common entities decoded; anything before the first "{" is ignored. Throws on invalid JSON.
  function parseStateText(text, htmlToText) {
    if (!text || !String(text).trim()) return { ...EMPTY_STATE, nodes: [] };
    let src = String(text).trim();
    if (src.startsWith('<')) src = htmlToText(src).trim();
    src = src
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, ' ');
    const start = src.indexOf('{');
    if (start > 0) src = src.slice(start);
    const parsed = JSON.parse(src);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('BoardState måste vara ett JSON-objekt');
    return parsed;
  }

  // Board node type ("Story") -> Azure DevOps work item type ("User Story").
  function mapSpikeToAdoType(spikeType) {
    return spikeType === 'Story' ? 'User Story' : spikeType;
  }

  function statusDotTone(state) {
    const s = String(state || '').toLowerCase();
    if (['new', 'to do', 'todo', 'proposed'].some(k => s.includes(k))) return 'new';
    if (['active', 'in progress', 'in development', 'in review', 'committed', 'open', 'doing'].some(k => s.includes(k))) return 'active';
    if (s.includes('pending')) return 'pending';
    if (['resolved', 'done', 'completed', 'closed', 'ready for prod', 'released', 'deployed', 'archived'].some(k => s.includes(k))) return 'resolved';
    if (['blocked', 'on hold'].some(k => s.includes(k))) return 'blocked';
    return '';
  }

  // State label and dot colour for a node's linked work item (null item -> "Ej satt").
  function nodeStatusMeta(item, getState) {
    if (!item) return { state: 'Ej satt', tone: '' };
    const state = getState(item) || 'Ej satt';
    return { state, tone: statusDotTone(state) };
  }

  function isCompletedItem(item, getStateLower, excludedStates) {
    if (!item) return false;
    const state = getStateLower(item);
    return excludedStates.some(ex => state.includes(ex));
  }

  // First maxLen characters (no ellipsis; callers add one when needed).
  function shortLabel(value, maxLen = 10) {
    const text = String(value || '').trim();
    const max = Number.isFinite(Number(maxLen)) ? Math.max(1, Number(maxLen)) : 10;
    if (!text) return '';
    return text.length <= max ? text : text.slice(0, max);
  }

  // Last segment of an iteration path, "Ej satt" when empty.
  function sprintLabelFromPath(path) {
    const p = String(path || '').trim();
    return p ? (p.split('\\').filter(Boolean).pop() || p) : 'Ej satt';
  }

  const timeOf = value => (value ? new Date(value).getTime() : null);

  // Previous/active/next sprint per project for the sprint chips. The active sprint is the one
  // covering now, else the one starting (or ending) closest to now. Without dated sprints the
  // first two undated iteration-like paths become active/next.
  // options: { iterationPaths, columnMeta, isIterationLike, preferredProject, nowMs }
  function sprintsByCategory({ iterationPaths, columnMeta, isIterationLike, preferredProject, nowMs }) {
    const sprintCandidates = iterationPaths.filter(path => isIterationLike(path));
    const dated = sprintCandidates
      .map(path => {
        const m = columnMeta(path);
        return { path, start: timeOf(m.startDate), finish: timeOf(m.finishDate), project: m.project, name: m.name };
      })
      .filter(x => x.start != null || x.finish != null)
      .sort((a, b) => {
        const ka = a.start != null ? a.start : (a.finish != null ? a.finish : Number.POSITIVE_INFINITY);
        const kb = b.start != null ? b.start : (b.finish != null ? b.finish : Number.POSITIVE_INFINITY);
        return ka - kb;
      });

    const categories = {
      previous: null,
      active: null,
      next: null,
      backlog: { path: '__backlog__', name: 'Backlog', project: '' },
      byProject: {},
      projectRows: [],
      displayProject: '',
    };

    const sprintsByProject = new Map();
    dated.forEach(s => {
      if (!sprintsByProject.has(s.project)) sprintsByProject.set(s.project, []);
      sprintsByProject.get(s.project).push(s);
    });
    sprintsByProject.forEach((projectSprints, project) => {
      let currentIdx = projectSprints.findIndex(x => {
        const from = x.start != null ? x.start : Number.NEGATIVE_INFINITY;
        const to = x.finish != null ? x.finish : Number.POSITIVE_INFINITY;
        return from <= nowMs && nowMs <= to;
      });
      if (currentIdx < 0) {
        let bestDist = Number.POSITIVE_INFINITY;
        currentIdx = 0;
        projectSprints.forEach((x, idx) => {
          const ref = x.start != null ? x.start : (x.finish != null ? x.finish : nowMs);
          const dist = Math.abs(ref - nowMs);
          if (dist < bestDist) {
            bestDist = dist;
            currentIdx = idx;
          }
        });
      }
      categories.byProject[project] = {
        previous: currentIdx - 1 >= 0 ? projectSprints[currentIdx - 1] : null,
        active: projectSprints[currentIdx] || null,
        next: currentIdx + 1 < projectSprints.length ? projectSprints[currentIdx + 1] : null,
      };
    });

    const projectKeys = Object.keys(categories.byProject);
    categories.projectRows = projectKeys.sort(svCompare).map(project => ({
      project,
      previous: categories.byProject[project]?.previous || null,
      active: categories.byProject[project]?.active || null,
      next: categories.byProject[project]?.next || null,
      backlog: { path: '__backlog__', name: 'Backlog', project },
    }));
    categories.displayProject = preferredProject && categories.byProject[preferredProject] ? preferredProject : (projectKeys[0] || '');

    if (categories.displayProject) {
      const selected = categories.byProject[categories.displayProject] || {};
      categories.previous = selected.previous || null;
      categories.active = selected.active || null;
      categories.next = selected.next || null;
      categories.backlog.project = categories.displayProject;
    } else if (sprintCandidates.length) {
      const sorted = sprintCandidates
        .map(path => {
          const m = columnMeta(path);
          return { path, name: m.name, start: m.startDate ? new Date(m.startDate).getTime() : Number.POSITIVE_INFINITY };
        })
        .sort((a, b) => a.start - b.start || svCompare(a.name, b.name));
      categories.active = sorted[0] || null;
      categories.next = sorted[1] || null;
    }
    return categories;
  }

  // Iteration path for moving a node to a sprint phase; "backlog" means the project root.
  function resolveTargetSprintPath(project, phaseKey, catalog) {
    if (phaseKey === 'backlog') return String(project || catalog.displayProject || '').trim();
    const projectSprints = catalog.byProject[project] || catalog.byProject[catalog.displayProject] || null;
    if (!projectSprints || !['previous', 'active', 'next'].includes(phaseKey)) return '';
    return String(projectSprints[phaseKey]?.path || '').trim();
  }

  function ticketRowsHtml(tickets, { activeId, selectHandler = 'boardSelectTicket', showDelete = true }, escHtml) {
    if (!tickets.length) return `<div style="color:var(--muted);font-size:0.8rem;padding:8px;">Inga Visual board hittades.</div>`;
    return tickets.map(ticket => {
      const activeClass = ticket.id === activeId ? ' active' : '';
      const title = ticket.fields?.['System.Title'] || `#${ticket.id}`;
      return `<div class="board-item-btn${activeClass}" style="display:flex;align-items:center;gap:6px;overflow:hidden;">
      <span onclick="${selectHandler}(${ticket.id})" class="board-ticket-title">#${ticket.id} ${escHtml(title)}</span>
      <span class="board-ticket-project">${escHtml(projectForTicket(ticket))}</span>
      ${showDelete ? `<button class="board-ticket-delete" onclick="event.stopPropagation();boardDeleteBoardTicket(${ticket.id})" title="Radera Visual board">✕</button>` : ''}
    </div>`;
    }).join('');
  }

  global.DevOpsBoardData = Object.freeze({
    selectedProjectNames,
    selectedProjectScopeKey,
    projectForTicket,
    parseStateText,
    mapSpikeToAdoType,
    statusDotTone,
    nodeStatusMeta,
    isCompletedItem,
    shortLabel,
    sprintLabelFromPath,
    sprintsByCategory,
    resolveTargetSprintPath,
    ticketRowsHtml,
  });
})(window);
