(function initializeDevOpsSprintGoalsData(global) {
  function formatColumnDateText(pathKey, aliasesByColumnKey, helpers) {
    if (pathKey === '__backlog__' || pathKey === '__unscheduled__') return '';
    const direct = helpers.getMeta(pathKey);
    const format = (startDate, finishDate) => `${helpers.formatDate(startDate) || '–'} – ${helpers.formatDate(finishDate) || '–'}`;
    if (direct.startDate || direct.finishDate) return format(direct.startDate, direct.finishDate);

    const aliases = aliasesByColumnKey.get(pathKey) || [];
    const aliasMeta = aliases.map(helpers.getMeta).find(meta => meta.startDate || meta.finishDate);
    if (aliasMeta) return format(aliasMeta.startDate, aliasMeta.finishDate);

    const project = String(direct.project || pathKey.split('\\')[0] || '').toLowerCase();
    const name = String(direct.name || pathKey.split('\\').pop() || pathKey).toLowerCase();
    const catalogMatch = (helpers.iterationCatalog || []).find(iteration =>
      String(iteration.project || '').toLowerCase() === project
      && String(iteration.name || '').toLowerCase() === name
      && (iteration.startDate || iteration.finishDate)
    );
    return catalogMatch ? format(catalogMatch.startDate, catalogMatch.finishDate) : '';
  }

  function buildGoalInput(sprintGoals, selectedTeam, iterationCatalog, helpers) {
    const teams = [...new Set((sprintGoals || []).map(helpers.getTeam).filter(Boolean))]
      .sort((first, second) => first.localeCompare(second, 'sv-SE', { numeric: true, sensitivity: 'base' }));
    const filteredItems = selectedTeam
      ? (sprintGoals || []).filter(item => helpers.getTeam(item) === selectedTeam)
      : (sprintGoals || []);
    const pathSet = new Set();
    (iterationCatalog || []).forEach(iteration => pathSet.add(iteration.path));
    filteredItems.forEach(item => {
      const path = String(helpers.getIterationPath(item) || '').trim();
      if (path) pathSet.add(path);
    });
    const iterationPaths = [...pathSet].sort((first, second) => {
      const firstMeta = helpers.getMeta(first);
      const secondMeta = helpers.getMeta(second);
      const firstDate = firstMeta.startDate ? new Date(firstMeta.startDate).getTime() : Number.POSITIVE_INFINITY;
      const secondDate = secondMeta.startDate ? new Date(secondMeta.startDate).getTime() : Number.POSITIVE_INFINITY;
      if (firstDate !== secondDate) return firstDate - secondDate;
      return firstMeta.name.localeCompare(secondMeta.name, 'sv-SE', { numeric: true, sensitivity: 'base' });
    });
    return { teams, filteredItems, iterationPaths };
  }

  function groupGoalsByColumn(filteredItems, columnModel, helpers) {
    const cardsByPath = {};
    (columnModel.columnKeys || []).forEach(key => { cardsByPath[key] = []; });
    (filteredItems || []).forEach(item => {
      const project = helpers.getProject(item, '');
      const path = String(helpers.getIterationPath(item) || '').trim();
      let key = helpers.backlogPathKey(project);
      if (path && helpers.isIterationLikePath(path)) {
        key = columnModel.aliasToColumnKey.get(path) || '';
        if (!key) key = columnModel.columnKeyByIdentity.get(helpers.sprintPathIdentity(path)) || '';
        if (!key && cardsByPath[path]) key = path;
        if (!key && columnModel.specificSprintPathSet.has(path)) return;
        if (!key) key = helpers.backlogPathKey(project);
      }
      if (!cardsByPath[key] && cardsByPath.__backlog__) key = '__backlog__';
      if (!cardsByPath[key]) return;
      cardsByPath[key].push(item);
    });
    Object.keys(cardsByPath).forEach(key => cardsByPath[key].sort(helpers.sortByRank));
    return cardsByPath;
  }

  function buildColumnModel(iterationPaths, filteredItems, nowMs, options, helpers) {
    const { focusPath, focusPhase } = options;
    const {
      isIterationLikePath,
      getMeta,
      getWorkItemProject,
      isBacklogPathKey,
      sprintPathIdentity,
      backlogPathKey,
    } = helpers;
    const sprintSelection = buildActiveSprintSelection(iterationPaths, nowMs, { isIterationLikePath, getMeta });
    const { sprintCandidates, activeIterationPaths, sprintPhaseByPath } = sprintSelection;
    const pathsWithItems = new Set((filteredItems || [])
      .map(item => String(item.fields['System.IterationPath'] || '').trim())
      .filter(Boolean));
    const dedupeByKey = new Map();
    const aliasToColumnKey = new Map();

    activeIterationPaths.forEach(path => {
      const meta = getMeta(path);
      const project = String(meta.project || path.split('\\')[0] || '').toLowerCase();
      const name = String(meta.name || path.split('\\').pop() || path).toLowerCase();
      const key = `${project}::${name}`;
      const existing = dedupeByKey.get(key);
      const score = (pathsWithItems.has(path) ? 2 : 0) + (meta.project ? 1 : 0);
      if (!existing || score > existing.score) dedupeByKey.set(key, { path, score });
    });

    activeIterationPaths.forEach(path => {
      const meta = getMeta(path);
      const project = String(meta.project || path.split('\\')[0] || '').toLowerCase();
      const name = String(meta.name || path.split('\\').pop() || path).toLowerCase();
      const key = `${project}::${name}`;
      aliasToColumnKey.set(path, dedupeByKey.get(key)?.path || path);
    });

    const aliasesByColumnKey = new Map();
    aliasToColumnKey.forEach((columnKey, rawPath) => {
      if (!aliasesByColumnKey.has(columnKey)) aliasesByColumnKey.set(columnKey, []);
      aliasesByColumnKey.get(columnKey).push(rawPath);
    });

    const sprintPhaseByColumnKey = new Map();
    const phasePriority = { 'Nästa': 1, 'Prev': 2, 'Nu': 3 };
    sprintPhaseByPath.forEach((phase, rawPath) => {
      const columnKey = aliasToColumnKey.get(rawPath) || rawPath;
      const existing = sprintPhaseByColumnKey.get(columnKey);
      if (!existing || (phasePriority[phase] || 0) > (phasePriority[existing] || 0)) {
        sprintPhaseByColumnKey.set(columnKey, phase);
      }
    });

    const iterationColumnKeys = [...new Set([...dedupeByKey.values()].map(value => value.path))].sort((first, second) => {
      const firstMeta = getMeta(first);
      const secondMeta = getMeta(second);
      const firstDate = firstMeta.startDate ? new Date(firstMeta.startDate).getTime() : Number.POSITIVE_INFINITY;
      const secondDate = secondMeta.startDate ? new Date(secondMeta.startDate).getTime() : Number.POSITIVE_INFINITY;
      if (firstDate !== secondDate) return firstDate - secondDate;
      return firstMeta.name.localeCompare(secondMeta.name, 'sv-SE', { numeric: true, sensitivity: 'base' });
    });

    const projectForIterationKey = pathKey => {
      const meta = getMeta(pathKey);
      return String(meta.project || String(pathKey || '').split('\\')[0] || '').trim();
    };
    const projectsFromGoals = [...new Set((filteredItems || []).map(item => getWorkItemProject(item, '')).filter(Boolean))];
    const projectsFromIterations = [...new Set(iterationColumnKeys.map(projectForIterationKey).filter(Boolean))];
    const laneProjects = [...new Set([...projectsFromGoals, ...projectsFromIterations])]
      .sort((first, second) => first.localeCompare(second, 'sv-SE', { numeric: true, sensitivity: 'base' }));
    const columnKeys = laneProjects.length
      ? laneProjects.flatMap(project => [backlogPathKey(project), ...iterationColumnKeys.filter(key => projectForIterationKey(key) === project)])
      : ['__backlog__', ...iterationColumnKeys];
    const columnKeyByIdentity = new Map(iterationColumnKeys.map(key => [sprintPathIdentity(key), key]));
    const hasFocusMode = !!(focusPath || focusPhase);
    const displayColumnKeys = focusPhase
      ? columnKeys.filter(key => (sprintPhaseByColumnKey.get(key) || '') === focusPhase)
      : focusPath ? columnKeys.filter(key => key === focusPath) : columnKeys;
    const specificSprintPathSet = new Set(sprintCandidates.filter(path => {
      const meta = getMeta(path);
      const leaf = String(meta.name || path.split('\\').pop() || '').trim();
      return !!(meta.startDate || meta.finishDate || /^(sprint|iteration)\s*\d+/i.test(leaf));
    }));

    return {
      sprintCandidates,
      activeIterationPaths,
      sprintPhaseByPath,
      dedupeByKey,
      aliasToColumnKey,
      aliasesByColumnKey,
      sprintPhaseByColumnKey,
      iterationColumnKeys,
      projectForIterationKey,
      laneProjects,
      columnKeys,
      columnKeyByIdentity,
      hasFocusMode,
      displayColumnKeys,
      specificSprintPathSet,
    };
  }

  function buildBoardModel(sprintGoals, state, iterationCatalog, helpers) {
    const goalInput = buildGoalInput(sprintGoals, state.teamFilter, iterationCatalog, helpers);
    const columnModel = buildColumnModel(goalInput.iterationPaths, goalInput.filteredItems, helpers.nowMs(), {
      focusPath: state.focusPath,
      focusPhase: state.focusPhase,
    }, helpers);
    const cardsByPath = groupGoalsByColumn(goalInput.filteredItems, columnModel, helpers);
    return { ...goalInput, columnModel, cardsByPath };
  }

  function buildActiveSprintSelection(iterationPaths, nowMs, helpers) {
    const sprintCandidates = (iterationPaths || []).filter(helpers.isIterationLikePath);
    const datedCandidates = sprintCandidates.map(path => {
      const meta = helpers.getMeta(path);
      return {
        path,
        start: meta.startDate ? new Date(meta.startDate).getTime() : null,
        finish: meta.finishDate ? new Date(meta.finishDate).getTime() : null,
        project: meta.project,
      };
    }).filter(candidate => candidate.start != null || candidate.finish != null)
      .sort((first, second) => {
        const firstKey = first.start != null ? first.start : (first.finish != null ? first.finish : Number.POSITIVE_INFINITY);
        const secondKey = second.start != null ? second.start : (second.finish != null ? second.finish : Number.POSITIVE_INFINITY);
        return firstKey - secondKey;
      });

    let activeIterationPaths = [];
    const sprintPhaseByPath = new Map();
    if (datedCandidates.length) {
      const byProject = new Map();
      datedCandidates.forEach(candidate => {
        if (!byProject.has(candidate.project)) byProject.set(candidate.project, []);
        byProject.get(candidate.project).push(candidate);
      });
      const selected = [];
      byProject.forEach(projectSprints => {
        let currentIndex = projectSprints.findIndex(candidate => {
          const from = candidate.start != null ? candidate.start : Number.NEGATIVE_INFINITY;
          const to = candidate.finish != null ? candidate.finish : Number.POSITIVE_INFINITY;
          return from <= nowMs && nowMs <= to;
        });
        if (currentIndex < 0) {
          let closestIndex = 0;
          let closestDistance = Number.POSITIVE_INFINITY;
          projectSprints.forEach((candidate, index) => {
            const reference = candidate.start != null ? candidate.start : (candidate.finish != null ? candidate.finish : nowMs);
            const distance = Math.abs(reference - nowMs);
            if (distance < closestDistance) {
              closestDistance = distance;
              closestIndex = index;
            }
          });
          currentIndex = closestIndex;
        }
        if (currentIndex > 0) {
          const path = projectSprints[currentIndex - 1].path;
          selected.push(path);
          sprintPhaseByPath.set(path, 'Prev');
        }
        const currentPath = projectSprints[currentIndex].path;
        selected.push(currentPath);
        sprintPhaseByPath.set(currentPath, 'Nu');
        if (currentIndex + 1 < projectSprints.length) {
          const nextPath = projectSprints[currentIndex + 1].path;
          selected.push(nextPath);
          sprintPhaseByPath.set(nextPath, 'Nästa');
        }
      });
      activeIterationPaths = [...new Set(selected)];
    } else {
      activeIterationPaths = sprintCandidates.slice(0, 3);
    }
    return { sprintCandidates, activeIterationPaths, sprintPhaseByPath };
  }

  function buildFocusHierarchyRows(epics, features, stories, groupMode, helpers) {
    const {
      workItemProject,
      roadmapValue,
      getMaconomyName,
      getParentId,
      buildGroupedHierarchyRows,
      isFeatureExpanded,
    } = helpers;
    const groupKey = epic => {
      if (groupMode === 'ao') return epic.fields['Custom.bc7657eb-88c5-4322-947f-73e86a65dc14'] || '–';
      if (groupMode === 'roadmap') return roadmapValue(epic, '–');
      if (groupMode === 'maconomy') {
        const code = epic.fields['Custom.Maconomy'] || '–';
        const name = getMaconomyName(code);
        return code === '–' ? '–' : (name ? `${code} – ${name}` : code);
      }
      return workItemProject(epic, '–') || '–';
    };
    const groups = [...new Set((epics || []).map(groupKey))]
      .sort((first, second) => first === '–' ? 1 : second === '–' ? -1 : first.localeCompare(second));
    const groupedRows = buildGroupedHierarchyRows(groups, epics, groupKey, features, stories, true);
    const showGroupHeaders = groupMode !== 'projekt' || groups.length > 1;
    const rows = showGroupHeaders ? groupedRows : groupedRows.filter(row => row.type !== 'group');
    (features || []).forEach(feature => {
      const parentId = getParentId(feature);
      if (parentId && (epics || []).some(epic => Number(epic.id) === Number(parentId))) return;
      rows.push({ type: 'feature', item: feature });
      if (isFeatureExpanded(feature.id)) {
        (stories || []).filter(story => Number(getParentId(story)) === Number(feature.id))
          .forEach(story => rows.push({ type: 'story', item: story }));
      }
    });
    return { groups, rows, showGroupHeaders };
  }

  function buildFocusIterationContext(options, helpers) {
    const { focusPath, focusPhase, displayColumnKeys, columnKeys, sprintPhaseByColumnKey } = options;
    const { getMeta, isBacklogPathKey, getProject, sprintPathIdentity } = helpers;
    const focusMeta = getMeta(focusPath);
    const focusIterPath = focusMeta.path || focusPath;
    const focusBaseName = String(focusMeta.name || String(focusIterPath || '').split('\\').pop() || '').trim().toLowerCase();
    const focusProject = String(focusMeta.project || String(focusIterPath || '').split('\\')[0] || '').trim().toLowerCase();
    const focusPathByProject = new Map();

    if (focusPhase) {
      (displayColumnKeys || []).forEach(key => {
        if ((sprintPhaseByColumnKey.get(key) || '') !== focusPhase) return;
        if (isBacklogPathKey(key) || key === '__unscheduled__') return;
        const meta = getMeta(key);
        const project = String(meta.project || String(key || '').split('\\')[0] || '').trim().toLowerCase();
        if (!project || focusPathByProject.has(project)) return;
        focusPathByProject.set(project, meta.path || key);
      });
    } else if (focusBaseName) {
      (columnKeys || []).forEach(key => {
        if (isBacklogPathKey(key) || key === '__unscheduled__') return;
        const meta = getMeta(key);
        const project = String(meta.project || String(key || '').split('\\')[0] || '').trim().toLowerCase();
        const name = String(meta.name || String(key || '').split('\\').pop() || '').trim().toLowerCase();
        if (!project || !name || name !== focusBaseName || focusPathByProject.has(project)) return;
        focusPathByProject.set(project, meta.path || key);
      });
      if (focusProject && focusIterPath && !focusPathByProject.has(focusProject)) {
        focusPathByProject.set(focusProject, focusIterPath);
      }
    }

    const focusIterPathForItem = item => {
      const project = String(getProject(item, '') || '').trim().toLowerCase();
      if (project && focusPathByProject.has(project)) return focusPathByProject.get(project);
      if (!project || project === focusProject) return focusIterPath;
      return '';
    };
    const focusIterIdentityForItem = item => {
      const path = String(focusIterPathForItem(item) || '').replace(/\//g, '\\').trim();
      return path ? sprintPathIdentity(path) : '';
    };

    return { focusIterPath, focusProject, focusPathByProject, focusIterPathForItem, focusIterIdentityForItem };
  }

  function buildGoalLinkedRows(rows, focusedGoalCards, features, stories, goalLinks, getParentId) {
    const epicIdsByGoal = new Map();
    const featureIdsByGoal = new Map();
    const storyIdsByGoal = new Map();
    const featureById = new Map((features || []).map(feature => [feature.id, feature]));

    (focusedGoalCards || []).forEach(goal => {
      epicIdsByGoal.set(goal.id, new Set());
      featureIdsByGoal.set(goal.id, new Set());
      storyIdsByGoal.set(goal.id, new Set());
    });

    (rows || []).forEach(row => {
      if (!row.item) return;
      const linkedGoalIds = goalLinks.get(row.item.id);
      if (!linkedGoalIds || !linkedGoalIds.size) return;

      linkedGoalIds.forEach(goalId => {
        if (!epicIdsByGoal.has(goalId)) return;
        if (row.type === 'epic') {
          epicIdsByGoal.get(goalId).add(row.item.id);
        } else if (row.type === 'feature') {
          featureIdsByGoal.get(goalId).add(row.item.id);
          const parentId = Number(getParentId(row.item) || 0);
          if (parentId) epicIdsByGoal.get(goalId).add(parentId);
        } else if (row.type === 'story') {
          storyIdsByGoal.get(goalId).add(row.item.id);
          const featureId = Number(getParentId(row.item) || 0);
          if (featureId) {
            featureIdsByGoal.get(goalId).add(featureId);
            const parentFeature = featureById.get(featureId);
            const epicId = Number(getParentId(parentFeature) || 0);
            if (epicId) epicIdsByGoal.get(goalId).add(epicId);
          }
        }
      });
    });

    (focusedGoalCards || []).forEach(goal => {
      const epicIds = epicIdsByGoal.get(goal.id);
      const featureIds = featureIdsByGoal.get(goal.id);
      const storyIds = storyIdsByGoal.get(goal.id);
      (features || []).forEach(feature => {
        const parentId = Number(getParentId(feature) || 0);
        if (parentId && epicIds.has(parentId)) featureIds.add(feature.id);
      });
      (stories || []).forEach(story => {
        const featureId = Number(getParentId(story) || 0);
        if (featureId && featureIds.has(featureId)) storyIds.add(story.id);
      });
    });

    const groupedSections = (focusedGoalCards || []).map(goal => {
      const epicIds = epicIdsByGoal.get(goal.id);
      const featureIds = featureIdsByGoal.get(goal.id);
      const storyIds = storyIdsByGoal.get(goal.id);
      const linkedRows = (rows || []).filter(row => {
        if (!row.item) return false;
        if (row.type === 'epic') return epicIds.has(row.item.id);
        if (row.type === 'feature') return featureIds.has(row.item.id);
        if (row.type === 'story') return storyIds.has(row.item.id);
        return false;
      });
      return { goal, rows: linkedRows };
    });

    const linkedItemIds = new Set();
    (focusedGoalCards || []).forEach(goal => {
      epicIdsByGoal.get(goal.id).forEach(id => linkedItemIds.add(id));
      featureIdsByGoal.get(goal.id).forEach(id => linkedItemIds.add(id));
      storyIdsByGoal.get(goal.id).forEach(id => linkedItemIds.add(id));
    });
    const unlinkedRows = (rows || []).filter(row => row.item && !linkedItemIds.has(row.item.id));
    return { groupedSections, unlinkedRows };
  }

  global.DevOpsSprintGoalsData = Object.freeze({ formatColumnDateText, buildGoalInput, groupGoalsByColumn, buildColumnModel, buildBoardModel, buildActiveSprintSelection, buildFocusHierarchyRows, buildFocusIterationContext, buildGoalLinkedRows });
})(window);
