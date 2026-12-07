(function initializeDevOpsGitStatsTable(global) {
  function buildTableData(commits, pullRequests, from, to, repositories, metric, hideInactive, buildWeeks) {
    const weeks = buildWeeks(from, to);
    const projectsAndRepos = new Map();
    const peopleByName = new Map();
    const ensureRepository = entry => {
      const repositoryId = String(entry.repository?.id || entry.repository?.name || '');
      const key = `${entry.project}::${repositoryId}`;
      if (!projectsAndRepos.has(key)) {
        projectsAndRepos.set(key, {
          project: String(entry.project || ''),
          repository: String(entry.repository?.name || '–'),
          weeks: weeks.map(week => ({ week, commitCount: 0, pullRequestCount: 0, commitAuthors: new Set(), pullRequestAuthors: new Set() })),
        });
      }
      return projectsAndRepos.get(key);
    };
    (repositories || []).forEach(ensureRepository);
    const weekIndexForTimestamp = timestamp => weeks.findIndex(week => timestamp >= week.startTs && timestamp < week.endTs);
    const addPerson = (entry, type, name, weekIndex) => {
      const personName = String(name || '').trim().normalize('NFC');
      if (!personName || weekIndex < 0) return;
      if (!peopleByName.has(personName)) {
        peopleByName.set(personName, {
          name: personName,
          commitCounts: new Array(weeks.length).fill(0),
          pullRequestCounts: new Array(weeks.length).fill(0),
          commitProjects: new Set(),
          commitRepositories: new Set(),
          pullRequestProjects: new Set(),
          pullRequestRepositories: new Set(),
        });
      }
      const person = peopleByName.get(personName);
      const isPullRequest = type === 'PR';
      (isPullRequest ? person.pullRequestCounts : person.commitCounts)[weekIndex] += 1;
      (isPullRequest ? person.pullRequestProjects : person.commitProjects).add(String(entry.project || ''));
      (isPullRequest ? person.pullRequestRepositories : person.commitRepositories).add(String(entry.repository?.name || '–'));
    };

    (commits || []).forEach(entry => {
      const commit = entry.commit || {};
      const timestamp = Date.parse(commit.author?.date || commit.committer?.date || '');
      if (!Number.isFinite(timestamp) || timestamp < from.getTime() || timestamp > to.getTime()) return;
      const weekIndex = weekIndexForTimestamp(timestamp);
      if (weekIndex < 0) return;
      const bucket = ensureRepository(entry).weeks[weekIndex];
      bucket.commitCount += 1;
      const authorName = String(commit.author?.name || commit.committer?.name || '').trim();
      if (authorName) bucket.commitAuthors.add(authorName);
      addPerson(entry, 'Commit', authorName, weekIndex);
    });

    (pullRequests || []).forEach(entry => {
      const pullRequest = entry.pullRequest || {};
      const timestamp = Date.parse(pullRequest.creationDate || '');
      if (!Number.isFinite(timestamp) || timestamp < from.getTime() || timestamp > to.getTime()) return;
      const weekIndex = weekIndexForTimestamp(timestamp);
      if (weekIndex < 0) return;
      const bucket = ensureRepository(entry).weeks[weekIndex];
      bucket.pullRequestCount += 1;
      const authorName = String(pullRequest.createdBy?.displayName || pullRequest.createdBy?.uniqueName || '').trim();
      if (authorName) bucket.pullRequestAuthors.add(authorName);
      addPerson(entry, 'PR', authorName, weekIndex);
    });

    const metricType = metric === 'prs' ? 'PR' : 'Commit';
    const metricLabel = metric === 'prs' ? 'PRs' : 'Commits';
    const orderedRepositories = [...projectsAndRepos.values()].filter(repository => !hideInactive || repository.weeks.some(week => (metric === 'prs' ? week.pullRequestCount : week.commitCount) > 0))
      .sort((a, b) => a.project.localeCompare(b.project, 'sv-SE') || a.repository.localeCompare(b.repository, 'sv-SE'));
    const people = [...peopleByName.values()].filter(person =>
      (metric === 'prs' ? person.pullRequestCounts : person.commitCounts).some(count => count > 0)
    ).sort((a, b) => a.name.localeCompare(b.name, 'sv-SE'));
    return { weeks, orderedRepositories, people, metricType, metricLabel, repositoryCount: projectsAndRepos.size };
  }

  global.DevOpsGitStatsTable = Object.freeze({ buildTableData });
})(window);