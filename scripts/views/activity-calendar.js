(function initializeDevOpsActivityCalendar(global) {
  function buildWeeks(from, to) {
    const start = new Date(Date.UTC(from.getFullYear(), from.getMonth(), from.getDate()));
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    const end = new Date(Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()));
    end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
    const weeks = [];
    for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 7)) {
      const thursday = new Date(cursor);
      thursday.setUTCDate(thursday.getUTCDate() + 3);
      const year = thursday.getUTCFullYear();
      const firstThursday = new Date(Date.UTC(year, 0, 4));
      firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3);
      const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86400000));
      weeks.push({ startTs: cursor.getTime(), endTs: cursor.getTime() + 7 * 86400000, week, year });
    }
    return weeks;
  }

  global.DevOpsActivityCalendar = Object.freeze({ buildWeeks });
})(window);