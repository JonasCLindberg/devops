(function initializeDevOpsSprintIterations(global) {
  // Iteration path handling for the Sprint and Kanban tabs. "catalog" is the loaded iteration
  // catalog: [{ project, path, name, startDate, finishDate }].
  const BACKLOG_KEY = '__backlog__';
  const UNSCHEDULED_KEY = '__unscheduled__';

  const trimmed = value => String(value || '').trim();
  const uniqueTrimmed = values => [...new Set((values || []).map(trimmed).filter(Boolean))];
  const normalizePath = rawPath => String(rawPath || '').replace(/\//g, '\\').trim();
  const leafOf = path => (String(path || '').split('\\').pop() || '').trim();

  function backlogPathKey(project) {
    const proj = trimmed(project);
    return proj ? `${BACKLOG_KEY}::${proj}` : BACKLOG_KEY;
  }

  function isBacklogPathKey(path) {
    const p = trimmed(path);
    return p === BACKLOG_KEY || p.startsWith(`${BACKLOG_KEY}::`);
  }

  function backlogProjectFromKey(path) {
    const p = trimmed(path);
    if (!p.startsWith(`${BACKLOG_KEY}::`)) return '';
    return trimmed(p.slice(`${BACKLOG_KEY}::`.length));
  }

  // Column metadata for a path: backlog/unscheduled pseudo columns, the catalog entry
  // (same object), or a name derived from the path.
  function columnMeta(path, catalog) {
    if (isBacklogPathKey(path)) {
      return { path, name: 'Backlog', project: backlogProjectFromKey(path), startDate: '', finishDate: '' };
    }
    if (path === BACKLOG_KEY) return { path, name: 'Backlog', startDate: '', finishDate: '' };
    if (path === UNSCHEDULED_KEY) return { path, name: 'Ej satt', startDate: '', finishDate: '' };
    const hit = (catalog || []).find(i => i.path === path);
    if (hit) return hit;
    return { path, name: path.split('\\').pop() || path, startDate: '', finishDate: '' };
  }

  function isIterationLikePath(path, catalog) {
    const p = trimmed(path);
    if (!p || isBacklogPathKey(p) || p === UNSCHEDULED_KEY) return false;
    const parts = p.split('\\').map(trimmed).filter(Boolean);
    const leaf = parts.length ? parts[parts.length - 1] : '';
    // Any non-root path under a project is an iteration, whatever its name.
    if (parts.length >= 2) return true;
    if (/^(iteration|sprint)\b/i.test(leaf)) return true;
    if (parts.some(seg => /^iteration\b/i.test(seg))) return true;
    const meta = columnMeta(p, catalog);
    if (meta.startDate || meta.finishDate) return true;
    return (catalog || []).some(i => trimmed(i.path) === p) && p.includes('\\');
  }

  // "project::sprint name" in lower case, used to match the same sprint across path spellings.
  function pathIdentity(path, catalog) {
    const meta = columnMeta(path, catalog);
    const proj = String(meta.project || String(path || '').split('\\')[0] || '').toLowerCase();
    const name = String(meta.name || String(path || '').split('\\').pop() || path || '').toLowerCase();
    return `${proj}::${name}`;
  }

  // Spellings to try for a path in a project (e.g. "P\Iteration\Sprint 1" -> "P\Sprint 1").
  function candidatesForProject(project, rawPath) {
    const p = trimmed(rawPath);
    if (!p) return [];
    const normalized = p.replace(/\//g, '\\');
    const last = normalized.split('\\').pop() || normalized;
    return uniqueTrimmed([
      normalized,
      normalized.replace(/\\Iteration\\([^\\]+)$/i, '\\$1'),
      `${project}\\${last}`,
      `${project}\\Iteration ${last.replace(/^Iteration\s*/i, '').trim()}`,
    ]);
  }

  // Catalog path for a raw path: a candidate spelling, else a catalog entry with the same leaf
  // name, else the first candidate.
  function resolveIterationPath(project, rawPath, catalog) {
    const candidates = candidatesForProject(project, rawPath);
    if (!candidates.length) return '';
    const projectPaths = new Set((catalog || []).filter(i => (i.project || '') === project).map(i => trimmed(i.path)).filter(Boolean));
    const match = candidates.find(cand => projectPaths.has(cand));
    if (match) return match;
    // Leaf deliberately not trimmed here (matches the original lookup by catalog name).
    const leaf = (normalizePath(rawPath).split('\\').pop() || '').toLowerCase();
    if (leaf) {
      const byName = (catalog || []).find(i => (i.project || '') === project && trimmed(i.name).toLowerCase() === leaf);
      if (byName?.path) return trimmed(byName.path);
    }
    return candidates[0];
  }

  // Paths to try when patching an item's iteration: paths already used by sprint goals in the
  // project (goalIterationPaths, in item order), then the catalog resolution, then heuristics.
  function patchCandidates(project, rawPath, catalog, goalIterationPaths) {
    const normalized = normalizePath(rawPath);
    const leaf = leafOf(normalized).toLowerCase();
    const out = [];
    (goalIterationPaths || []).forEach(ip => {
      if (ip === normalized) out.push(ip);
      if (leaf && leafOf(ip).toLowerCase() === leaf) out.push(ip);
    });
    const resolved = resolveIterationPath(project, normalized, catalog);
    if (resolved) out.push(resolved);
    out.push(...candidatesForProject(project, normalized));
    return uniqueTrimmed(out);
  }

  const leafMatches = (paths, leaf) => paths.filter(p => leafOf(p).toLowerCase() === leaf);

  // Narrows patch candidates to paths that really exist. With apiPaths (from the iteration API)
  // only API-known paths are returned; without, only paths known in the catalog. Returns [] when
  // nothing can be trusted. debug(event, data) is called with the chosen strategy.
  function validateCandidates(project, rawPath, candidates, { catalog, apiPaths, debug = () => {} }) {
    if (!candidates.length) return [];
    const proj = trimmed(project);
    const normalized = normalizePath(rawPath);
    const leaf = leafOf(normalized).toLowerCase();

    if (!apiPaths.length) {
      const knownProjectPaths = new Set((catalog || []).filter(i => trimmed(i.project) === proj).map(i => trimmed(i.path)).filter(Boolean));
      const knownLower = new Set([...knownProjectPaths].map(p => p.toLowerCase()));
      const logged = out => { debug('iter-candidates-no-api', { project: proj, rawPath, normalized, out, knownCount: knownProjectPaths.size }); return out; };
      if (normalized && knownLower.has(normalized.toLowerCase())) return logged([normalized]);
      const exactKnown = candidates.filter(c => knownLower.has(trimmed(c).toLowerCase()));
      if (exactKnown.length) return logged(uniqueTrimmed(exactKnown));
      if (leaf) {
        const leafKnown = leafMatches([...knownProjectPaths], leaf);
        if (leafKnown.length) return logged(leafKnown);
      }
      debug('iter-candidates-no-api-empty', { project: proj, rawPath, normalized, knownCount: knownProjectPaths.size });
      return [];
    }

    const apiSet = new Set(apiPaths.map(p => trimmed(p).toLowerCase()));
    const logged = (event, out) => { debug(event, { project: proj, rawPath, normalized, out, apiCount: apiPaths.length }); return out; };
    if (normalized && apiSet.has(normalized.toLowerCase())) return logged('iter-candidates-api-exact', [normalized]);
    // Prefer "Project\Leaf" for paths like "Roadmap\Iteration 1".
    const normalizedLeaf = leafOf(normalized);
    if (proj && normalizedLeaf && apiSet.has(`${proj}\\${normalizedLeaf}`.toLowerCase())) {
      return logged('iter-candidates-api-canonical', [`${proj}\\${normalizedLeaf}`]);
    }
    const exact = candidates.filter(c => apiSet.has(trimmed(c).toLowerCase()));
    if (exact.length) return logged('iter-candidates-api-exact-from-heuristic', uniqueTrimmed(exact));
    if (leaf) {
      const apiLeaf = leafMatches(apiPaths, leaf);
      if (apiLeaf.length) return logged('iter-candidates-api-leaf', apiLeaf);
    }
    debug('iter-candidates-api-empty', { project: proj, rawPath, normalized, apiCount: apiPaths.length });
    return [];
  }

  // Area paths of the selected teams in a project (selection keys "Project::Team").
  function allowedAreaPaths(project, selectedProjects, teamAreaPaths) {
    const cleanProject = trimmed(project);
    if (!cleanProject || !selectedProjects || selectedProjects.size === 0) return [];
    const teams = [...new Set([...selectedProjects]
      .map(trimmed)
      .filter(entry => entry.startsWith(`${cleanProject}::`))
      .map(entry => entry.split('::')[1] || '')
      .filter(Boolean))];
    const paths = new Set();
    teams.forEach(team => teamAreaPaths(cleanProject, team).forEach(path => paths.add(path)));
    return [...paths];
  }

  // True when no team area restriction applies or the item's area path is (under) an allowed one.
  function matchesAreaPaths(item, allowedPaths) {
    if (!allowedPaths.length) return true;
    const itemAreaPath = trimmed(item?.fields?.['System.AreaPath']);
    if (!itemAreaPath) return false;
    return allowedPaths.some(path => {
      const cleanPath = trimmed(path);
      return !!cleanPath && (itemAreaPath === cleanPath || itemAreaPath.startsWith(`${cleanPath}\\`));
    });
  }

  // Catalog entries for the selected projects. Iterations that have sprint goals are only kept
  // when at least one of those goals is inside the selected teams' area paths.
  function filterCatalogByScope(catalog, selectedProjects, sprintGoals, goalInScope) {
    if (!selectedProjects || selectedProjects.size === 0) return catalog;
    const entries = [...selectedProjects].map(trimmed);
    const validProjects = [...new Set([
      ...entries.filter(entry => entry && !entry.includes('::')),
      ...entries.filter(entry => entry.includes('::')).map(entry => entry.split('::')[0]).filter(Boolean),
    ])];
    if (!validProjects.length) return catalog;

    const iterationsWithGoals = new Set((sprintGoals || []).map(goal => trimmed(goal.fields?.['System.IterationPath'])).filter(Boolean));
    const iterationsWithGoalsInScope = new Set((sprintGoals || []).filter(goalInScope)
      .map(goal => String(goal.fields['System.IterationPath'] || '').trim()).filter(Boolean));

    return catalog.filter(iter => {
      if (!validProjects.includes(trimmed(iter.project))) return false;
      const iterPath = trimmed(iter.path);
      if (!iterPath || !iterationsWithGoals.has(iterPath)) return true;
      return iterationsWithGoalsInScope.has(iterPath);
    });
  }

  // Project for a sprint column: catalog metadata, then a sprint goal on that path, then the
  // path's first segment; for pseudo columns, the only selected project (if exactly one).
  function projectForPath(pathKey, { catalog, sprintGoals, getProject, selectedProjects }) {
    const path = trimmed(pathKey);
    if (path && path !== UNSCHEDULED_KEY && path !== BACKLOG_KEY) {
      const meta = columnMeta(path, catalog);
      if (meta?.project) return meta.project;
      const fromItem = (sprintGoals || []).find(i => (i.fields['System.IterationPath'] || '').trim() === path);
      if (fromItem) return getProject(fromItem, '') || '';
      const prefix = path.split('\\')[0] || '';
      if (prefix) return prefix;
    }
    const uniqueProjects = [...new Set([...selectedProjects].map(entry => (entry.includes('::') ? entry.split('::')[0] : entry)))];
    return uniqueProjects.length === 1 ? uniqueProjects[0] : '';
  }

  // "Sprint 7" -> "Sprint 8"; names without a trailing number get " 2".
  function predictNextSprintName(lastSprintName) {
    const match = lastSprintName.match(/^(.+?)\s*(\d+)$/);
    if (match) return `${match[1]} ${parseInt(match[2], 10) + 1}`;
    return `${lastSprintName} 2`;
  }

  function formatYmd(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  // Sprints never start on a weekend: Saturday/Sunday move to the following Monday.
  function normalizeStartToWeekday(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    if (Number.isNaN(d.getTime())) return dateStr;
    const day = d.getDay();
    if (day === 6) d.setDate(d.getDate() + 2);
    if (day === 0) d.setDate(d.getDate() + 1);
    return formatYmd(d);
  }

  // Next sprint starts the day after the last one finishes (moved off weekends) and keeps its length.
  function predictNextSprintDates(lastStartDate, lastFinishDate) {
    if (!lastStartDate || !lastFinishDate) return { startDate: '', finishDate: '' };
    const start = new Date(lastStartDate);
    const finish = new Date(lastFinishDate);
    const durationMs = finish.getTime() - start.getTime();
    const rawNextStart = new Date(finish.getTime() + 24 * 60 * 60 * 1000);
    const nextStart = new Date(normalizeStartToWeekday(formatYmd(rawNextStart)) + 'T00:00:00');
    const nextFinish = new Date(nextStart.getTime() + durationMs);
    return { startDate: formatYmd(nextStart), finishDate: formatYmd(nextFinish) };
  }

  global.DevOpsSprintIterations = Object.freeze({
    predictNextSprintName,
    normalizeStartToWeekday,
    predictNextSprintDates,
    BACKLOG_KEY,
    UNSCHEDULED_KEY,
    backlogPathKey,
    isBacklogPathKey,
    backlogProjectFromKey,
    columnMeta,
    isIterationLikePath,
    pathIdentity,
    candidatesForProject,
    resolveIterationPath,
    patchCandidates,
    validateCandidates,
    allowedAreaPaths,
    matchesAreaPaths,
    filterCatalogByScope,
    projectForPath,
  });
})(window);
