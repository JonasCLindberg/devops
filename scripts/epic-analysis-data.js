(function initializeDevOpsEpicAnalysisData(global) {
  const domain = global.DevOpsDomain;
  const DAY_MS = 86400000;
  const STALE_DAYS = 14;
  const DEFAULT_TYPES = Object.freeze({
    epic: 'Epic',
    feature: 'Feature',
    story: 'User Story',
    bug: 'Bug',
  });

  function resolveTypes(types) {
    return { ...DEFAULT_TYPES, ...(types || {}) };
  }

  function collectDescendants(items, rootId) {
    const childrenByParent = new Map();
    for (const item of items || []) {
      const parentId = Number(domain.workItemParentId(item) || 0);
      if (!parentId) continue;
      if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
      childrenByParent.get(parentId).push(item);
    }

    const collected = [];
    const seen = new Set([Number(rootId)]);
    const queue = [Number(rootId)];

    while (queue.length) {
      const parentId = queue.shift();
      const children = childrenByParent.get(parentId) || [];
      for (const child of children) {
        const childId = Number(child?.id || 0);
        if (!childId || seen.has(childId)) continue;
        seen.add(childId);
        collected.push(child);
        queue.push(childId);
      }
    }

    return collected;
  }

  function isDoneState(item, excludedStates) {
    const state = domain.workItemStateLower(item);
    if (!state) return false;
    return (excludedStates || []).some(ex => state.includes(ex));
  }

  function isBlockedState(item) {
    return /block|imped|wip|hold/.test(domain.workItemStateLower(item));
  }

  function hasAssignee(item) {
    const assignee = item?.fields?.['System.AssignedTo'];
    if (!assignee) return false;
    if (typeof assignee === 'object') {
      return Boolean(String(assignee.displayName || assignee.name || assignee.uniqueName || '').trim());
    }
    return Boolean(String(assignee).trim());
  }

  function changedDaysAgo(item, nowMs = Date.now()) {
    const changed = item?.fields?.['System.ChangedDate'] || item?.fields?.['System.CreatedDate'];
    const time = changed ? new Date(changed).getTime() : NaN;
    if (!Number.isFinite(time)) return null;
    return Math.max(0, Math.floor((nowMs - time) / DAY_MS));
  }

  function countByType(items) {
    const counts = new Map();
    for (const item of items || []) {
      const type = String(item?.fields?.['System.WorkItemType'] || 'Okänd').trim() || 'Okänd';
      counts.set(type, (counts.get(type) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], 'sv-SE', { sensitivity: 'base' }));
  }

  function riskLines({ blocked, missingAssignee, missingSprint, stale, open }) {
    const lines = [];
    if (blocked) lines.push(`${blocked} blockerade eller pausade tickets behöver hanteras.`);
    if (missingAssignee) lines.push(`${missingAssignee} tickets saknar assignee.`);
    if (missingSprint) lines.push(`${missingSprint} tickets saknar sprint.`);
    if (stale) lines.push(`${stale} tickets har inte ändrats på minst ${STALE_DAYS} dagar.`);
    if (!lines.length && open) lines.push('Inga tydliga riskmönster hittades, men det finns fortfarande öppet arbete kvar.');
    if (!lines.length) lines.push('Epicen ser stängd eller nära stängd ut utifrån nuvarande data.');
    return lines;
  }

  function nextStepLines({ blocked, missingAssignee, missingSprint, stale, open }) {
    const lines = [];
    if (blocked) lines.push('Rensa blockerare först och uppdatera status på de tickets som väntar.');
    if (missingAssignee) lines.push('Sätt assignee på osäkerägda tickets för att göra ägarskap tydligt.');
    if (missingSprint) lines.push('Placera oplanerade tickets i rätt sprint om de ska levereras nu.');
    if (stale) lines.push('Gå igenom tickets som inte uppdaterats på ett tag och avgör om de är färdiga, väntande eller blockerade.');
    if (!lines.length && open) lines.push('Fortsätt stänga återstående arbete och verifiera att allt under epicen är på rätt plats.');
    if (!lines.length) lines.push('Inget uppenbart kvarstående arbete hittades i den här epicen.');
    return lines;
  }

  function buildAnalysis(epic, items, { excludedStates = [], nowMs = Date.now(), types } = {}) {
    const t = resolveTypes(types);
    const children = collectDescendants(items, epic.id);
    const isDone = item => isDoneState(item, excludedStates);
    const openItems = children.filter(item => !isDone(item));
    const doneCount = children.length - openItems.length;
    const counts = {
      blocked: children.filter(isBlockedState).length,
      missingAssignee: children.filter(item => !hasAssignee(item)).length,
      missingSprint: children.filter(item => !String(item?.fields?.['System.IterationPath'] || '').trim()).length,
      stale: children.filter(item => {
        const days = changedDaysAgo(item, nowMs);
        return days != null && days >= STALE_DAYS && !isDone(item);
      }).length,
      open: openItems.length,
    };
    const openOfType = typeName => openItems.filter(item => domain.isWorkItemType(item, typeName)).length;
    const typeCounts = countByType(children);

    return {
      epicId: epic.id,
      title: String(epic.fields?.['System.Title'] || '').trim(),
      totalChildren: children.length,
      doneCount,
      openCount: counts.open,
      completionPct: children.length ? Math.round((doneCount / children.length) * 100) : 0,
      blockedCount: counts.blocked,
      missingSprintCount: counts.missingSprint,
      missingAssigneeCount: counts.missingAssignee,
      staleCount: counts.stale,
      typeCounts,
      nonEpicTypeCounts: typeCounts.filter(([type]) => type !== t.epic),
      openFeatureCount: openOfType(t.feature),
      openStoryCount: openOfType(t.story),
      openBugCount: openOfType(t.bug),
      riskLines: riskLines(counts),
      nextStepLines: nextStepLines(counts),
    };
  }

  function featuresOf(items, epicId, t) {
    return (items || []).filter(item =>
      domain.workItemType(item) === t.feature && domain.workItemParentId(item) === epicId);
  }

  function storiesAndBugsOf(items, featureId, t) {
    return (items || []).filter(item => {
      const type = domain.workItemType(item);
      return (type === t.story || type === t.bug) && domain.workItemParentId(item) === featureId;
    });
  }

  function buildHierarchy(epic, items, { priorityOf = () => '', types } = {}) {
    if (!epic) return null;
    const t = resolveTypes(types);

    const remainingWork = item => {
      const remaining = item?.fields?.['Microsoft.VSTS.Scheduling.RemainingWork'];
      return remaining === null || remaining === undefined ? '–' : String(remaining);
    };

    const buildNode = (item, level) => ({
      id: item.id,
      title: String(item.fields?.['System.Title'] || '').trim() || '–',
      type: domain.workItemType(item),
      status: String(item.fields?.['System.State'] || '–').trim(),
      prio: priorityOf(item),
      workRemaining: remainingWork(item),
      level,
      children: [],
    });

    const epicNode = buildNode(epic, 0);
    for (const feature of featuresOf(items, epic.id, t)) {
      const featureNode = buildNode(feature, 1);
      for (const story of storiesAndBugsOf(items, feature.id, t)) {
        featureNode.children.push(buildNode(story, 2));
      }
      epicNode.children.push(featureNode);
    }
    return epicNode;
  }

  function flattenHierarchyForPdf(node, rows = [], level = 0) {
    if (level > 0) {
      rows.push({
        title: node.title,
        type: node.type,
        displayTitle: `${level > 1 ? '     ' : ''}${level === 1 ? String(node.title || '').toUpperCase() : node.title}`,
        status: node.status,
        prio: node.prio,
        workRemaining: node.workRemaining,
        level,
      });
    }
    node.children.forEach(child => flattenHierarchyForPdf(child, rows, level + 1));
    return rows;
  }

  function pdfRowTextColor(status) {
    const normalized = String(status || '').trim().toLowerCase();
    if (normalized === 'in progress' || normalized === 'ready for test') return [36, 99, 235];
    if (normalized === 'ready for deploy to production' || normalized === 'in production' || normalized === 'completed') return [22, 163, 74];
    return [0, 0, 0];
  }

  const EXCEL_HEADERS = Object.freeze(['Ticket ID', 'Titel', 'Typ', 'Status', 'Parent Feature', 'Prio', 'Återstående', 'Beskrivning']);
  const EXCEL_COLUMN_WIDTHS = Object.freeze([12, 60, 14, 26, 40, 12, 14, 80]);

  function buildExcelRows(epicId, items, { priorityOf = () => '', plainText = value => String(value || ''), types } = {}) {
    const t = resolveTypes(types);
    const row = (item, parentFeature) => ({
      'Ticket ID': Number(item?.id || 0),
      Titel: String(item.fields?.['System.Title'] || '').trim(),
      Typ: domain.workItemType(item),
      Status: domain.workItemState(item),
      'Parent Feature': parentFeature,
      Prio: priorityOf(item),
      Återstående: item.fields?.['Microsoft.VSTS.Scheduling.RemainingWork'] ?? '',
      Beskrivning: plainText(item.fields?.['System.Description'] || ''),
    });

    const rows = [];
    for (const feature of featuresOf(items, epicId, t)) {
      const stories = storiesAndBugsOf(items, feature.id, t);
      if (!stories.length) {
        rows.push(row(feature, ''));
      } else {
        const featureTitle = String(feature.fields?.['System.Title'] || '').trim();
        stories.forEach(story => rows.push(row(story, featureTitle)));
      }
    }
    return rows;
  }

  function exportFileName(epicId, epicTitle, extension, date = new Date()) {
    return `Epic_${epicId}_${String(epicTitle || '').replace(/[^a-zA-Z0-9]/g, '_')}_${date.toISOString().slice(0, 10)}.${extension}`;
  }

  global.DevOpsEpicAnalysisData = Object.freeze({
    collectDescendants,
    isDoneState,
    isBlockedState,
    hasAssignee,
    changedDaysAgo,
    countByType,
    buildAnalysis,
    buildHierarchy,
    flattenHierarchyForPdf,
    pdfRowTextColor,
    buildExcelRows,
    exportFileName,
    EXCEL_HEADERS,
    EXCEL_COLUMN_WIDTHS,
  });
})(window);
