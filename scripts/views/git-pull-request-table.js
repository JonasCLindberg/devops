(function initializeDevOpsGitPullRequestTable(global) {
  function render(pullRequests, helpers) {
    const headers = ['Skapad / stängd', 'Projekt', 'Repository', 'PR', 'Titel', 'Status', 'Författare', 'Branches', 'Work items'];
    const gridStyle = 'display:grid;grid-template-columns:160px 140px 170px 90px 260px 110px 180px 260px minmax(160px,1fr);min-width:1530px;';
    const header = `<div style="${gridStyle}position:sticky;top:0;z-index:1;background:var(--surface2);border-bottom:2px solid var(--border);font-size:.7rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);text-transform:uppercase;">${headers.map(label => `<div style="padding:10px 8px;">${label}</div>`).join('')}</div>`;
    const rows = (pullRequests || []).map(entry => {
      const pullRequest = entry.pullRequest || {};
      const pullRequestId = Number(pullRequest.pullRequestId || 0);
      const pullRequestUrl = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(entry.project)}/_git/${encodeURIComponent(entry.repository?.name || '')}/pullrequest/${pullRequestId}`;
      const dateTs = Date.parse(pullRequest.closedDate || pullRequest.creationDate || '');
      const displayDate = Number.isFinite(dateTs) ? new Date(dateTs).toLocaleString('sv-SE') : '–';
      const branches = `${String(pullRequest.sourceRefName || '').replace(/^refs\/heads\//, '')} → ${String(pullRequest.targetRefName || '').replace(/^refs\/heads\//, '')}`;
      const workItems = (entry.workItemIds || []).map(itemId => {
        const url = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(entry.project)}/_workitems/edit/${itemId}`;
        return `<a href="${helpers.escHtml(url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent2);text-decoration:none;margin-right:6px;">#${Number(itemId)}</a>`;
      }).join('') || '–';
      const cells = [
        displayDate,
        entry.project,
        entry.repository?.name || '–',
        `<a href="${helpers.escHtml(pullRequestUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent2);text-decoration:none;">#${pullRequestId || '–'}</a>`,
        pullRequest.title || '–',
        String(pullRequest.status || '–'),
        pullRequest.createdBy?.displayName || pullRequest.createdBy?.uniqueName || '–',
        branches,
        workItems,
      ];
      return `<div style="${gridStyle}border-bottom:1px solid rgba(125,133,144,.12);font-size:.8rem;">${cells.map((value, index) => `<div style="padding:9px 8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${index === 3 || index === 8 ? value : helpers.escHtml(value)}</div>`).join('')}</div>`;
    }).join('');
    return `<div style="border:1px solid var(--border);border-radius:8px;overflow:auto;background:var(--surface);"><div style="min-width:1530px;">${header}${rows}</div></div>`;
  }

  global.DevOpsGitPullRequestTable = Object.freeze({ render });
})(window);