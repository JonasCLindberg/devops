(function initializeDevOpsGitStatsTableView(global) {
  function render(model, helpers) {
    const { weeks, orderedRepositories, people, metricType, metricLabel, repositoryCount } = model;
    const { metric, hideInactive, escHtml } = helpers;
    const WEEK_W = 84;
    const repoGridStyle = `display:grid;grid-template-columns:180px 220px repeat(${weeks.length},${WEEK_W}px);min-width:${400 + weeks.length * WEEK_W}px;`;
    const repoHeader = `<div style="${repoGridStyle}position:sticky;top:0;z-index:1;background:var(--surface2);border-bottom:2px solid var(--border);font-size:.7rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);text-transform:uppercase;"><div style="padding:10px 8px;">Projekt</div><div style="padding:10px 8px;">Repository</div>${weeks.map(week => `<div title="Vecka ${week.week}, ${week.year}" style="padding:10px 4px;text-align:center;">v${week.week}</div>`).join('')}</div>`;
    const repoRows = orderedRepositories.map(repository => {
      const counts = repository.weeks.map(week => metric === 'prs' ? week.pullRequestCount : week.commitCount);
      const values = [repository.project, repository.repository, ...counts];
      return `<div style="${repoGridStyle}border-bottom:1px solid rgba(125,133,144,.12);font-size:.8rem;">${values.map((value, index) => `<div style="padding:9px 8px;${index >= 2 ? 'text-align:center;font-family:\'IBM Plex Mono\',monospace;' : 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'}">${escHtml(value)}</div>`).join('')}</div>`;
    }).join('');
    const peopleGridStyle = `display:grid;grid-template-columns:400px repeat(${weeks.length},${WEEK_W}px) minmax(300px,1fr);min-width:${700 + weeks.length * WEEK_W}px;`;
    const peopleHeader = `<div style="${peopleGridStyle}position:sticky;top:0;z-index:1;background:var(--surface2);border-bottom:2px solid var(--border);font-size:.7rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);text-transform:uppercase;"><div style="padding:10px 8px;">${metricType === 'PR' ? 'PR-skapare' : 'Commit-författare'}</div>${weeks.map(week => `<div title="Vecka ${week.week}, ${week.year}" style="padding:10px 4px;text-align:center;">v${week.week}</div>`).join('')}<div style="padding:10px 8px;">Projekt | repos</div></div>`;
    const peopleRows = people.map(person => {
      const isPullRequest = metric === 'prs';
      const counts = isPullRequest ? person.pullRequestCounts : person.commitCounts;
      const projectNames = [...(isPullRequest ? person.pullRequestProjects : person.commitProjects)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'sv-SE'));
      const repositoryNames = [...(isPullRequest ? person.pullRequestRepositories : person.commitRepositories)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'sv-SE'));
      const projectRepositoryText = `${projectNames.join(', ')} | ${repositoryNames.join(', ')}`;
      const values = [person.name, ...counts, projectRepositoryText];
      return `<div style="${peopleGridStyle}border-bottom:1px solid rgba(125,133,144,.12);font-size:.8rem;">${values.map((value, index) => `<div style="padding:9px 8px;${index >= 1 && index <= weeks.length ? 'text-align:center;font-family:\'IBM Plex Mono\',monospace;' : 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'}">${escHtml(value)}</div>`).join('')}</div>`;
    }).join('');
    const selector = `<div style="display:flex;align-items:center;gap:8px;margin:6px 0 12px;color:var(--muted);font-size:.76rem;">Visa i tabellerna <div class="status-right-tabs" role="group" aria-label="Statsmått"><button type="button" class="status-right-tab-btn${metric === 'commits' ? ' active' : ''}" aria-pressed="${metric === 'commits'}" onclick="commitsTabSetStatsMetric('commits')">Commits</button><button type="button" class="status-right-tab-btn${metric === 'prs' ? ' active' : ''}" aria-pressed="${metric === 'prs'}" onclick="commitsTabSetStatsMetric('prs')">PRs</button></div></div>`;
    const repositoryTable = `<section style="margin-bottom:20px;"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:8px;"><h3 style="font-size:.86rem;color:var(--text);margin:0;">${metricLabel} per projekt och repository</h3><label style="display:flex;align-items:center;gap:5px;font-size:.76rem;color:var(--muted);"><input type="checkbox" ${hideInactive ? 'checked' : ''} onchange="commitsTabStatsHideInactive=this.checked;renderCommitsTab()">Dölj inaktiva</label></div><div style="border:1px solid var(--border);border-radius:8px;overflow:auto;background:var(--surface);">${repoHeader}${repoRows || '<div style="padding:12px;color:var(--muted);">Inga repositories att visa.</div>'}</div></section>`;
    const peopleTable = `<section><h3 style="font-size:.86rem;color:var(--text);margin:0 0 8px;">Personer per vecka</h3><div style="border:1px solid var(--border);border-radius:8px;overflow:auto;background:var(--surface);">${peopleHeader}${peopleRows || '<div style="padding:12px;color:var(--muted);">Inga personbidrag i intervallet.</div>'}</div></section>`;
    return {
      html: `${repositoryTable}${peopleTable}`,
      selector,
      rowCount: orderedRepositories.length,
      repositoryCount,
      peopleCount: people.length,
      weekCount: weeks.length,
    };
  }

  global.DevOpsGitStatsTableView = Object.freeze({ render });
})(window);