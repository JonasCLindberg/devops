(function initializeDevOpsGitCommitNoise(global) {
  function filter(entries) {
    const seenDuplicates = new Map();
    const noise = new Map();
    (entries || []).forEach(entry => {
      const commit = entry.commit || {};
      const message = String(commit.comment || '').trim();
      if (/^Merge pull request \d+ from .+ into .+/.test(message)) {
        noise.set(entry, 'Förhandsmerge från PR-validering');
        return;
      }
      if (/^Merge (branch|remote-tracking branch|origin\/)/i.test(message)) {
        noise.set(entry, 'Synk-merge av branch');
        return;
      }
      const timestamp = Date.parse(commit.author?.date || commit.committer?.date || '');
      if (!Number.isFinite(timestamp)) return;
      const authorName = String(commit.author?.name || commit.committer?.name || '').normalize('NFC');
      const commitId = String(commit.commitId || '');
      const duplicateKey = JSON.stringify([authorName, message, timestamp]);
      const previousIds = seenDuplicates.get(duplicateKey) || new Set();
      if (previousIds.size && !previousIds.has(commitId)) {
        noise.set(entry, 'Dubblett efter rebase/amend/cherry-pick');
      }
      previousIds.add(commitId);
      seenDuplicates.set(duplicateKey, previousIds);
    });
    const rows = (entries || []).filter(entry => !noise.has(entry));
    const noiseByReason = new Map();
    noise.forEach(reason => noiseByReason.set(reason, (noiseByReason.get(reason) || 0) + 1));
    return { rows, noiseCount: noise.size, noiseByReason };
  }

  global.DevOpsGitCommitNoise = Object.freeze({ filter });
})(window);