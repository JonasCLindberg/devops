(function initializeDevOpsActivityListRows(global) {
  function render(rows, features, stories, helpers) {
    const LIST_W = 700;
    const TITLE_W = 330;
    const STATE_W = 110;
    const ROADMAP_W = 105;
    const SPRINT_W = LIST_W - TITLE_W - STATE_W - ROADMAP_W;
    const ROW_H = 38;
    const GROUP_H = 30;
    return (rows || []).map(row => {
      if (row.type === 'group') {
        return `<div style="height:${GROUP_H}px;display:flex;align-items:center;background:var(--surface);border-bottom:1px solid var(--border);box-sizing:border-box;">${helpers.hierarchyGroupRowLeadHtml(row.label, { width: `${LIST_W}px`, height: GROUP_H, borderRight: 'none', prefix: '▸ ' })}</div>`;
      }
      const item = row.item;
      const state = helpers.workItemState(item) || '–';
      const roadmap = helpers.roadmapValue(item, '–') || '–';
      const iterationPath = String(item?.fields?.['System.IterationPath'] || '').trim();
      const iterationMeta = iterationPath ? helpers.sprintColumnMetaForPath(iterationPath) : null;
      const sprint = iterationPath ? (iterationMeta?.name || iterationPath.split('\\').pop()) : '–';
      const cell = (value, width) => `<div title="${helpers.escHtml(value)}" style="width:${width}px;flex-shrink:0;box-sizing:border-box;padding:0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-size:.72rem;color:${value === '–' ? 'var(--muted)' : 'var(--text)'};height:${ROW_H}px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid color-mix(in srgb, var(--muted) 8%, transparent);">${helpers.escHtml(value)}</div>`;
      return `<div style="height:${ROW_H}px;display:flex;align-items:center;box-sizing:border-box;">
        ${helpers.hierarchyListCellHtml(item, {
          type: row.type,
          width: `${TITLE_W}px`,
          height: ROW_H,
          borderRight: 'none',
          rowExtraStyle: 'border-bottom:1px solid color-mix(in srgb, var(--muted) 8%, transparent);overflow:hidden;',
          hasChildren: helpers.hierarchyRowHasChildren(item, row.type, features, stories),
        })}
        ${cell(state, STATE_W)}${cell(roadmap, ROADMAP_W)}${cell(sprint, SPRINT_W)}
      </div>`;
    }).join('');
  }

  global.DevOpsActivityListRows = Object.freeze({ render });
})(window);