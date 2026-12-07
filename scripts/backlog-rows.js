(function initializeDevOpsBacklogRows(global) {
  // Row models for the backlog table and the hierarchy lists. Rows are { item, rowClass, ... }
  // (table) or { type, item | label } (hierarchy lists). Items keep the order they arrived in
  // (StackRank order from the API).
  const domain = global.DevOpsDomain;
  const NO_VALUE = '–';
  const AFFARSOM_FIELD = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
  const ROADMAP_ORDER = Object.freeze(['Now', 'Next', 'Later', 'Finishing', 'Continous', 'Completed']);
  const HIERARCHY_TYPES = Object.freeze(['Epic', 'Feature', 'User Story']);

  function rowClassFor(item) {
    if (domain.isWorkItemType(item, 'Epic')) return 'epic-row';
    if (domain.isWorkItemType(item, 'Feature')) return 'feature-row';
    if (domain.isWorkItemType(item, 'User Story')) return 'story-row';
    return '';
  }

  function groupBy(items, keyOf) {
    const groups = {};
    items.forEach(item => {
      const key = keyOf(item);
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    });
    return groups;
  }

  function pushGrouped(map, key, item) {
    if (!map[key]) map[key] = [];
    map[key].push(item);
  }

  // Default grouping: per project (alphabetical), then epics with their features and stories,
  // followed by features without an epic, stories without a parent, and other types.
  // helpers: { getProject(item, fallback), isEpicExpanded(id), isFeatureExpanded(id),
  //            isKnownEpic(id), isKnownFeature(id) } — "known" covers parents outside the filter.
  // Intentional: a feature whose epic is known but filtered out (e.g. closed or hidden) is not
  // shown at all, and neither is a story whose feature is filtered out. They are not listed as
  // orphans — what sits under a hidden parent stays hidden. (Decided by the product owner.)
  function byProject(filtered, helpers) {
    const byProj = groupBy(filtered, item => helpers.getProject(item, 'Okänt'));
    const rows = [];

    Object.keys(byProj).sort().forEach(proj => {
      const projectItems = byProj[proj];
      const epics = projectItems.filter(i => domain.isWorkItemType(i, 'Epic'));
      const features = projectItems.filter(i => domain.isWorkItemType(i, 'Feature'));
      const stories = projectItems.filter(i => domain.isWorkItemType(i, 'User Story'));
      const others = projectItems.filter(i => !HIERARCHY_TYPES.includes(i.fields['System.WorkItemType']));
      const epicIds = new Set(epics.map(e => e.id));
      const featureIds = new Set(features.map(f => f.id));
      const isEpicParent = pid => pid && (epicIds.has(pid) || helpers.isKnownEpic(pid));
      const isFeatureParent = pid => pid && (featureIds.has(pid) || helpers.isKnownFeature(pid));

      const featuresByEpic = {};
      const orphanFeatures = [];
      features.forEach(f => {
        const pid = domain.workItemParentId(f);
        if (isEpicParent(pid)) pushGrouped(featuresByEpic, pid, f);
        else orphanFeatures.push(f);
      });

      const storiesByFeature = {};
      const storiesByEpic = {};
      const orphanStories = [];
      stories.forEach(s => {
        const pid = domain.workItemParentId(s);
        if (isFeatureParent(pid)) pushGrouped(storiesByFeature, pid, s);
        else if (isEpicParent(pid)) pushGrouped(storiesByEpic, pid, s);
        else orphanStories.push(s);
      });

      const pushStories = (list, rowClass) => (list || []).forEach(story => rows.push({ item: story, rowClass }));
      rows.push({ item: null, rowClass: 'project-row', projectName: proj, groupKey: proj });

      epics.forEach(epic => {
        rows.push({ item: epic, rowClass: 'epic-row' });
        if (!helpers.isEpicExpanded(epic.id)) return;
        (featuresByEpic[epic.id] || []).forEach(feat => {
          rows.push({ item: feat, rowClass: 'feature-row' });
          if (helpers.isFeatureExpanded(feat.id)) pushStories(storiesByFeature[feat.id], 'story-row');
        });
        pushStories(storiesByEpic[epic.id], 'story-row');
      });

      if (orphanFeatures.length) {
        rows.push({ item: null, rowClass: 'separator-row' });
        orphanFeatures.forEach(feat => {
          rows.push({ item: feat, rowClass: '' });
          if (helpers.isFeatureExpanded(feat.id)) pushStories(storiesByFeature[feat.id], 'story-row');
        });
      }
      if (orphanStories.length) {
        rows.push({ item: null, rowClass: 'separator-row' });
        pushStories(orphanStories, '');
      }
      if (others.length) {
        rows.push({ item: null, rowClass: 'separator-row' });
        others.forEach(item => rows.push({ item, rowClass: '' }));
      }
    });
    return rows;
  }

  // Flat list grouped by a value; the "–" group (no value) always comes last.
  function byValue(filtered, keyOf, compareKeys, header) {
    const groups = groupBy(filtered, keyOf);
    const rows = [];
    Object.keys(groups)
      .sort((a, b) => (a === NO_VALUE ? 1 : b === NO_VALUE ? -1 : compareKeys(a, b)))
      .forEach(key => {
        const { projectName, ...extra } = header(key);
        rows.push({ item: null, rowClass: 'project-row', projectName, groupKey: key, ...extra });
        groups[key].forEach(item => rows.push({ item, rowClass: rowClassFor(item) }));
      });
    return rows;
  }

  function byAffarsomrade(filtered) {
    return byValue(filtered, item => item.fields[AFFARSOM_FIELD] || NO_VALUE, (a, b) => a.localeCompare(b),
      key => ({ projectName: key, isAOHeader: true }));
  }

  // Roadmap groups in workflow order (Now, Next, Later, ...), unknown values alphabetically after.
  function byRoadmap(filtered, roadmapValue) {
    const compare = (a, b) => {
      const ai = ROADMAP_ORDER.indexOf(a);
      const bi = ROADMAP_ORDER.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    };
    return byValue(filtered, item => roadmapValue(item, NO_VALUE), compare,
      key => ({ projectName: key === NO_VALUE ? '(inget roadmap-värde)' : key, roadmapKey: key }));
  }

  function byMaconomy(filtered, maconomyName) {
    return byValue(filtered, item => item.fields['Custom.Maconomy'] || NO_VALUE, (a, b) => a.localeCompare(b), key => {
      if (key === NO_VALUE) return { projectName: '(inget Maconomy-värde)' };
      const name = maconomyName(key);
      return { projectName: name ? `${key} – ${name}` : key };
    });
  }

  // Hierarchy list rows: a group header per group, then its epics with expanded features and
  // (optionally) stories. helpers: { getParentId, isEpicExpanded, isFeatureExpanded }
  function groupedHierarchyRows(groups, epics, groupKey, features, stories, includeStories, helpers) {
    const featuresByEpic = {};
    const storiesByFeature = {};
    features.forEach(ft => {
      const pid = helpers.getParentId(ft);
      if (pid) pushGrouped(featuresByEpic, pid, ft);
    });
    stories.forEach(story => {
      const pid = helpers.getParentId(story);
      if (pid) pushGrouped(storiesByFeature, pid, story);
    });

    const rows = [];
    groups.forEach(group => {
      rows.push({ type: 'group', label: group });
      epics.filter(ep => groupKey(ep) === group).forEach(ep => {
        rows.push({ type: 'epic', item: ep });
        if (!helpers.isEpicExpanded(ep.id)) return;
        (featuresByEpic[ep.id] || []).forEach(ft => {
          rows.push({ type: 'feature', item: ft });
          if (includeStories && helpers.isFeatureExpanded(ft.id)) {
            (storiesByFeature[ft.id] || []).forEach(story => rows.push({ type: 'story', item: story }));
          }
        });
      });
    });
    return rows;
  }

  const HIERARCHY_ROW_META = Object.freeze({
    story: Object.freeze({ indent: 'padding-left:44px;', dot: '·', dotColor: 'var(--story-color)', titleColor: 'var(--story-color)', titleWeight: '400', titleSize: '0.8rem' }),
    feature: Object.freeze({ indent: 'padding-left:24px;', dot: '◦', dotColor: 'var(--feature-color)', titleColor: 'var(--feature-color)', titleWeight: '500', titleSize: '0.86rem' }),
    epic: Object.freeze({ indent: '', dot: '◆', dotColor: 'var(--epic-color)', titleColor: 'var(--epic-color)', titleWeight: '600', titleSize: '0.86rem' }),
  });

  // Indent, bullet and title style per hierarchy level (anything else is styled as an epic).
  function hierarchyRowMeta(type) {
    return { ...(type === 'story' || type === 'feature' ? HIERARCHY_ROW_META[type] : HIERARCHY_ROW_META.epic) };
  }

  global.DevOpsBacklogRows = Object.freeze({
    ROADMAP_ORDER,
    rowClassFor,
    byProject,
    byAffarsomrade,
    byRoadmap,
    byMaconomy,
    groupedHierarchyRows,
    hierarchyRowMeta,
  });
})(window);
