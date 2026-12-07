(function initializeDevOpsBoardModel(global) {
  // Data model and geometry for the native Board: nodes (Epic > Feature > Story > Task) placed on
  // a pannable canvas, optional X/Y marker axes and an optional time axis (weeks -> x position).
  // Functions take the board state (runtime.state) and mutate nodes in place where noted.
  const DAY_MS = 24 * 60 * 60 * 1000;
  const TYPE_ORDER = Object.freeze(['Epic', 'Feature', 'Story', 'Task']);
  const DEFAULT_NODE_WIDTH = 220;
  const MIN_NODE_WIDTH = 80;
  const NODE_HEIGHT_TO_CHILD_PORT = 92;
  const LINK_SNAP_DISTANCE = 26;
  const finiteOr = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

  function mapTypeToSpike(type) {
    const t = String(type || '').trim().toLowerCase();
    if (t === 'epic') return 'Epic';
    if (t === 'feature') return 'Feature';
    if (t === 'user story' || t === 'story') return 'Story';
    return 'Task';
  }

  function clampTimeWeekPx(value) {
    const px = Number(value);
    if (!Number.isFinite(px)) return 56;
    return Math.max(20, Math.min(300, px));
  }

  function defaultState() {
    return {
      version: 1,
      nodes: [],
      panX: 0,
      panY: 0,
      zoom: 1,
      idSeq: 1,
      showXAxis: false,
      showYAxis: false,
      xMarkers: [],
      yMarkers: [],
      markerSeq: 1,
      showTimeAxis: false,
      timeStartDate: '',
      timeEndDate: '',
      timeWeekPx: 56,
      timeMilestones: [],
      treeLayout: false,
      freeLayoutPositions: {},
      selectedSprints: [],
      boardJsonEditorVisible: false,
    };
  }

  // Board state from saved JSON (any version), with defaults for missing or invalid values.
  // Also reads the legacy field names showTimeline, timelineStartDate and timelineEndDate.
  function normalizeState(model) {
    const src = (model && typeof model === 'object') ? model : defaultState();
    const nodes = (Array.isArray(src.nodes) ? src.nodes : []).map((n, idx) => ({
      id: finiteOr(n.id, idx + 1),
      title: String(n.title || 'Nytt objekt'),
      type: mapTypeToSpike(n.type || 'Task'),
      x: finiteOr(n.x, 40 + idx * 26),
      y: finiteOr(n.y, 40 + idx * 20),
      parentId: finiteOr(n.parentId, null),
      collapsed: Boolean(n.collapsed),
      sourceWorkItemId: finiteOr(n.sourceWorkItemId, null),
      sprint: String(n.sprint || '').trim(),
      timeStartDate: String(n.timeStartDate || '').trim(),
      timeEndDate: String(n.timeEndDate || '').trim(),
      boardWidth: Number.isFinite(Number(n.boardWidth)) ? Math.max(MIN_NODE_WIDTH, Number(n.boardWidth)) : DEFAULT_NODE_WIDTH,
      sourceProject: String(n.sourceProject || '').trim(),
      linkedParentWorkItemId: finiteOr(n.linkedParentWorkItemId, null),
      savingToAdo: false,
    }));
    const maxId = nodes.reduce((m, n) => Math.max(m, Number(n.id) || 0), 0);
    return {
      version: 1,
      nodes,
      panX: finiteOr(src.panX, 0),
      panY: finiteOr(src.panY, 0),
      zoom: Number.isFinite(Number(src.zoom)) ? Math.max(0.4, Math.min(2.2, Number(src.zoom))) : 1,
      idSeq: Math.max(Number(src.idSeq) || 1, maxId + 1),
      showXAxis: Boolean(src.showXAxis || src.showTimeline),
      showYAxis: Boolean(src.showYAxis),
      xMarkers: Array.isArray(src.xMarkers) ? src.xMarkers.map((m, i) => ({ id: finiteOr(m.id, i + 1), x: finiteOr(m.x, 0), label: String(m.label || 'X') })) : [],
      yMarkers: Array.isArray(src.yMarkers) ? src.yMarkers.map((m, i) => ({ id: finiteOr(m.id, i + 1000), y: finiteOr(m.y, 0), label: String(m.label || 'Y') })) : [],
      markerSeq: finiteOr(src.markerSeq, 1),
      showTimeAxis: Boolean(src.showTimeAxis),
      timeStartDate: String(src.timeStartDate || src.timelineStartDate || '').trim(),
      timeEndDate: String(src.timeEndDate || src.timelineEndDate || '').trim(),
      timeWeekPx: clampTimeWeekPx(src.timeWeekPx),
      timeMilestones: Array.isArray(src.timeMilestones) ? src.timeMilestones.map((m, i) => ({
        id: finiteOr(m.id, i + 2000),
        date: String(m.date || m.time || '').trim(),
        label: String(m.label || m.text || 'Milstolpe'),
      })) : [],
      treeLayout: Boolean(src.treeLayout),
      freeLayoutPositions: (src.freeLayoutPositions && typeof src.freeLayoutPositions === 'object') ? src.freeLayoutPositions : {},
      selectedSprints: Array.isArray(src.selectedSprints) ? src.selectedSprints.map(s => String(s || '').trim()).filter(Boolean) : [],
      boardJsonEditorVisible: Boolean(src.boardJsonEditorVisible),
    };
  }

  // Serializable copy of the state (what is saved to DevOps).
  function snapshot(state) {
    return {
      version: 1,
      nodes: state.nodes.map(n => ({ ...n })),
      panX: state.panX,
      panY: state.panY,
      zoom: state.zoom,
      idSeq: state.idSeq,
      showXAxis: state.showXAxis,
      showYAxis: state.showYAxis,
      xMarkers: state.xMarkers.map(m => ({ ...m })),
      yMarkers: state.yMarkers.map(m => ({ ...m })),
      markerSeq: state.markerSeq,
      showTimeAxis: !!state.showTimeAxis,
      timeStartDate: String(state.timeStartDate || ''),
      timeEndDate: String(state.timeEndDate || ''),
      timeWeekPx: clampTimeWeekPx(state.timeWeekPx),
      timeMilestones: (state.timeMilestones || []).map(m => ({ ...m })),
      treeLayout: !!state.treeLayout,
      freeLayoutPositions: { ...(state.freeLayoutPositions || {}) },
      selectedSprints: Array.isArray(state.selectedSprints) ? state.selectedSprints.slice() : [],
    };
  }

  function typeIndex(type) {
    return TYPE_ORDER.indexOf(mapTypeToSpike(type));
  }

  // Child type created under a node (Task has none).
  function nextType(type) {
    const idx = typeIndex(type);
    if (idx < 0 || idx >= TYPE_ORDER.length - 1) return null;
    return TYPE_ORDER[idx + 1];
  }

  function nodeWidth(node) {
    return Number.isFinite(Number(node.boardWidth)) ? Math.max(MIN_NODE_WIDTH, Number(node.boardWidth)) : DEFAULT_NODE_WIDTH;
  }

  // All nodes below rootId (depth-first). Visited nodes are skipped so a corrupt saved state with a
  // parent cycle (A -> B -> A, or a node that is its own parent) cannot loop forever.
  function descendants(state, rootId) {
    const out = [];
    const visited = new Set([rootId]);
    const stack = [rootId];
    while (stack.length) {
      const pid = stack.pop();
      state.nodes.forEach(n => {
        if (n.parentId === pid && !visited.has(n.id)) {
          visited.add(n.id);
          out.push(n.id);
          stack.push(n.id);
        }
      });
    }
    return out;
  }

  // A parent must be exactly one level above the child and not one of the child's descendants.
  function canParent(state, parentNode, childNode) {
    if (!parentNode || !childNode || parentNode.id === childNode.id) return false;
    const parentIdx = typeIndex(parentNode.type);
    const childIdx = typeIndex(childNode.type);
    if (parentIdx < 0 || childIdx < 0 || parentIdx !== childIdx - 1) return false;
    return !descendants(state, childNode.id).includes(parentNode.id);
  }

  // Connection points: "parent" at the node's top centre, "child" at its bottom centre.
  function portPoint(node, role) {
    return {
      x: node.x + (nodeWidth(node) / 2),
      y: role === 'parent' ? node.y : (node.y + NODE_HEIGHT_TO_CHILD_PORT),
    };
  }

  function nodeSprint(node) {
    const direct = String(node?.sprint || '').trim();
    if (!direct) return 'Ej satt';
    const parts = direct.split('\\').filter(Boolean);
    return parts.length ? parts[parts.length - 1] : direct;
  }

  // Nodes shown: completed ones only when showCompleted, only selected sprints (if any), and not
  // below a collapsed node. options: { showCompleted, isCompleted(node) }
  function visibleNodeIds(state, options) {
    const selectedSprints = new Set((state.selectedSprints || []).map(s => String(s || '').trim()).filter(Boolean));
    const shown = state.nodes
      .filter(n => options.showCompleted || !options.isCompleted(n))
      .filter(n => !selectedSprints.size || selectedSprints.has(nodeSprint(n)));
    const hidden = new Set();
    shown.forEach(node => {
      if (node.collapsed) descendants(state, node.id).forEach(id => hidden.add(id));
    });
    return new Set(shown.filter(n => !hidden.has(n.id)).map(n => n.id));
  }

  // Closest visible node whose opposite port is within snapping distance of (x, y) and that can be
  // linked to the source node from the dragged port.
  function findLinkTarget(state, sourceNode, sourcePort, x, y, visibleIds) {
    const targetPort = sourcePort === 'child' ? 'parent' : 'child';
    let best = null;
    let bestDist = Infinity;
    state.nodes.forEach(candidate => {
      if (!visibleIds.has(candidate.id) || candidate.id === sourceNode.id) return;
      const valid = sourcePort === 'child' ? canParent(state, sourceNode, candidate) : canParent(state, candidate, sourceNode);
      if (!valid) return;
      const p = portPoint(candidate, targetPort);
      const d2 = ((x - p.x) ** 2) + ((y - p.y) ** 2);
      if (d2 < bestDist) {
        bestDist = d2;
        best = candidate;
      }
    });
    return bestDist > LINK_SNAP_DISTANCE * LINK_SNAP_DISTANCE ? null : best;
  }

  const rightMost = nodes => nodes.reduce((m, s) => ((s.x > m.x) ? s : m), nodes[0]);

  function siblingPosition(state, node) {
    const siblings = state.nodes.filter(n => n.parentId === node.parentId && n.id !== node.id);
    if (!siblings.length) return { x: node.x + 34, y: node.y + 18 };
    const last = rightMost(siblings);
    return { x: last.x + nodeWidth(node) + 18, y: last.y + 14 };
  }

  function childPosition(state, node) {
    const children = state.nodes.filter(n => n.parentId === node.id);
    if (!children.length) return { x: node.x + 28, y: node.y + 126 };
    const last = rightMost(children);
    return { x: last.x + nodeWidth(node) + 18, y: last.y };
  }

  // ── Time axis ──
  function isoDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function parseIsoDate(value) {
    const s = String(value || '').trim();
    if (!s) return NaN;
    const ms = Date.parse(`${s}T00:00:00Z`);
    return Number.isFinite(ms) ? ms : NaN;
  }

  // Monday 00:00 UTC of the week containing ms (NaN for an invalid time).
  function startOfWeekMs(ms) {
    const d = new Date(ms);
    if (!Number.isFinite(d.getTime())) return NaN;
    const diff = (d.getUTCDay() + 6) % 7;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - (diff * DAY_MS);
  }

  // Visible period: the board's start/end dates, defaulting to today + 90 days; an end before the
  // start becomes start + 30 days.
  function timeRange(state, nowMs = Date.now()) {
    const today = new Date(nowMs);
    const fallbackStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const startMs = parseIsoDate(state.timeStartDate);
    const endMs = parseIsoDate(state.timeEndDate);
    const s = Number.isFinite(startMs) ? startMs : fallbackStart;
    const eRaw = Number.isFinite(endMs) ? endMs : fallbackStart + 90 * DAY_MS;
    return { startMs: s, endMs: eRaw <= s ? s + 30 * DAY_MS : eRaw };
  }

  function timeBoardBounds(state, nowMs) {
    const { startMs, endMs } = timeRange(state, nowMs);
    const left = 40;
    const weeks = Math.max(1, (endMs - startMs) / (7 * DAY_MS));
    return { left, right: left + Math.max(240, Math.round(weeks * clampTimeWeekPx(state?.timeWeekPx))) };
  }

  function dateToBoardX(state, dateMs, nowMs) {
    const { startMs, endMs } = timeRange(state, nowMs);
    const { left, right } = timeBoardBounds(state, nowMs);
    return left + (right - left) * ((dateMs - startMs) / Math.max(1, endMs - startMs));
  }

  function boardXToDate(state, boardX, nowMs) {
    const { startMs, endMs } = timeRange(state, nowMs);
    const { left, right } = timeBoardBounds(state, nowMs);
    return startMs + (endMs - startMs) * ((boardX - left) / Math.max(1, right - left));
  }

  // Places and sizes a node from its start/end dates (mutates the node).
  function syncNodeFromDates(state, node, nowMs) {
    const s = parseIsoDate(node.timeStartDate);
    const e = parseIsoDate(node.timeEndDate);
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return;
    node.x = dateToBoardX(state, s, nowMs);
    node.boardWidth = Math.max(MIN_NODE_WIDTH, dateToBoardX(state, e, nowMs) - node.x);
  }

  // Updates a node's start/end dates from its position when the time axis is on (mutates the node).
  function syncNodeDatesFromLayout(state, node, nowMs) {
    if (!state.showTimeAxis) return;
    node.timeStartDate = isoDate(boardXToDate(state, node.x, nowMs));
    node.timeEndDate = isoDate(boardXToDate(state, node.x + nodeWidth(node), nowMs));
  }

  // ── Layout ──
  // Centres a parent's children in one row below it (mutates the children).
  function layoutChildrenSymmetric(state, parentNode) {
    if (!parentNode) return;
    const children = state.nodes.filter(n => n.parentId === parentNode.id).sort((a, b) => (a.x - b.x) || (a.id - b.id));
    if (!children.length) return;
    const siblingGap = 26;
    const widths = children.map(nodeWidth);
    const totalWidth = widths.reduce((sum, w) => sum + w, 0) + (Math.max(0, children.length - 1) * siblingGap);
    let cursorX = parentNode.x + (nodeWidth(parentNode) / 2) - (totalWidth / 2);
    children.forEach((child, idx) => {
      child.x = cursorX;
      child.y = parentNode.y + 126;
      if (state.showTimeAxis) syncNodeDatesFromLayout(state, child);
      cursorX += widths[idx] + siblingGap;
    });
  }

  function captureFreeLayout(state) {
    const map = {};
    state.nodes.forEach(n => { map[n.id] = { x: n.x, y: n.y }; });
    state.freeLayoutPositions = map;
  }

  // Restores positions saved before tree layout; true when at least one node moved.
  function restoreFreeLayout(state) {
    const map = state.freeLayoutPositions || {};
    let any = false;
    state.nodes.forEach(n => {
      const p = map[n.id];
      if (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y))) {
        n.x = Number(p.x);
        n.y = Number(p.y);
        any = true;
      }
    });
    return any;
  }

  // Tidy tree layout: each subtree gets the width of its widest level, parents are centred above
  // their children, roots are placed left to right. Cycles are cut; unplaced nodes are stacked.
  function applyTreeLayout(state) {
    const nodes = state.nodes || [];
    if (!nodes.length) return;
    const byId = new Map(nodes.map(n => [n.id, n]));
    const childrenMap = new Map();
    nodes.forEach(n => childrenMap.set(n.id, []));
    nodes.forEach(n => {
      if (n.parentId != null && childrenMap.has(n.parentId) && byId.has(n.parentId)) childrenMap.get(n.parentId).push(n);
    });
    const sortNodes = (a, b) => (a.x - b.x) || (a.y - b.y) || (a.id - b.id);
    childrenMap.forEach(list => list.sort(sortNodes));
    const roots = nodes.filter(n => !Number.isFinite(Number(n.parentId)) || !byId.has(Number(n.parentId))).sort(sortNodes);

    const siblingGap = 34;
    const rootGap = 84;
    const levelGap = 190;
    const startX = 80;
    const startY = 90;
    const widthMemo = new Map();
    const placed = new Set();
    const childrenOf = parentId => (childrenMap.get(parentId) || []).slice().sort(sortNodes);

    const subtreeWidth = (node, pathSet) => {
      if (widthMemo.has(node.id)) return widthMemo.get(node.id);
      if (pathSet.has(node.id)) return nodeWidth(node);
      pathSet.add(node.id);
      const ownWidth = nodeWidth(node);
      const children = childrenOf(node.id);
      if (!children.length) {
        pathSet.delete(node.id);
        widthMemo.set(node.id, ownWidth);
        return ownWidth;
      }
      let sumChildren = 0;
      children.forEach((child, idx) => {
        sumChildren += subtreeWidth(child, pathSet);
        if (idx < children.length - 1) sumChildren += siblingGap;
      });
      pathSet.delete(node.id);
      const result = Math.max(ownWidth, sumChildren);
      widthMemo.set(node.id, result);
      return result;
    };

    const placeNode = (node, left, depth, pathSet) => {
      if (pathSet.has(node.id)) return;
      pathSet.add(node.id);
      placed.add(node.id);
      node.x = left + ((subtreeWidth(node, new Set()) - nodeWidth(node)) / 2);
      node.y = startY + (depth * levelGap);
      let cursor = left;
      childrenOf(node.id).forEach(child => {
        const childWidth = subtreeWidth(child, new Set());
        placeNode(child, cursor, depth + 1, pathSet);
        cursor += childWidth + siblingGap;
      });
      pathSet.delete(node.id);
    };

    let cursor = startX;
    roots.forEach(root => {
      const rootWidth = subtreeWidth(root, new Set());
      placeNode(root, cursor, 0, new Set());
      cursor += rootWidth + rootGap;
    });

    let fallbackY = startY + levelGap;
    nodes.forEach(node => {
      if (placed.has(node.id)) return;
      node.x = startX;
      node.y = fallbackY;
      fallbackY += levelGap;
    });
  }

  // ── Commands (mutate the state; undo, rendering and messages stay with the caller) ──
  // New node next to base: a sibling of the same type, or (asChild) a child of the next type.
  // Inherits project, sprint, dates and width. Returns the node, or null when base has no child type.
  function addNodeFrom(state, base, { asChild }) {
    const type = asChild ? nextType(base.type) : base.type;
    if (!type) return null;
    const pos = asChild ? childPosition(state, base) : siblingPosition(state, base);
    const node = {
      id: state.idSeq++,
      title: `New ${type}`,
      type,
      x: pos.x,
      y: pos.y,
      parentId: asChild ? base.id : (base.parentId || null),
      sourceWorkItemId: null,
      sourceProject: String(base.sourceProject || ''),
      linkedParentWorkItemId: null,
      sprint: nodeSprint(base),
      timeStartDate: String(base.timeStartDate || ''),
      timeEndDate: String(base.timeEndDate || ''),
      boardWidth: nodeWidth(base),
    };
    state.nodes.push(node);
    if (asChild) base.collapsed = false;
    if (state.showTimeAxis && (!node.timeStartDate || !node.timeEndDate)) syncNodeDatesFromLayout(state, node);
    if (state.treeLayout) applyTreeLayout(state);
    return node;
  }

  // Removes the nodes and everything below them; children of removed nodes become roots.
  function deleteNodesWithDescendants(state, ids) {
    const all = new Set();
    ids.forEach(id => {
      all.add(id);
      descendants(state, id).forEach(d => all.add(d));
    });
    state.nodes = state.nodes.filter(n => !all.has(n.id));
    state.nodes.forEach(n => {
      if (n.parentId != null && all.has(n.parentId)) n.parentId = null;
    });
    if (state.treeLayout) applyTreeLayout(state);
  }

  // Removes selected X/Y markers and time milestones. Sets: { x, y, time }.
  function deleteMarkers(state, { x, y, time }) {
    if (x.size) state.xMarkers = state.xMarkers.filter(m => !x.has(m.id));
    if (y.size) state.yMarkers = state.yMarkers.filter(m => !y.has(m.id));
    if (time.size) state.timeMilestones = state.timeMilestones.filter(m => !time.has(m.id));
  }

  // New week width after a +/- step, or null when it does not change (limits reached, bad step).
  function nextTimeWeekPx(state, delta) {
    const step = Number(delta);
    if (!Number.isFinite(step) || !step) return null;
    const prev = clampTimeWeekPx(state.timeWeekPx);
    const next = clampTimeWeekPx(prev + step);
    return next === prev ? null : next;
  }

  // Before rescaling the time axis: nodes without valid dates get dates from their current
  // position so they keep their place on screen.
  function setTimeWeekPx(state, weekPx) {
    if (state.showTimeAxis) {
      state.nodes.forEach(n => {
        const s = parseIsoDate(n.timeStartDate);
        const e = parseIsoDate(n.timeEndDate);
        if (!n.timeStartDate || !n.timeEndDate || !Number.isFinite(s) || !Number.isFinite(e) || e <= s) {
          syncNodeDatesFromLayout(state, n);
        }
      });
    }
    state.timeWeekPx = weekPx;
  }

  // Turning the time axis on fixes the period and gives every node dates from its position.
  function setTimeAxis(state, on, nowMs) {
    state.showTimeAxis = on;
    if (!on) return;
    const { startMs, endMs } = timeRange(state, nowMs);
    state.timeStartDate = isoDate(startMs);
    state.timeEndDate = isoDate(endMs);
    state.nodes.forEach(n => {
      n.timeStartDate = isoDate(boardXToDate(state, n.x, nowMs));
      n.timeEndDate = isoDate(boardXToDate(state, n.x + nodeWidth(n), nowMs));
    });
  }

  // Zoom and pan that fit all nodes into the viewport (with 40px margin each side).
  function fitView(state, viewportWidth, viewportHeight) {
    const nodes = state.nodes;
    if (!nodes.length) return { zoom: 1, panX: 0, panY: 0 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach(n => {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + nodeWidth(n));
      maxY = Math.max(maxY, n.y + NODE_HEIGHT_TO_CHILD_PORT);
    });
    const bw = Math.max(80, maxX - minX + 80);
    const bh = Math.max(80, maxY - minY + 80);
    const zoom = Math.max(0.4, Math.min(2.2, Math.min(viewportWidth / bw, viewportHeight / bh)));
    return {
      zoom,
      panX: (viewportWidth - (maxX - minX) * zoom) / 2 - minX * zoom,
      panY: (viewportHeight - (maxY - minY) * zoom) / 2 - minY * zoom,
    };
  }

  // Adds work items (with relative positions) at (boardX, boardY). Parents are resolved among
  // existing and newly added nodes. Below the top level, and top-level epics, start collapsed.
  // helpers: { getProject(item, fallback), sprintName(item) }. Returns { addedIds, rootNodeId }.
  function placeWorkItems(state, pending, boardX, boardY, helpers) {
    const wiIdToNodeId = new Map();
    state.nodes.forEach(n => {
      if (n.sourceWorkItemId) wiIdToNodeId.set(n.sourceWorkItemId, n.id);
    });
    const prepared = pending.descriptors.map(desc => {
      const nodeId = state.idSeq++;
      wiIdToNodeId.set(desc.wi.id, nodeId);
      return { desc, nodeId };
    });
    prepared.forEach(({ desc, nodeId }) => {
      const wi = desc.wi;
      const node = {
        id: nodeId,
        title: wi.fields['System.Title'] || `#${wi.id}`,
        type: desc.nodeType,
        x: boardX + desc.relX,
        y: boardY + desc.relY,
        parentId: desc.wiParentId ? (wiIdToNodeId.get(desc.wiParentId) ?? null) : null,
        sourceWorkItemId: wi.id,
        sourceProject: helpers.getProject(wi, ''),
        linkedParentWorkItemId: finiteOr(desc.wiParentId, null),
        sprint: helpers.sprintName(wi),
        timeStartDate: isoDate(desc.rawStart),
        timeEndDate: isoDate(desc.rawEnd),
        boardWidth: DEFAULT_NODE_WIDTH,
        collapsed: (desc.depth >= 1) || (desc.depth === 0 && desc.nodeType === 'Epic'),
      };
      state.nodes.push(node);
      if (state.showTimeAxis && (!node.timeStartDate || !node.timeEndDate)) syncNodeDatesFromLayout(state, node);
      if (state.showTimeAxis) syncNodeFromDates(state, node);
    });
    if (state.treeLayout) applyTreeLayout(state);
    const root = prepared.find(p => Number(p.desc.wi.id) === Number(pending.rootWorkItemId));
    return { addedIds: prepared.map(p => p.nodeId), rootNodeId: root ? root.nodeId : null };
  }

  // Removes nodes linked to a deleted work item; true when any were removed.
  function removeWorkItemNodes(state, workItemId) {
    const before = state.nodes.length;
    state.nodes = state.nodes.filter(n => n.sourceWorkItemId !== workItemId);
    return state.nodes.length !== before;
  }

  global.DevOpsBoardModel = Object.freeze({
    addNodeFrom,
    deleteNodesWithDescendants,
    deleteMarkers,
    nextTimeWeekPx,
    setTimeWeekPx,
    setTimeAxis,
    fitView,
    placeWorkItems,
    removeWorkItemNodes,
    TYPE_ORDER,
    mapTypeToSpike,
    clampTimeWeekPx,
    defaultState,
    normalizeState,
    snapshot,
    typeIndex,
    nextType,
    nodeWidth,
    descendants,
    canParent,
    portPoint,
    nodeSprint,
    visibleNodeIds,
    findLinkTarget,
    siblingPosition,
    childPosition,
    isoDate,
    parseIsoDate,
    startOfWeekMs,
    timeRange,
    timeBoardBounds,
    dateToBoardX,
    boardXToDate,
    syncNodeFromDates,
    syncNodeDatesFromLayout,
    layoutChildrenSymmetric,
    captureFreeLayout,
    restoreFreeLayout,
    applyTreeLayout,
  });
})(window);
