(function initializeDevOpsGitDataFetch(global) {
  async function fetchRepositories(projectNames, organization, readJson) {
    const errors = [];
    const repositories = [];
    await Promise.all(projectNames.map(async project => {
      try {
        const url = `https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_apis/git/repositories?api-version=7.1`;
        const data = await readJson(url, `${project} repositories`);
        const projectRepositories = Array.isArray(data?.value) ? data.value : [];
        if (!projectRepositories.length) errors.push(`${project}: inga Git-repon returnerades`);
        projectRepositories.forEach(repository => repositories.push({ project, repository }));
      } catch (error) {
        errors.push(String(error?.message || error));
      }
    }));
    return { repositories, errors };
  }

  async function fetchCommits(projectNames, from, to, helpers) {
    const { repositories, errors } = await fetchRepositories(projectNames, helpers.organization, helpers.readJson);
    let repoIndex = 0;
    const commits = new Map();
    await Promise.all(Array.from({ length: Math.min(6, repositories.length) }, async () => {
      while (repoIndex < repositories.length) {
        const index = repoIndex++;
        const { project, repository } = repositories[index];
        let skip = 0;
        try {
          for (let pageIndex = 0; pageIndex < 100; pageIndex += 1) {
            const query = new URLSearchParams({
              'searchCriteria.fromDate': from.toISOString(),
              'searchCriteria.toDate': to.toISOString(),
              'searchCriteria.includeWorkItems': 'true',
              '$top': '1000',
              '$skip': String(skip),
              'api-version': '7.1',
            });
            const url = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(project)}/_apis/git/repositories/${encodeURIComponent(repository.id)}/commits?${query}`;
            const data = await helpers.readRepositoryJson(url, project, `${project}/${repository?.name || 'repo'} commits`);
            const page = Array.isArray(data?.value) ? data.value : [];
            page.forEach(commit => {
              const commitId = String(commit?.commitId || '').trim();
              if (!commitId) return;
              commits.set(`${repository.id}::${commitId}`, { project, repository, commit });
            });
            if (page.length < 1000) break;
            skip += page.length;
          }
        } catch (error) {
          errors.push(String(error?.message || error));
        }
      }
    }));
    const rows = [...commits.values()].sort((first, second) => {
      const firstDate = Date.parse(first.commit?.author?.date || first.commit?.committer?.date || '') || 0;
      const secondDate = Date.parse(second.commit?.author?.date || second.commit?.committer?.date || '') || 0;
      return secondDate - firstDate;
    });
    return { rows, errors, repositoryCount: repositories.length, repositories };
  }

  async function fetchPullRequests(projectNames, from, to, helpers) {
    const { repositories, errors } = await fetchRepositories(projectNames, helpers.organization, helpers.readJson);
    let repoIndex = 0;
    const pullRequests = [];
    await Promise.all(Array.from({ length: Math.min(6, repositories.length) }, async () => {
      while (repoIndex < repositories.length) {
        const index = repoIndex++;
        const { project, repository } = repositories[index];
        let skip = 0;
        try {
          for (let pageIndex = 0; pageIndex < 100; pageIndex += 1) {
            const query = new URLSearchParams({
              'searchCriteria.status': 'all',
              '$top': '1000',
              '$skip': String(skip),
              'api-version': '7.1',
            });
            const url = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(project)}/_apis/git/repositories/${encodeURIComponent(repository.id)}/pullrequests?${query}`;
            const data = await helpers.readRepositoryJson(url, project, `${project}/${repository?.name || 'repo'} pull requests`);
            const page = Array.isArray(data?.value) ? data.value : [];
            page.forEach(pullRequest => {
              const createdTs = Date.parse(pullRequest?.creationDate || '');
              if (!Number.isFinite(createdTs) || createdTs < from.getTime() || createdTs > to.getTime()) return;
              pullRequests.push({ project, repository, pullRequest, createdTs });
            });
            if (page.length < 1000) break;
            skip += page.length;
          }
        } catch (error) {
          errors.push(String(error?.message || error));
        }
      }
    }));

    let prIndex = 0;
    await Promise.all(Array.from({ length: Math.min(8, pullRequests.length) }, async () => {
      while (prIndex < pullRequests.length) {
        const index = prIndex++;
        const entry = pullRequests[index];
        try {
          const url = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(entry.project)}/_apis/git/repositories/${encodeURIComponent(entry.repository.id)}/pullRequests/${entry.pullRequest.pullRequestId}/workitems?api-version=7.1-preview.1`;
          const data = await helpers.readRepositoryJson(url, entry.project, `${entry.project} PR ${entry.pullRequest?.pullRequestId || ''} work items`);
          entry.workItemIds = (data?.value || []).map(reference => {
            const id = Number(reference?.id || String(reference?.url || '').match(/workItems\/(\d+)/i)?.[1] || 0);
            return id || 0;
          }).filter(Boolean);
        } catch (error) {
          entry.workItemIds = [];
          errors.push(String(error?.message || error));
        }
      }
    }));
    pullRequests.sort((first, second) => second.createdTs - first.createdTs);
    return { rows: pullRequests, errors, repositoryCount: repositories.length, repositories };
  }

  global.DevOpsGitDataFetch = Object.freeze({ fetchCommits, fetchPullRequests });
})(window);