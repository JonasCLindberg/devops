(function initializeDevOpsActivityGitData(global) {
  function normalizeEntries(entries, isPullRequest, getTicketInfo) {
    return (entries || []).map(entry => {
      if (!isPullRequest) {
        const commit = entry.commit || {};
        return {
          ...entry,
          workItemIds: getTicketInfo(commit).ids.map(Number),
          activityId: commit.commitId,
          activityTs: Date.parse(commit.author?.date || commit.committer?.date || ''),
          activityText: commit.comment || '',
        };
      }
      const pr = entry.pullRequest || {};
      const source = String(pr.sourceRefName || '').replace(/^refs\/heads\//, '');
      const target = String(pr.targetRefName || '').replace(/^refs\/heads\//, '');
      const fallbackIds = [
        ...getTicketInfo({ comment: pr.title || '' }).ids,
        ...getTicketInfo({ comment: `Merge pull request ${pr.pullRequestId} from ${source} into ${target}` }).ids,
      ].map(Number);
      const workItemIds = [...new Set((entry.workItemIds?.length ? entry.workItemIds : fallbackIds).map(Number).filter(Boolean))];
      return {
        ...entry,
        workItemIds,
        activityId: pr.pullRequestId,
        activityTs: Date.parse(pr.creationDate || ''),
        activityText: `PR #${pr.pullRequestId}: ${pr.title || ''}`,
      };
    });
  }

  function aggregateEntries(entries, items, weeks, from, to, visibleEpicIds, helpers) {
    const itemById = new Map((items || []).map(item => [Number(item.id), item]));
    const features = new Map();
    let withoutTicket = 0;
    let unmapped = 0;
    let mapped = 0;
    let hidden = 0;
    const findFeature = ticketId => {
      let item = itemById.get(ticketId);
      for (let depth = 0; item && depth < 10; depth += 1) {
        if (helpers.isFeature(item)) return item;
        item = itemById.get(helpers.getParentId(item));
      }
      return null;
    };
    const featureVisible = feature => {
      let item = itemById.get(helpers.getParentId(feature));
      for (let depth = 0; item && depth < 10; depth += 1) {
        if (item.fields?.['System.WorkItemType'] === 'Epic') return visibleEpicIds.has(Number(item.id));
        item = itemById.get(helpers.getParentId(item));
      }
      return true;
    };

    (entries || []).forEach(entry => {
      const timestamp = entry.activityTs;
      const weekIndex = weeks.findIndex(week => timestamp >= week.startTs && timestamp < week.endTs);
      if (!entry.activityId || !Number.isFinite(timestamp) || timestamp < from.getTime() || timestamp > to.getTime() || weekIndex < 0) return;
      if (!entry.workItemIds.length) {
        withoutTicket += 1;
        return;
      }
      const linkedFeatures = new Map();
      entry.workItemIds.forEach(ticketId => {
        const feature = findFeature(ticketId);
        if (!feature) return;
        if (!linkedFeatures.has(Number(feature.id))) linkedFeatures.set(Number(feature.id), { feature, tickets: new Set() });
        linkedFeatures.get(Number(feature.id)).tickets.add(ticketId);
      });
      if (!linkedFeatures.size) {
        unmapped += 1;
        return;
      }
      let included = false;
      linkedFeatures.forEach(({ feature, tickets }, featureId) => {
        if (!featureVisible(feature)) return;
        included = true;
        if (!features.has(featureId)) features.set(featureId, { item: feature, weeks: weeks.map(() => new Map()), latest: 0 });
        const row = features.get(featureId);
        const key = JSON.stringify([entry.repository?.id || entry.project, entry.activityId]);
        row.weeks[weekIndex].set(key, { entry, tickets });
        row.latest = Math.max(row.latest, timestamp);
      });
      if (included) mapped += 1;
      else hidden += 1;
    });
    return { features: [...features.values()], mapped, withoutTicket, unmapped, hidden };
  }

  global.DevOpsActivityGitData = Object.freeze({ normalizeEntries, aggregateEntries });
})(window);