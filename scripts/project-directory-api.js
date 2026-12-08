(function initializeDevOpsProjectDirectoryApi(global) {
  async function fetchProjectTeams(project, options) {
    const { organization, apiGet } = options;
    const teams = [];
    let continuationToken = '';

    do {
      const url = `https://dev.azure.com/${organization}/_apis/projects/${encodeURIComponent(project)}/teams?api-version=7.1&$top=100${continuationToken ? `&continuationToken=${encodeURIComponent(continuationToken)}` : ''}`;
      const response = await apiGet(url);
      if (!response.ok) throw new Error(`Teams (${project}) ${response.status}: ${response.statusText}`);
      const data = await response.json();
      teams.push(...(data.value || []));
      continuationToken = response.headers.get('x-ms-continuationtoken') || '';
    } while (continuationToken);

    return teams;
  }

  async function fetchFavoriteWorkItemsForProject(project, options) {
    const { organization, apiPost, workItemType, fieldRefs, favoriteFieldToKeys, parseApiErrorText } = options;
    const escapedProject = String(project || '').replace(/'/g, "''");
    const wiqlUrl = `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_apis/wit/wiql?api-version=7.1`;
    const wiTypeClause = `'${String(workItemType || '').replace(/'/g, "''")}'`;
    const query = `SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = '${escapedProject}' AND [System.WorkItemType] IN (${wiTypeClause}) ORDER BY [System.ChangedDate] DESC`;
    const wiqlResponse = await apiPost(wiqlUrl, { query });
    if (!wiqlResponse.ok) {
      const text = await wiqlResponse.text().catch(() => '');
      throw new Error(parseApiErrorText(text, `WIQL ${project} ${wiqlResponse.status}`));
    }
    const wiqlData = await wiqlResponse.json();
    const ids = (wiqlData.workItems || []).map(item => Number(item.id)).filter(Number.isFinite);
    if (!ids.length) return [];

    const fields = ['System.Id', 'System.Title', ...[...new Set(fieldRefs)]];
    const batchUrl = `https://dev.azure.com/${organization}/_apis/wit/workitemsbatch?api-version=7.1`;
    const batchValues = [];
    for (let index = 0; index < ids.length; index += 200) {
      const idChunk = ids.slice(index, index + 200);
      let batchResponse = await apiPost(batchUrl, { ids: idChunk, fields });

      if (batchResponse.status === 400) {
        for (const ref of fieldRefs) {
          batchResponse = await apiPost(batchUrl, { ids: idChunk, fields: ['System.Id', 'System.Title', ref] });
          if (batchResponse.ok) break;
        }
      }

      if (batchResponse.status === 400) {
        batchResponse = await apiPost(batchUrl, { ids: idChunk, fields: ['System.Id', 'System.Title'] });
      }

      if (!batchResponse.ok) {
        const text = await batchResponse.text().catch(() => '');
        throw new Error(parseApiErrorText(text, `Batch ${project} ${batchResponse.status}`));
      }

      const batchData = await batchResponse.json();
      batchValues.push(...(batchData.value || []));
    }

    return batchValues.map(item => {
      const wiId = Number(item?.id);
      if (!Number.isFinite(wiId)) return null;
      const title = String(item?.fields?.['System.Title'] || `Team ${wiId}`).trim();
      const fieldValue = fieldRefs
        .map(ref => item?.fields?.[ref])
        .find(value => value != null && String(value).trim() !== '');
      return {
        id: `wi_${wiId}`,
        name: title || `Team ${wiId}`,
        keys: favoriteFieldToKeys(fieldValue),
        wiId,
        wiProject: project,
      };
    }).filter(Boolean);
  }

  async function fetchProjectNames(options) {
    const { organization, apiGet } = options;
    const projects = [];
    let continuationToken = '';

    do {
      const url = `https://dev.azure.com/${organization}/_apis/projects?api-version=7.1&$top=200${continuationToken ? `&continuationToken=${encodeURIComponent(continuationToken)}` : ''}`;
      const response = await apiGet(url);
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        const hint = body ? ` ${body.slice(0, 120).replace(/\s+/g, ' ').trim()}` : '';
        throw new Error(`HTTP ${response.status}: ${response.statusText}.${hint}`);
      }
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        const body = await response.text().catch(() => '');
        const sample = body ? body.slice(0, 120).replace(/\s+/g, ' ').trim() : '';
        throw new Error(`Oväntat API-svar (inte JSON). Kontrollera PAT/behörighet.${sample ? ` Svar: ${sample}` : ''}`);
      }

      const data = await response.json();
      projects.push(...(data.value || []).map(project => project.name).filter(Boolean));
      continuationToken = response.headers.get('x-ms-continuationtoken') || '';
    } while (continuationToken);

    return [...new Set(projects)].sort((a, b) => a.localeCompare(b));
  }

  global.DevOpsProjectDirectoryApi = Object.freeze({ fetchProjectTeams, fetchFavoriteWorkItemsForProject, fetchProjectNames });
})(window);