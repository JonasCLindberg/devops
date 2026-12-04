(function initializeDevOpsGitStatsOverview(global) {
  function buildOverviewData(entries, pullRequests, from, to, buildWeeks) {
    const weeks = buildWeeks(from, to);
    const weeklyCommitCounts = new Array(weeks.length).fill(0);
    const weeklyPullRequestCounts = new Array(weeks.length).fill(0);
    (entries || []).forEach(entry => {
      const commit = entry.commit || {};
      const commitDate = Date.parse(commit.author?.date || commit.committer?.date || '');
      if (!Number.isFinite(commitDate) || commitDate < from.getTime() || commitDate > to.getTime()) return;
      const weekIndex = weeks.findIndex(week => commitDate >= week.startTs && commitDate < week.endTs);
      if (weekIndex >= 0) weeklyCommitCounts[weekIndex] += 1;
    });
    (pullRequests || []).forEach(entry => {
      const timestamp = Date.parse(entry.pullRequest?.creationDate || '');
      if (!Number.isFinite(timestamp) || timestamp < from.getTime() || timestamp > to.getTime()) return;
      const weekIndex = weeks.findIndex(week => timestamp >= week.startTs && timestamp < week.endTs);
      if (weekIndex >= 0) weeklyPullRequestCounts[weekIndex] += 1;
    });
    const weeklyPeak = Math.max(1, ...weeklyCommitCounts, ...weeklyPullRequestCounts);
    const fromDay = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const toDay = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    const dayCount = Math.max(1, Math.floor((toDay - fromDay) / 86400000) + 1);
    const unit = dayCount <= 62 ? 'day' : dayCount <= 400 ? 'week' : 'month';
    const firstBucket = new Date(fromDay);
    if (unit === 'week') firstBucket.setUTCDate(firstBucket.getUTCDate() - ((firstBucket.getUTCDay() + 6) % 7));
    if (unit === 'month') firstBucket.setUTCDate(1);
    const buckets = [];
    for (const cursor = new Date(firstBucket); cursor.getTime() <= toDay; ) {
      const startTs = cursor.getTime();
      const end = new Date(cursor);
      if (unit === 'day') end.setUTCDate(end.getUTCDate() + 1);
      else if (unit === 'week') end.setUTCDate(end.getUTCDate() + 7);
      else end.setUTCMonth(end.getUTCMonth() + 1);
      buckets.push({ startTs, endTs: end.getTime(), date: new Date(cursor), count: 0, pullRequestCount: 0 });
      cursor.setTime(end.getTime());
    }
    (entries || []).forEach(entry => {
      const commit = entry.commit || {};
      const timestamp = Date.parse(commit.author?.date || commit.committer?.date || '');
      if (!Number.isFinite(timestamp) || timestamp < from.getTime() || timestamp > to.getTime()) return;
      const bucket = buckets.find(item => timestamp >= item.startTs && timestamp < item.endTs);
      if (bucket) bucket.count += 1;
    });
    (pullRequests || []).forEach(entry => {
      const timestamp = Date.parse(entry.pullRequest?.creationDate || '');
      if (!Number.isFinite(timestamp) || timestamp < from.getTime() || timestamp > to.getTime()) return;
      const bucket = buckets.find(item => timestamp >= item.startTs && timestamp < item.endTs);
      if (bucket) bucket.pullRequestCount += 1;
    });
    const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
    const totalPullRequests = buckets.reduce((sum, bucket) => sum + bucket.pullRequestCount, 0);
    const peak = Math.max(0, ...buckets.flatMap(bucket => [bucket.count, bucket.pullRequestCount]));
    const activePeriods = buckets.filter(bucket => bucket.count > 0 || bucket.pullRequestCount > 0).length;
    return { weeks, weeklyCommitCounts, weeklyPullRequestCounts, weeklyPeak, unit, buckets, total, totalPullRequests, peak, activePeriods };
  }

  global.DevOpsGitStatsOverview = Object.freeze({ buildOverviewData });
})(window);