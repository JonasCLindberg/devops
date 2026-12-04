(function initializeDevOpsGitCommitTable(global) {
  function render(commits, helpers) {
    const headers = ['Datum', 'Projekt', 'Repository', 'Commit', 'Författare', 'Work items', 'Ticket', 'Ticket-källa', 'Meddelande'];
    const gridStyle = 'display:grid;grid-template-columns:160px 150px 180px 120px 190px 180px 110px 130px minmax(320px,1fr);min-width:1540px;';
    const header = `<div style="${gridStyle}position:sticky;top:0;z-index:1;background:var(--surface2);border-bottom:2px solid var(--border);font-size:.7rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);text-transform:uppercase;">${headers.map(label => `<div style="padding:10px 8px;">${label}</div>`).join('')}</div>`;
    const rows = (commits || []).map(entry => {
      const commit = entry.commit || {};
      const author = commit.author || commit.committer || {};
      const dateText = author.date || commit.committer?.date || '';
      const date = Date.parse(dateText);
      const displayDate = Number.isFinite(date) ? new Date(date).toLocaleString('sv-SE') : '–';
      const commitId = String(commit.commitId || '');
      const shortId = commitId.slice(0, 8) || '–';
      const commitUrl = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(entry.project)}/_git/${encodeURIComponent(entry.repository?.name || '')}/commit/${encodeURIComponent(commitId)}`;
      const workItemsHtml = (commit.workItems || []).map(reference => {
        const workItemId = Number(reference?.id || String(reference?.url || '').match(/workItems\/(\d+)/i)?.[1] || 0);
        if (!workItemId) return '';
        const workItemUrl = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(entry.project)}/_workitems/edit/${workItemId}`;
        return `<a href="${helpers.escHtml(workItemUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent2);text-decoration:none;margin-right:6px;">#${workItemId}</a>`;
      }).join('') || '–';
      const ticketInfo = helpers.getTicketInfo(commit);
      const rowValues = [
        displayDate,
        entry.project,
        entry.repository?.name || '–',
        `<a href="${helpers.escHtml(commitUrl)}" target="_blank" rel="noopener noreferrer" title="${helpers.escHtml(commitId)}" style="font-family:'IBM Plex Mono',monospace;color:var(--accent2);text-decoration:none;">${helpers.escHtml(shortId)}</a>`,
        author.name || '–',
        workItemsHtml,
        ticketInfo.ids.join(';') || '–',
        ticketInfo.source || '–',
        commit.comment || '–',
      ];
      return `<div style="${gridStyle}border-bottom:1px solid rgba(125,133,144,.12);font-size:.8rem;">${rowValues.map((value, index) => `<div style="padding:9px 8px;${index === 8 ? 'white-space:pre-wrap;overflow-wrap:anywhere;' : 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'}">${index === 3 || index === 5 ? value : helpers.escHtml(value)}</div>`).join('')}</div>`;
    }).join('');
    return `<div style="border:1px solid var(--border);border-radius:8px;overflow:auto;background:var(--surface);"><div style="min-width:1540px;">${header}${rows}</div></div>`;
  }

  global.DevOpsGitCommitTable = Object.freeze({ render });
})(window);