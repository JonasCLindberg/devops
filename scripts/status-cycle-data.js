(function initializeDevOpsStatusCycleData(global) {
  function buildCompletedCycleData(revisionResults, from, to, helpers) {
    const rows = (revisionResults || []).map(result => {
      const item = result?.item;
      if (!item || !helpers.isDoneState(helpers.getItemState(item))) return null;
      const createdDate = new Date(String(item?.fields?.['System.CreatedDate'] || '').trim());
      if (!Number.isFinite(createdDate.getTime())) return null;
      const doneDate = helpers.getDoneDate(result?.revisions || []);
      if (!(doneDate instanceof Date) || !Number.isFinite(doneDate.getTime())) return null;
      if (from && doneDate.getTime() < from.getTime()) return null;
      if (to && doneDate.getTime() > to.getTime()) return null;
      const cycleDays = Math.max(0, Math.round((doneDate.getTime() - createdDate.getTime()) / 86400000));
      // Stable data colors distinguish cycle-time bands in the chart model.
      return {
        id: Number(item?.id || 0),
        title: String(item?.fields?.['System.Title'] || `#${item?.id || ''}`).trim(),
        doneDate,
        cycleDays,
        color: cycleDays >= 10 ? '#F26B2E' : '#2A7BD6',
      };
    }).filter(Boolean).sort((first, second) => first.doneDate.getTime() - second.doneDate.getTime() || first.id - second.id);

    const values = rows.map(row => row.cycleDays).sort((first, second) => first - second);
    const percentile85 = values.length
      ? values[Math.min(values.length - 1, Math.max(0, Math.ceil(values.length * 0.85) - 1))]
      : 0;
    const average = values.length
      ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
      : 0;
    return { rows, percentile85, average };
  }

  global.DevOpsStatusCycleData = Object.freeze({ buildCompletedCycleData });
})(window);