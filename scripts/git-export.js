(function initializeDevOpsGitExport(global) {
  function buildCsv(entries, view, helpers) {
    const csvEscape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = (entries || []).map(entry => {
      if (view === 'linking') {
        return [entry.prId, entry.title, entry.branch, entry.repository?.name || '', entry.group, entry.assessment].map(csvEscape).join(',');
      }
      if (view === 'prs') {
        const pr = entry.pullRequest || {};
        const pullRequestId = Number(pr.pullRequestId || 0);
        const workItems = (entry.workItemIds || []).map(Number).filter(Boolean).map(id => `#${id}`).join(' | ');
        return [
          new Date(Date.parse(pr.closedDate || pr.creationDate || '') || entry.createdTs || 0).toLocaleString('sv-SE'),
          entry.project,
          entry.repository?.name || '',
          pullRequestId,
          pr.title || '',
          pr.status || '',
          pr.createdBy?.displayName || pr.createdBy?.uniqueName || '',
          `${String(pr.sourceRefName || '').replace(/^refs\/heads\//, '')} -> ${String(pr.targetRefName || '').replace(/^refs\/heads\//, '')}`,
          workItems,
        ].map(csvEscape).join(',');
      }
      const commit = entry.commit || {};
      const author = commit.author || commit.committer || {};
      const date = Date.parse(author.date || commit.committer?.date || '');
      const workItems = (commit.workItems || []).map(reference => Number(reference?.id || String(reference?.url || '').match(/workItems\/(\d+)/i)?.[1] || 0)).filter(Boolean).map(id => `#${id}`).join(' | ');
      const ticketInfo = helpers.getTicketInfo(commit);
      const commitId = String(commit.commitId || '');
      const url = `https://dev.azure.com/${helpers.organization}/${encodeURIComponent(entry.project)}/_git/${encodeURIComponent(entry.repository?.name || '')}/commit/${encodeURIComponent(commitId)}`;
      return [
        Number.isFinite(date) ? new Date(date).toLocaleString('sv-SE') : '',
        entry.project,
        entry.repository?.name || '',
        commitId,
        author.name || '',
        author.email || '',
        workItems,
        ticketInfo.ids.join(';'),
        ticketInfo.source,
        commit.comment || '',
        url,
      ].map(csvEscape).join(',');
    });
    const headers = view === 'linking'
      ? ['PR', 'Titel', 'Branch', 'Repo', 'Grupp', 'Bedömning']
      : view === 'prs'
      ? ['Skapad / stängd', 'Projekt', 'Repository', 'PR ID', 'Titel', 'Status', 'Författare', 'Branches', 'Work items']
      : ['Datum', 'Projekt', 'Repository', 'Commit ID', 'Författare', 'E-post', 'Work items', 'Ticket', 'Ticket-källa', 'Meddelande', 'URL'];
    return ['\uFEFF' + headers.map(csvEscape).join(','), ...rows].join('\r\n');
  }

  global.DevOpsGitExport = Object.freeze({ buildCsv });
})(window);