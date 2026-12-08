(function initializeDevOpsItemsApiFetch(global) {
  async function fetchProjectItems(options, helpers) {
    const {
      selectedProjects,
      validProjects,
      projectTeams,
      workItemTypes,
      fields,
      organization,
    } = options;
    const { apiGet, apiPost, rememberTeamAreaPaths } = helpers;
    const queryTypes = [...new Set([...workItemTypes.map(type => type.key), 'Sprint goal', 'Sprint Goal'])];
    const typeList = queryTypes.map(type => `'${type}'`).join(', ');
    const items = [];
    const fetchWarnings = [];
    const idOrder = new Map();
    const projectNames = new Set((validProjects || []).map(project => String(project || '').trim()).filter(Boolean));

    for (const entry of selectedProjects) {
      const [project, team] = entry.includes('::') ? entry.split('::') : [entry, null];
      if (!project || (projectNames.size > 0 && !projectNames.has(project))) {
        fetchWarnings.push(`Ignorerade ogiltigt projektval: ${String(entry || '').slice(0, 60)}`);
        continue;
      }

      let areaFilter = '';
      if (team) {
        try {
          const projectMeta = (projectTeams || []).find(teamEntry => teamEntry.proj === project);
          const teamId = projectMeta?.teamIdByName?.[team] || '';
          const teamRefs = [team, teamId].filter((value, index, list) => value && list.indexOf(value) === index);
          for (const teamRef of teamRefs) {
            const teamFieldValuesUrl = `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/${encodeURIComponent(teamRef)}/_apis/work/teamsettings/teamfieldvalues?api-version=7.1`;
            const response = await apiGet(teamFieldValuesUrl);
            if (!response.ok) continue;
            const data = await response.json();
            const values = data.values || [];
            if (values.length > 0) {
              const areaPaths = values.map(value => String(value?.value || '').trim()).filter(Boolean);
              rememberTeamAreaPaths(project, team, areaPaths);
              const areaClauses = values.map(value => {
                const escapedValue = value.value.replace(/\\/g, '\\\\').replace(/'/g, "''");
                return `[System.AreaPath] UNDER '${escapedValue}'`;
              }).join(' OR ');
              areaFilter = `AND (${areaClauses})`;
              break;
            }
          }
        } catch (_) {
          // Unresolved team areas are skipped below to avoid widening the query.
        }
        if (!areaFilter) {
          fetchWarnings.push(`${project} / ${team}: kunde inte läsa teamets områden, hoppar över för att undvika projektomfång.`);
          continue;
        }
      }

      const wiqlUrl = `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_apis/wit/wiql?api-version=7.1`;
      const wiqlBody = {
        query: `SELECT [System.Id] FROM WorkItems
                WHERE [System.TeamProject] = '${project}'
                ${areaFilter}
                AND [System.WorkItemType] IN (${typeList})
                ORDER BY [Microsoft.VSTS.Common.StackRank] ASC,
                         [Microsoft.VSTS.Common.BacklogPriority] ASC`,
      };
      const wiqlResponse = await apiPost(wiqlUrl, wiqlBody);
      if (!wiqlResponse.ok) throw new Error(`WIQL (${project}) ${wiqlResponse.status}: ${wiqlResponse.statusText}`);
      const wiqlData = await wiqlResponse.json();
      const ids = (wiqlData.workItems || []).map(item => item.id);
      if (team && ids.length === 0) fetchWarnings.push(`${project} / ${team}: inga work items hittades inom teamets område.`);
      ids.forEach(id => { if (!idOrder.has(id)) idOrder.set(id, idOrder.size); });

      for (let index = 0; index < ids.length; index += 200) {
        const batch = ids.slice(index, index + 200);
        const batchUrl = `https://dev.azure.com/${organization}/_apis/wit/workitemsbatch?api-version=7.1`;
        let response = await apiPost(batchUrl, { ids: batch, fields });
        if (response.status === 400) {
          const areaOfOperationField = 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14';
          const priorityFields = ['Custom.Prioritylevel', 'Custom.PriorityLevel'];
          const knownCustomFields = [areaOfOperationField, ...priorityFields, 'Custom.Typ', 'Custom.Tshirt', 'Custom.Roadmap', 'Custom.Milestone', 'Custom.SuperEpic', 'Custom.Maconomy', 'Custom.RiskreductionOpportunityEnablement', 'Custom.Reach', 'Custom.Confidence', 'Custom.valueTimeSaveInt', 'Custom.valueTimeSaveText', 'Custom.Targetapps', 'Custom.Team', 'Custom.InfoType'];
          const fieldsWithKnownCustom = fields.filter(field => !field.startsWith('Custom.') || knownCustomFields.includes(field));
          response = await apiPost(batchUrl, { ids: batch, fields: fieldsWithKnownCustom });
          if (response.status === 400) {
            const fieldsWithAreaOfOperation = fields.filter(field => !field.startsWith('Custom.') || field === areaOfOperationField);
            response = await apiPost(batchUrl, { ids: batch, fields: fieldsWithAreaOfOperation });
          }
          if (response.status === 400) {
            const systemFieldsOnly = fields.filter(field => !field.startsWith('Custom.'));
            response = await apiPost(batchUrl, { ids: batch, fields: systemFieldsOnly });
          }
        }
        if (!response.ok) throw new Error(`Batch ${response.status}: ${response.statusText}`);
        const batchData = await response.json();
        items.push(...(batchData.value || []));
      }
    }

    items.sort((first, second) => (idOrder.get(first.id) ?? 9999) - (idOrder.get(second.id) ?? 9999));
    return { items, fetchWarnings };
  }

  async function fetchIterationCatalog(options, helpers) {
    const { selectedProjects, items, organization } = options;
    const { apiGet, getSelectedTeamsForProject, getTeamIterationCatalog, normalizeIterationApiPath, getWorkItemProject } = helpers;
    const catalog = [];
    const seenIterationPaths = new Set();
    const uniqueProjects = [...new Set([...selectedProjects].map(entry => entry.includes('::') ? entry.split('::')[0] : entry))];

    for (const project of uniqueProjects) {
      try {
        const selectedTeams = getSelectedTeamsForProject(project);
        const projectSelectedOnly = [...selectedProjects].some(entry => String(entry || '').trim() === project);
        if (projectSelectedOnly || selectedTeams.length === 0) {
          const iterationsUrl = `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_apis/wit/classificationnodes/iterations?$depth=10&api-version=7.1`;
          const response = await apiGet(iterationsUrl);
          if (response.ok) {
            const data = await response.json();
            const walk = node => {
              const children = node.children || [];
              const attributes = node.attributes || {};
              const rawPath = String(node.path || '').replace(/^\+/, '').trim();
              const fullPath = rawPath || '';
              const isContainer = /\\Iteration$/i.test(fullPath) || /^Iteration$/i.test(fullPath) || /^Iterations$/i.test(fullPath);
              const hasDates = !!(attributes.startDate || attributes.finishDate);
              const isLeaf = children.length === 0;
              const isCandidate = !isContainer && fullPath && (isLeaf || hasDates);
              const normalizedPath = normalizeIterationApiPath(fullPath);
              if (isCandidate && !seenIterationPaths.has(normalizedPath)) {
                seenIterationPaths.add(normalizedPath);
                catalog.push({
                  project,
                  path: normalizedPath,
                  name: node.name || fullPath.split('\\').pop() || fullPath,
                  startDate: attributes.startDate || '',
                  finishDate: attributes.finishDate || '',
                });
              }
              children.forEach(walk);
            };
            walk(data);
          }
        }

        for (const team of selectedTeams) {
          const entries = await getTeamIterationCatalog(project, team);
          entries.forEach(entry => {
            const path = String(entry?.path || '').trim();
            if (!path || seenIterationPaths.has(path)) return;
            seenIterationPaths.add(path);
            catalog.push(entry);
          });
        }
      } catch (_) {
        // Ignore catalog errors for a project; loaded goals still supply fallback paths.
      }
    }

    const itemIterationPaths = new Set();
    (items || []).forEach(item => {
      const path = String(item?.fields?.['System.IterationPath'] || '').trim();
      if (path) itemIterationPaths.add(path);
    });
    itemIterationPaths.forEach(path => {
      if (catalog.some(entry => entry.path === path)) return;
      const matchingItem = (items || []).find(item => String(item?.fields?.['System.IterationPath'] || '').trim() === path);
      catalog.push({
        project: matchingItem ? getWorkItemProject(matchingItem, '') : '',
        path,
        name: path.split('\\').pop() || path,
        startDate: '',
        finishDate: '',
      });
    });
    return catalog;
  }

  async function fetchParentItems(items, helpers) {
    const allItemIds = new Set((items || []).map(item => item.id));
    const featureParentIds = [...new Set(
      helpers.getFeatureItems(items)
        .filter(item => item.fields['System.Parent'])
        .map(item => item.fields['System.Parent'])
        .filter(id => !allItemIds.has(id))
    )];
    const storyParentIds = [...new Set(
      helpers.getStoryItems(items)
        .filter(item => item.fields['System.Parent'])
        .map(item => item.fields['System.Parent'])
        .filter(id => !allItemIds.has(id))
    )];
    const parentIds = [...new Set([...featureParentIds, ...storyParentIds])];
    const fetchedParents = [];

    for (let index = 0; index < parentIds.length; index += 200) {
      const batch = parentIds.slice(index, index + 200);
      const batchUrl = `https://dev.azure.com/${helpers.organization}/_apis/wit/workitemsbatch?api-version=7.1`;
      const response = await helpers.apiPost(batchUrl, {
        ids: batch,
        fields: ['System.Id', 'System.Title', 'System.WorkItemType', 'System.TeamProject', 'System.AreaPath', 'Custom.bc7657eb-88c5-4322-947f-73e86a65dc14'],
      });
      if (!response.ok) continue;
      const data = await response.json();
      fetchedParents.push(...(data.value || []));
    }
    return fetchedParents;
  }

  global.DevOpsItemsApiFetch = Object.freeze({ fetchProjectItems, fetchIterationCatalog, fetchParentItems });
})(window);
