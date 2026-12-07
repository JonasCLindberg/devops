(function initializeDevOpsActivityDateRange(global) {
  function formatYmd(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function normalizeDateInputValue(value, endOfDay = false) {
    const text = String(value || '').trim();
    if (!text) return null;
    const date = new Date(`${text}T${endOfDay ? '23:59:59.999' : '00:00:00'}`);
    return Number.isFinite(date.getTime()) ? date : null;
  }

  function selectedDateRange(fromValue, toValue, nowTs = Date.now()) {
    const now = new Date(nowTs);
    const from = normalizeDateInputValue(fromValue)
      || new Date(now.getTime() - 7 * 86400000);
    const to = normalizeDateInputValue(toValue, true)
      || normalizeDateInputValue(formatYmd(now), true);
    if (from && to && from.getTime() > to.getTime()) return { from: to, to: from };
    return { from, to };
  }

  function datePreset(days, nowTs = Date.now()) {
    const count = Number(days);
    if (!Number.isFinite(count) || count <= 0) return null;
    const today = new Date(nowTs);
    today.setHours(0, 0, 0, 0);
    const from = new Date(today);
    from.setDate(from.getDate() - Math.max(0, Math.floor(count) - 1));
    return { from: formatYmd(from), to: formatYmd(today) };
  }

  global.DevOpsActivityDateRange = Object.freeze({ formatYmd, normalizeDateInputValue, selectedDateRange, datePreset });
})(window);