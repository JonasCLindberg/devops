(function initializeDevOpsStatusFeatureData(global) {
  function buildPerFeatureRows(revisionResults, mode, helpers) {
    const byFeature = new Map();
    (revisionResults || []).forEach(result => {
      const item = result?.item;
      if (!item) return;
      const feature = helpers.getFeatureForItem(item);
      if (!feature) return;
      const featureId = Number(feature.id || 0);
      if (!featureId) return;
      if (!byFeature.has(featureId)) {
        byFeature.set(featureId, {
          id: featureId,
          title: String(feature.fields?.['System.Title'] || `Feature #${featureId}`).trim(),
          original: 0,
          burned: 0,
        });
      }
      const bucket = byFeature.get(featureId);
      const original = helpers.getScopeValue(item, mode);
      const state = helpers.getItemState(item);
      const remainingRaw = mode === 'tickets'
        ? (helpers.isZeroRemainingState(state) ? 0 : 1)
        : Math.max(0, helpers.getRemainingWork(item) || 0);
      const remaining = helpers.isZeroRemainingState(state) ? 0 : remainingRaw;
      bucket.original += original;
      bucket.burned += Math.max(0, original - remaining);
    });

    const rows = [...byFeature.values()].map(row => ({
      ...row,
      original: Math.round(row.original * 100) / 100,
      burned: Math.min(Math.round(row.original * 100) / 100, Math.round(row.burned * 100) / 100),
    })).filter(row => row.original > 0)
      .sort((first, second) => (second.original - first.original) || (second.burned - first.burned) || first.title.localeCompare(second.title, 'sv-SE', { sensitivity: 'base', numeric: true }));
    const totalOriginal = Math.round(rows.reduce((sum, row) => sum + row.original, 0) * 100) / 100;
    const totalBurned = Math.round(rows.reduce((sum, row) => sum + row.burned, 0) * 100) / 100;
    const maxOriginal = Math.max(1, ...rows.map(row => row.original), 1);
    return { rows, totalOriginal, totalBurned, maxOriginal };
  }

  global.DevOpsStatusFeatureData = Object.freeze({ buildPerFeatureRows });
})(window);