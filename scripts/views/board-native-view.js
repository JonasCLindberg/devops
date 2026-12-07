(function initializeDevOpsBoardNativeView(global) {
  function renderTimeNodeRanges(runtime, visibleIds, options, helpers) {
    const { viewportLeft, timeAxisLeft } = options;
    return runtime.state.nodes
      .filter(node => runtime.selectedIds && runtime.selectedIds.has(node.id) && visibleIds.has(node.id))
      .map(node => {
        const start = helpers.parseIsoDate(node.timeStartDate);
        const end = helpers.parseIsoDate(node.timeEndDate);
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return '';
        const width = helpers.nodeWidth(runtime, node);
        const startScreenX = node.x * runtime.state.zoom + runtime.state.panX + viewportLeft;
        const endScreenX = (node.x + width) * runtime.state.zoom + runtime.state.panX + viewportLeft;
        const left = startScreenX - timeAxisLeft;
        const right = endScreenX - timeAxisLeft;
        const spanLeft = Math.min(left, right);
        const spanWidth = Math.max(1, Math.abs(right - left));
        return `<div class="board-native-time-node-span" style="left:${spanLeft}px;width:${spanWidth}px;"></div><button class="board-native-time-node-handle" data-time-node-id="${node.id}" data-time-side="start" style="left:${left}px;" title="Justera start #${node.id}"></button><button class="board-native-time-node-handle" data-time-node-id="${node.id}" data-time-side="end" style="left:${right}px;" title="Justera slut #${node.id}"></button>`;
      }).join('');
  }

  function pickNodesInMarquee(runtime, helpers) {
    if (!runtime.selecting) return new Set();
    const rect = runtime.viewportRect || runtime.viewport.getBoundingClientRect();
    const boardX1 = (Math.min(runtime.selecting.x1, runtime.selecting.x2) - rect.left - runtime.state.panX) / runtime.state.zoom;
    const boardY1 = (Math.min(runtime.selecting.y1, runtime.selecting.y2) - rect.top - runtime.state.panY) / runtime.state.zoom;
    const boardX2 = (Math.max(runtime.selecting.x1, runtime.selecting.x2) - rect.left - runtime.state.panX) / runtime.state.zoom;
    const boardY2 = (Math.max(runtime.selecting.y1, runtime.selecting.y2) - rect.top - runtime.state.panY) / runtime.state.zoom;
    const selected = new Set();
    const visibleIds = helpers.visibleNodeIds(runtime);
    runtime.state.nodes.forEach(node => {
      if (!visibleIds.has(node.id)) return;
      const width = helpers.nodeWidth(runtime, node);
      const intersects = node.x < boardX2 && (node.x + width) > boardX1 && node.y < boardY2 && (node.y + 92) > boardY1;
      if (intersects) selected.add(node.id);
    });
    if (runtime.selecting.additive) {
      const combined = new Set(runtime.selectionBaseIds || []);
      selected.forEach(id => combined.add(id));
      return combined;
    }
    return selected;
  }

  function renderTimeAxisTicks(runtime, options, helpers) {
    const { startMs, endMs, axisWidth, axisLeft, viewportLeft } = options;
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    const firstTick = helpers.startOfWeekMs(startMs);
    const ticks = [];
    let index = 0;
    let labelIndex = 0;
    for (let ms = firstTick; ms <= (endMs + (msPerWeek * 2)); ms += msPerWeek) {
      const boardX = helpers.dateToBoardX(runtime, ms);
      const screenX = boardX * runtime.state.zoom + runtime.state.panX + viewportLeft;
      const left = screenX - axisLeft;
      if (left < -24 || left > axisWidth + 24) {
        index++;
        continue;
      }
      const isMajor = index % 4 === 0;
      ticks.push(`<div class="board-native-time-week-tick${isMajor ? ' major' : ''}" style="left:${left}px;"></div>`);
      labelIndex++;
      const label = String(labelIndex);
      const halfLabelWidth = Math.max(8, ((label.length * 6) + 8) / 2);
      const safeLeft = Math.max(halfLabelWidth + 1, Math.min(axisWidth - halfLabelWidth - 1, left));
      ticks.push(`<div class="board-native-time-week-label" style="left:${safeLeft}px;">${label}</div>`);
      index++;
    }
    return ticks.join('');
  }

  function renderTimeMilestones(runtime, options, helpers) {
    const { startMs, endMs, trackLeft, trackWidth } = options;
    return (runtime.state.timeMilestones || []).map(milestone => {
      const dateMs = helpers.parseIsoDate(milestone.date);
      if (!Number.isFinite(dateMs)) return '';
      const ratio = Math.max(0, Math.min(1, (dateMs - startMs) / Math.max(1, endMs - startMs)));
      const left = trackLeft + (ratio * trackWidth);
      const selected = runtime.selectedTimeMilestoneIds?.has(milestone.id) ? ' selected' : '';
      return `<button class="board-native-time-milestone${selected}" data-time-ms-id="${milestone.id}" style="left:${left}px;" title="${helpers.escHtml(milestone.label)}"><span class="board-native-time-milestone-label">${helpers.escHtml(milestone.label)}</span></button>`;
    }).join('');
  }

  function renderMarkersAndGuides(runtime, helpers) {
    const state = runtime.state;
    const xMarkers = (state.xMarkers || []).map(marker => {
      const screenX = marker.x * state.zoom + state.panX;
      const dragging = runtime.markerDrag?.axis === 'x' && runtime.markerDrag.id === marker.id ? ' dragging' : '';
      const selected = runtime.selectedXMarkerIds?.has(marker.id) ? ' selected' : '';
      return `<button class="board-native-axis-marker${dragging}${selected}" data-axis="x" data-marker-id="${marker.id}" title="${helpers.escHtml(marker.label)}" style="left:${screenX}px;top:15px;"><span class="board-native-axis-marker-label board-native-axis-marker-label-x">${helpers.escHtml(marker.label)}</span></button>`;
    }).join('');
    const yMarkers = (state.yMarkers || []).map(marker => {
      const screenY = marker.y * state.zoom + state.panY;
      const dragging = runtime.markerDrag?.axis === 'y' && runtime.markerDrag.id === marker.id ? ' dragging' : '';
      const selected = runtime.selectedYMarkerIds?.has(marker.id) ? ' selected' : '';
      return `<button class="board-native-axis-marker${dragging}${selected}" data-axis="y" data-marker-id="${marker.id}" title="${helpers.escHtml(marker.label)}" style="left:15px;top:${screenY}px;"><span class="board-native-axis-marker-label board-native-axis-marker-label-y">${helpers.escHtml(marker.label)}</span></button>`;
    }).join('');
    const xGuides = state.showXAxis ? (state.xMarkers || []).map(marker => {
      const screenX = marker.x * state.zoom + state.panX;
      return `<div class="board-native-guide board-native-guide-x" style="left:${screenX}px;"></div>`;
    }).join('') : '';
    const yGuides = state.showYAxis ? (state.yMarkers || []).map(marker => {
      const screenY = marker.y * state.zoom + state.panY;
      return `<div class="board-native-guide board-native-guide-y" style="top:${screenY}px;"></div>`;
    }).join('') : '';
    const timeGuides = state.showTimeAxis ? (state.timeMilestones || []).map(marker => {
      const dateMs = helpers.parseIsoDate(marker.date);
      if (!Number.isFinite(dateMs)) return '';
      const boardX = helpers.dateToBoardX(runtime, dateMs);
      const screenX = boardX * state.zoom + state.panX;
      return `<div class="board-native-guide board-native-guide-x" style="left:${screenX}px;"></div>`;
    }).join('') : '';
    return { xMarkers, yMarkers, xGuides, yGuides, timeGuides };
  }

  function render(runtime, selectedIds, visibleIds, helpers) {
    const nodeById = new Map(runtime.state.nodes.map(node => [node.id, node]));
    const baseLinks = runtime.state.nodes.map(node => {
      if (!visibleIds.has(node.id) || !node.parentId) return '';
      const parent = nodeById.get(node.parentId);
      if (!parent || !visibleIds.has(parent.id)) return '';
      const parentWidth = helpers.nodeWidth(runtime, parent);
      const nodeWidth = helpers.nodeWidth(runtime, node);
      const x1 = parent.x + (parentWidth / 2);
      const y1 = parent.y + 92;
      const x2 = node.x + (nodeWidth / 2);
      const y2 = node.y;
      const c1y = y1 + 24;
      const c2y = y2 - 24;
      return `<path class="board-native-link" d="M ${x1} ${y1} C ${x1} ${c1y}, ${x2} ${c2y}, ${x2} ${y2}" />`;
    }).join('');

    let previewLink = '';
    if (runtime.linkDrag) {
      const source = nodeById.get(runtime.linkDrag.sourceId);
      if (source) {
        const sourcePoint = helpers.portPoint(source, runtime.linkDrag.sourcePort);
        const target = runtime.linkDrag.targetId ? nodeById.get(runtime.linkDrag.targetId) : null;
        const targetPoint = target
          ? helpers.portPoint(target, runtime.linkDrag.sourcePort === 'child' ? 'parent' : 'child')
          : { x: runtime.linkDrag.pointerX, y: runtime.linkDrag.pointerY };
        const c1y = sourcePoint.y + (runtime.linkDrag.sourcePort === 'child' ? 24 : -24);
        const c2y = targetPoint.y + (runtime.linkDrag.sourcePort === 'child' ? -24 : 24);
        previewLink = `<path class="board-native-link-preview" d="M ${sourcePoint.x} ${sourcePoint.y} C ${sourcePoint.x} ${c1y}, ${targetPoint.x} ${c2y}, ${targetPoint.x} ${targetPoint.y}" />`;
      }
    }

    let placementGhostHtml = '';
    if (runtime.pendingPlacement) {
      const placement = runtime.pendingPlacement;
      const type = String(placement.type || 'Task').toLowerCase();
      placementGhostHtml = `<div class="board-native-node ${type}" style="left:${placement.x}px;top:${placement.y}px;width:220px;opacity:0.45;pointer-events:none;border-style:dashed;z-index:9999;">
        <div class="board-native-node-head"><span class="board-native-node-id">Ny</span><span>Placera</span></div>
        <div class="board-native-node-title">${helpers.escHtml(String(placement.title || 'Nytt objekt'))}</div>
        <span class="board-native-node-sprint">Klicka för att placera</span>
      </div>`;
    }

    const nodesHtml = runtime.state.nodes.map(node => {
      if (!visibleIds.has(node.id)) return '';
      const className = String(node.type || 'Task').toLowerCase();
      const selectedClass = selectedIds.has(node.id) ? ' selected' : '';
      const dropTargetClass = runtime.linkDrag && runtime.linkDrag.targetId === node.id ? ' drop-target' : '';
      const childType = helpers.nextType(node.type);
      const typeIndex = helpers.typeIndex(node.type);
      const hasChildren = runtime.state.nodes.some(candidate => candidate.parentId === node.id);
      const childPlus = childType ? `<button class="board-native-plus board-native-plus-child" data-child-node-id="${node.id}" title="Skapa child (${childType})">+</button>` : '';
      const collapseButton = hasChildren ? `<button class="board-native-collapse" data-collapse-node-id="${node.id}" title="${node.collapsed ? 'Expandera' : 'Kollapsa'} subträd">${node.collapsed ? '▸' : '▾'}</button>` : '';
      const parentPort = typeIndex > 0 ? `<div class="board-native-port board-native-port-top" data-port-node-id="${node.id}" data-port-role="parent" title="Länka till parent"></div>` : '';
      const childPort = childType ? `<div class="board-native-port board-native-port-bottom" data-port-node-id="${node.id}" data-port-role="child" title="Länka till child"></div>` : '';
      const width = helpers.nodeWidth(runtime, node);
      const showSaveButton = !node.sourceWorkItemId;
      const saveLabel = node.savingToAdo ? 'Sparar...' : 'Spara';
      const saveDisabled = node.savingToAdo ? ' disabled' : '';
      const saveButton = showSaveButton ? `<button class="board-native-save" data-save-node-id="${node.id}"${saveDisabled} title="Spara till DevOps">${saveLabel}</button>` : '';
      const displayId = Number(node.sourceWorkItemId || 0) || Number(node.id);
      const scopeLabel = helpers.scopeLabel(node);
      const scopeLabelShort = helpers.shortLabel(scopeLabel || 'Projekt', 10);
      const status = helpers.statusMeta(node);
      const timeHandles = runtime.state.showTimeAxis
        ? `<div class="board-native-node-time-handle" data-time-node-id="${node.id}" data-time-side="start" title="Justera startdatum"></div><div class="board-native-node-time-handle" data-time-node-id="${node.id}" data-time-side="end" title="Justera slutdatum"></div>`
        : '';
      return `<div class="board-native-node ${className}${selectedClass}${dropTargetClass}" data-node-id="${node.id}" style="left:${node.x}px;top:${node.y}px;width:${width}px;z-index:${1000 + Math.round(node.y)};">
        ${parentPort}${childPort}${timeHandles}
        <button class="board-native-plus board-native-plus-sibling" data-sibling-node-id="${node.id}" title="Skapa syskon (${helpers.escHtml(node.type)})">+</button>
        ${childPlus}${collapseButton}
        <div class="board-native-node-head" data-drag-node-id="${node.id}">
          <span class="board-native-node-id" title="Status: ${helpers.escHtml(status.state)}"><span class="board-native-status-dot${status.tone ? ` status-${status.tone}` : ''}"></span>#${displayId}</span>
          <span title="${helpers.escHtml(scopeLabel || 'Projekt')}">${helpers.escHtml(scopeLabelShort)}${saveButton}</span>
        </div>
        <div class="board-native-node-title" data-title-node-id="${node.id}">${helpers.escHtml(node.title)}</div>
        <span class="board-native-node-sprint" title="Sprint">${helpers.escHtml(helpers.nodeSprint(node))}</span>
      </div>`;
    }).join('');

    return `<svg class="board-native-links">${baseLinks}${previewLink}</svg>${nodesHtml || '<div class="board-native-empty">Lägg till ett item från vänsterpanelen</div>'}${placementGhostHtml}`;
  }

  global.DevOpsBoardNativeView = Object.freeze({ renderTimeNodeRanges, pickNodesInMarquee, renderTimeAxisTicks, renderTimeMilestones, renderMarkersAndGuides, render });
})(window);
