(function initializeDevOpsGitTicketLinks(global) {
  function extractTicketInfo(commit) {
    const distinctValidIds = values => [...new Set((values || [])
      .map(value => String(value || '').trim())
      .filter(value => /^\d{4,6}$/.test(value)))];
    const resultFor = (values, source) => {
      const ids = distinctValidIds(values);
      return ids.length ? { ids, source } : null;
    };

    const workItemIds = distinctValidIds((commit?.workItems || []).map(reference =>
      reference?.id || String(reference?.url || '').match(/workItems\/(\d+)/i)?.[1] || ''
    ));
    if (workItemIds.length) return { ids: workItemIds, source: 'Work items' };

    const message = String(commit?.comment || '');
    let matches = [...message.matchAll(/(?:^|[^\w])AB#(\d{4,6})(?!\w)/gi)].map(match => match[1]);
    const abResult = resultFor(matches, 'AB#');
    if (abResult) return abResult;

    const mergedPrMatch = message.match(/^Merged PR\s+\d+\s*:\s*(\d{4,6})(?=$|[\s:])/i);
    if (mergedPrMatch) return { ids: [mergedPrMatch[1]], source: 'Merged PR' };

    const branchMatch = message.match(/^Merge pull request\s+\d+\s+from\s+(.+?)\s+into\s+.+/);
    if (branchMatch) {
      matches = [...branchMatch[1].matchAll(/(?:^|\/)(\d{4,6})(?=[-_])/g)].map(match => match[1]);
      const branchResult = resultFor(matches, 'Branch');
      if (branchResult) return branchResult;
    }

    const prefixMatch = message.match(/^(?:[A-Za-z]+(?:\([^)]+\))?:?\s+)?(\d{4,6})(?=$|[\s:,])/);
    if (prefixMatch) return { ids: [prefixMatch[1]], source: 'Prefix' };

    matches = [...message.matchAll(/(?:^|[^\w])#(\d{4,6})(?!\w)/g)].map(match => match[1]);
    return resultFor(matches, 'Hash') || { ids: [], source: '' };
  }

  global.DevOpsGitTicketLinks = Object.freeze({ extractTicketInfo });
})(window);