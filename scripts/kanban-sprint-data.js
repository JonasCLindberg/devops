(function initializeDevOpsKanbanSprintData(global) {
  function isNoSprintPath(path) {
    const rawPath = String(path || '').trim();
    if (!rawPath) return false;
    const project = String(rawPath.split('\\')[0] || '').trim();
    return !!project && rawPath === project;
  }

  function selectablePath(path, isIterationLikePath) {
    const rawPath = String(path || '').trim();
    if (!rawPath) return '';
    if (isIterationLikePath(rawPath)) return rawPath;
    if (isNoSprintPath(rawPath)) return rawPath;
    return '';
  }

  function sprintIdentity(path, fallbackProject, helpers) {
    const pathForSprint = helpers.isSelectablePath(path);
    if (!pathForSprint) return '';
    if (helpers.isNoSprintPath(pathForSprint)) {
      const project = String(fallbackProject || pathForSprint.split('\\')[0] || '').trim().toLowerCase();
      return project ? `${project}::__no_sprint__` : '';
    }
    return helpers.sprintPathIdentity(pathForSprint);
  }

  function matchesTypeFilter(item, filter, helpers) {
    const type = helpers.getWorkItemType(item);
    if (type === helpers.itemTypes.epic) return !!filter.epic;
    if (type === helpers.itemTypes.feature) return !!filter.feature;
    if (type === helpers.itemTypes.story || type === helpers.itemTypes.bug) return !!filter.storyBug;
    return false;
  }

  function buildSprintCatalog(items, iterations, helpers) {
    const byIdentity = new Map();
    const addPath = (pathValue, options = {}) => {
      const rawPath = String(pathValue || '').trim();
      if (!rawPath) return;
      const forceNoSprint = !!options.forceNoSprint;
      const pathForSprint = forceNoSprint ? rawPath : helpers.isSelectablePath(rawPath);
      if (!pathForSprint) return;
      const meta = helpers.getSprintMeta(pathForSprint);
      const project = String(meta.project || pathForSprint.split('\\')[0] || '').trim();
      if (!project) return;
      const noSprint = forceNoSprint || helpers.isNoSprintPath(pathForSprint);
      const identity = helpers.sprintIdentity(pathForSprint, project);
      const score = noSprint ? 3 : ((meta.startDate || meta.finishDate ? 2 : 0) + (pathForSprint.includes('\\') ? 1 : 0));
      const existing = byIdentity.get(identity);
      if (existing && existing.score > score) return;
      byIdentity.set(identity, {
        identity,
        path: pathForSprint,
        project,
        name: noSprint ? 'Ingen sprint' : String(meta.name || pathForSprint.split('\\').pop() || pathForSprint).trim(),
        startDate: noSprint ? '' : (meta.startDate || ''),
        finishDate: noSprint ? '' : (meta.finishDate || ''),
        isNoSprint: noSprint,
        score,
      });
    };

    (iterations || []).forEach(iteration => addPath(iteration.path));
    (items || []).forEach(item => {
      const iterationPath = String(item?.fields?.['System.IterationPath'] || '').trim();
      addPath(iterationPath);
      if (helpers.isNoSprintPath(iterationPath)) addPath(iterationPath, { forceNoSprint: true });
    });

    const projectMap = new Map();
    [...byIdentity.values()].forEach(entry => {
      if (!projectMap.has(entry.project)) projectMap.set(entry.project, []);
      projectMap.get(entry.project).push(entry);
    });
    const projects = [...projectMap.keys()].sort((first, second) => first.localeCompare(second, 'sv-SE', { numeric: true, sensitivity: 'base' }))
      .map(project => {
        const sprints = projectMap.get(project).sort((first, second) => {
          if (!!first.isNoSprint !== !!second.isNoSprint) return first.isNoSprint ? -1 : 1;
          const firstDate = first.startDate ? new Date(first.startDate).getTime() : Number.POSITIVE_INFINITY;
          const secondDate = second.startDate ? new Date(second.startDate).getTime() : Number.POSITIVE_INFINITY;
          if (firstDate !== secondDate) return firstDate - secondDate;
          return first.name.localeCompare(second.name, 'sv-SE', { numeric: true, sensitivity: 'base' });
        });
        return { project, sprints };
      });
    return { projects, allPaths: projects.flatMap(project => project.sprints.map(sprint => sprint.path)) };
  }

  function countsAsCurrent(startDate, finishDate, now = Date.now()) {
    const start = startDate ? new Date(startDate).getTime() : null;
    const finish = finishDate ? new Date(finishDate).getTime() : null;
    if (start == null || finish == null) return false;
    return start <= now && now <= finish;
  }

  function currentSprintPathsForProject(projectSprints, now = Date.now(), getSprintMeta) {
    const datedSprints = (projectSprints || []).map(sprint => {
      const meta = getSprintMeta(sprint.path);
      const start = meta.startDate ? new Date(meta.startDate).getTime() : null;
      const finish = meta.finishDate ? new Date(meta.finishDate).getTime() : null;
      return { path: sprint.path, start, finish };
    }).filter(sprint => sprint.start != null && sprint.finish != null)
      .sort((first, second) => (first.start - second.start) || (first.finish - second.finish));
    const active = datedSprints.filter(sprint => countsAsCurrent(sprint.start, sprint.finish, now)).map(sprint => sprint.path);
    if (active.length) return active;
    const latest = datedSprints[datedSprints.length - 1];
    if (!latest) return [];
    const graceFinish = latest.finish + (30 * 86400000);
    return latest.finish < now && now <= graceFinish ? [latest.path] : [];
  }

  function visibleSprintProjects(items, iterations, helpers) {
    const baseItems = Array.isArray(items) ? items : [];
    const panelScopedItems = baseItems.filter(item => matchesTypeFilter(item, helpers.typeFilter, helpers));
    const sprintCatalog = buildSprintCatalog(baseItems, iterations, helpers);
    const visibleSprintItemsByIdentity = new Map();
    panelScopedItems.forEach(item => {
      const iterationPath = String(item?.fields?.['System.IterationPath'] || '').trim();
      const pathForSprint = helpers.isSelectablePath(iterationPath);
      if (!pathForSprint) return;
      const identity = helpers.sprintIdentity(pathForSprint, helpers.getProject(item, ''));
      if (!visibleSprintItemsByIdentity.has(identity)) visibleSprintItemsByIdentity.set(identity, []);
      visibleSprintItemsByIdentity.get(identity).push(item);
    });
    const hideCompletedStates = new Set(['completed', 'closed', 'archived']);
    return sprintCatalog.projects.map(projectRow => {
      const projectSprints = [...(projectRow.sprints || [])].sort((first, second) => {
        const firstDate = first.startDate ? new Date(first.startDate).getTime() : Number.POSITIVE_INFINITY;
        const secondDate = second.startDate ? new Date(second.startDate).getTime() : Number.POSITIVE_INFINITY;
        if (firstDate !== secondDate) return firstDate - secondDate;
        return String(first.name || first.path).localeCompare(String(second.name || second.path), 'sv-SE', { numeric: true, sensitivity: 'base' });
      });
      const now = helpers.now();
      const currentPaths = new Set(currentSprintPathsForProject(projectSprints, now, helpers.getSprintMeta));
      let currentIndex = -1;
      projectSprints.forEach((sprint, index) => {
        if (currentPaths.has(sprint.path)) currentIndex = index;
      });
      if (currentIndex < 0 && projectSprints.length) {
        let bestIndex = 0;
        let bestDistance = Number.POSITIVE_INFINITY;
        projectSprints.forEach((sprint, index) => {
          const start = sprint.startDate ? new Date(sprint.startDate).getTime() : null;
          const finish = sprint.finishDate ? new Date(sprint.finishDate).getTime() : null;
          const reference = start != null ? start : (finish != null ? finish : now);
          const distance = Math.abs(reference - now);
          if (distance < bestDistance) {
            bestDistance = distance;
            bestIndex = index;
          }
        });
        currentIndex = bestIndex;
      }
      const alwaysInclude = new Set();
      if (currentIndex >= 0) {
        alwaysInclude.add(projectSprints[currentIndex].path);
        if (currentIndex + 1 < projectSprints.length) alwaysInclude.add(projectSprints[currentIndex + 1].path);
      } else if (projectSprints.length) alwaysInclude.add(projectSprints[0].path);
      return {
        ...projectRow,
        sprints: projectSprints.filter(sprint => {
          if (alwaysInclude.has(sprint.path)) return true;
          const identity = helpers.sprintIdentity(sprint.path, projectRow.project);
          const visibleItems = visibleSprintItemsByIdentity.get(identity) || [];
          if (!visibleItems.length) return false;
          if (helpers.hideCompletedSprints && visibleItems.every(item => hideCompletedStates.has(String(helpers.getItemState(item) || '').trim().toLowerCase()))) return false;
          return true;
        }),
      };
    }).filter(projectRow => projectRow.sprints.length > 0);
  }

  function currentSprintPaths(visibleProjects, now, getCurrentSprintPathsForProject) {
    return (visibleProjects || []).flatMap(projectRow => getCurrentSprintPathsForProject(projectRow.sprints || [], now));
  }

  function selectedSprintIdentitySet(selectedSprintPaths, getSprintIdentity) {
    return new Set([...(selectedSprintPaths || [])].map(path => getSprintIdentity(path)).filter(Boolean));
  }

  function selectedSprintLabel(selectedSprintPaths) {
    const count = selectedSprintPaths?.size || 0;
    return count === 1 ? '1 sprint vald' : `${count} sprintar valda`;
  }

  global.DevOpsKanbanSprintData = Object.freeze({
    isNoSprintPath,
    selectablePath,
    sprintIdentity,
    matchesTypeFilter,
    buildSprintCatalog,
    countsAsCurrent,
    currentSprintPathsForProject,
    visibleSprintProjects,
    currentSprintPaths,
    selectedSprintIdentitySet,
    selectedSprintLabel,
  });
})(window);