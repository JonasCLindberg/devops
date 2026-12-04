(function initializeKostnadMappingRows(global) {
  const ROADMAP_COLORS = {
    Now: '#6bdb78',
    Next: '#79c0ff',
    Later: '#ff8a80',
    Finishing: '#f0c040',
    Continous: '#d2a8ff',
    Completed: '#b0bcc8',
  };

  function renderEpicRow(epic, options) {
    const { includeProject = false, affarsomField, helpers } = options;
    const { workItemProject, getWorkItemUrl, normalizeRoadmapValue } = helpers;
    const fields = epic.fields || {};
    const project = workItemProject(epic, '');
    const url = getWorkItemUrl(epic);
    const title = fields['System.Title'] || `#${epic.id}`;
    const area = fields[affarsomField] || '–';
    const roadmap = normalizeRoadmapValue(fields['Custom.Roadmap'], '–');
    const state = fields['System.State'] || '–';
    const roadmapColor = ROADMAP_COLORS[roadmap] || 'var(--muted)';
    const projectCell = includeProject
      ? `<div style="width:90px;flex-shrink:0;font-size:0.71rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);padding-right:6px;" title="${project}">${project}</div>`
      : '';
    const areaWidth = includeProject ? 86 : 96;
    const roadmapWidth = includeProject ? 68 : 74;
    const stateWidth = includeProject ? 74 : 82;

    return `<div class="rm-draggable" draggable="true"
      ondragstart="this.classList.add('kost-row-dragging');event.dataTransfer.setData('epicId','${epic.id}');event.dataTransfer.effectAllowed='move'"
      ondragend="this.classList.remove('kost-row-dragging')"
      ondragover="event.stopPropagation()"
      style="display:flex;align-items:center;padding:4px 8px;border-bottom:1px solid rgba(125,133,144,.1);cursor:grab;min-height:30px;transition:background .1s;"
      onmouseover="this.style.background='rgba(88,166,255,.05)'"
      onmouseout="this.style.background=''">
      <div style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:0.84rem;padding-right:8px;">
        <a href="${url}" target="_blank" style="color:var(--text);text-decoration:none;" onclick="event.stopPropagation()">${title}</a>
      </div>
      ${projectCell}
      <div style="width:${areaWidth}px;flex-shrink:0;font-size:0.71rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);padding-right:6px;" title="${area}">${area}</div>
      <div style="width:${roadmapWidth}px;flex-shrink:0;font-size:0.71rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:${roadmapColor};padding-right:6px;" title="${roadmap}">${roadmap}</div>
      <div style="width:${stateWidth}px;flex-shrink:0;font-size:0.71rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);" title="${state}">${state}</div>
    </div>`;
  }

  global.DevOpsKostnadMappingRows = Object.freeze({ renderEpicRow });
})(window);