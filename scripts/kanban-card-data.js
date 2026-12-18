(function initializeDevOpsKanbanCardData(global) {
  const domain = global.DevOpsDomain;
  const DAY_MS = 86400000;
  const UNASSIGNED = 'Ej tilldelad';

  function assigneeText(item) {
    const raw = item?.fields?.['System.AssignedTo'];
    if (raw == null || raw === '') return UNASSIGNED;
    const text = typeof raw === 'object'
      ? String(raw.displayName || raw.name || raw.uniqueName || '').trim()
      : String(raw).trim();
    return text || UNASSIGNED;
  }

  // Short name shown on the card: the first part of an e-mail's local part, else the first word.
  function assigneeInitials(text) {
    const raw = String(text || '').trim();
    if (!raw || raw.toLowerCase() === UNASSIGNED.toLowerCase()) return UNASSIGNED;
    const cleaned = raw.replace(/<[^>]+>/g, ' ').replace(/[()]/g, ' ').trim();
    const emailMatch = cleaned.match(/([A-Za-z0-9._%+-]+)@/);
    if (emailMatch && emailMatch[1]) {
      const localParts = emailMatch[1].split(/[._-]+/).map(p => p.trim()).filter(Boolean);
      if (localParts.length >= 1) return localParts[0];
    }
    const parts = cleaned.split(/\s+/).map(p => p.trim()).filter(Boolean);
    return parts[0] || cleaned || UNASSIGNED;
  }

  function parentText(item, itemById) {
    const parentId = Number(item?.fields?.['System.Parent']);
    if (!Number.isFinite(parentId) || parentId <= 0) return '-';
    const parentTitle = String(itemById?.get(parentId)?.fields?.['System.Title'] || '').trim();
    return parentTitle || `#${parentId}`;
  }

  const TYPE_ICONS = Object.freeze({
    bug: Object.freeze({ icon: '🐞', key: 'bug', label: 'Bug' }),
    epic: Object.freeze({ icon: '👑', key: 'epic', label: 'Epic' }),
    feature: Object.freeze({ icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4"/></svg>', key: 'feature', label: 'Feature' }),
    issue: Object.freeze({ icon: '⚠', key: 'issue', label: 'Issue' }),
    task: Object.freeze({ icon: '☑', key: 'task', label: 'Task' }),
    'user story': Object.freeze({ icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C9.7 4.8 6.9 4 4 4a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1c2.9 0 5.7.8 8 2.5 2.3-1.7 5.1-2.5 8-2.5a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1c-2.9 0-5.7.8-8 2.5Z"/><path d="M12 6.5V21.5"/></svg>', key: 'story', label: 'User Story' }),
  });

  // Icon for the card's work item type; null for unknown types (and test cases/plans).
  function typeIconMeta(type) {
    const lower = String(type || '').trim().toLowerCase();
    if (!lower || lower.startsWith('test') || !Object.prototype.hasOwnProperty.call(TYPE_ICONS, lower)) return null;
    return { ...TYPE_ICONS[lower] };
  }

  // Stable data colors distinguish projects; they are not theme or status colors.
  const PROJECT_PALETTE = Object.freeze([
    '#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4',
    '#42d4f4', '#f032e6', '#bfef45', '#fabed4', '#469990',
    '#dcbeff', '#9a6324', '#800000', '#808000', '#000075', '#a9a9a9',
  ]);
  const NO_PROJECT_COLOR = 'hsl(210 12% 52%)';

  // Stable project colors: rebuild() assigns palette colors in sorted order; unknown projects
  // get the next color when first asked for and keep it until the next rebuild.
  function createProjectColors() {
    const colors = new Map();
    return {
      rebuild(projectNames) {
        const ordered = [...new Set((projectNames || []).filter(Boolean))]
          .sort((a, b) => a.localeCompare(b, 'sv-SE', { numeric: true, sensitivity: 'base' }));
        colors.clear();
        ordered.forEach((project, index) => colors.set(project, PROJECT_PALETTE[index % PROJECT_PALETTE.length]));
      },
      colorFor(project) {
        const text = String(project || '').trim();
        if (!text) return NO_PROJECT_COLOR;
        if (colors.has(text)) return colors.get(text);
        const fallback = PROJECT_PALETTE[(colors.size + 1) % PROJECT_PALETTE.length];
        colors.set(text, fallback);
        return fallback;
      },
    };
  }

  function revisionFieldValue(value) {
    if (value == null) return '';
    if (typeof value === 'object') {
      if (value.newValue != null) return value.newValue;
      if (value.value != null) return value.value;
    }
    return value;
  }

  // Whole days since the item entered its current state. New items count from creation; without
  // a matching revision the item's last change (or creation) date is used.
  function daysInCurrentState(item, revisions, nowMs = Date.now()) {
    const currentState = String(domain.workItemState(item) || '').trim();
    if (!currentState) return null;
    const daysSince = date => Math.max(0, Math.floor((nowMs - date.getTime()) / DAY_MS));

    if (currentState.toLowerCase() === 'new') {
      const createdDate = new Date(item?.fields?.['System.CreatedDate'] || '');
      return Number.isFinite(createdDate.getTime()) ? daysSince(createdDate) : null;
    }

    const timeline = (revisions || []).map((rev, idx) => {
      const state = String(revisionFieldValue(rev?.fields?.['System.State']) || '').trim();
      const changedDate = new Date(String(
        rev?.revisedDate || revisionFieldValue(rev?.fields?.['System.ChangedDate']) || rev?.changedDate || ''
      ).trim());
      if (!state || !Number.isFinite(changedDate.getTime())) return null;
      const revNumber = Number(rev?.rev || rev?.revisionNumber || 0) || idx;
      return { state, changedDate, revNumber, idx };
    })
      .filter(Boolean)
      .sort((a, b) => (a.changedDate.getTime() - b.changedDate.getTime()) || (a.revNumber - b.revNumber) || (a.idx - b.idx));

    let enteredAt = null;
    timeline.forEach((point, index) => {
      const previousState = index > 0 ? timeline[index - 1].state : '';
      if (point.state === currentState && previousState !== currentState) enteredAt = point.changedDate;
    });

    if (!enteredAt) {
      const fallbackDate = new Date(item?.fields?.['System.ChangedDate'] || item?.fields?.['System.CreatedDate'] || '');
      if (!Number.isFinite(fallbackDate.getTime())) return null;
      enteredAt = fallbackDate;
    }
    return daysSince(enteredAt);
  }

  function daysInStateTone(days) {
    if (!Number.isFinite(Number(days))) return '';
    const value = Number(days);
    if (value <= 5) return 'tone-green';
    if (value <= 15) return 'tone-yellow';
    if (value <= 30) return 'tone-red';
    return 'tone-purple';
  }

  const STATE_ORDER_CANONICAL = Object.freeze([
    'New', 'Pending', 'Waiting', 'Ready to start', 'In progress', 'Ready for test',
    'Ready for deploy to production', 'In production', 'Completed', 'Closed', 'Archived',
  ]);

  // Known states in workflow order (using the incoming spelling), then the rest alphabetically.
  function normalizeStateOrder(states) {
    const incoming = [...new Set((states || []).map(v => String(v || '').trim()).filter(Boolean))];
    if (!incoming.length) return [];
    const incomingByLower = new Map();
    incoming.forEach(s => {
      const key = s.toLowerCase();
      if (!incomingByLower.has(key)) incomingByLower.set(key, s);
    });
    const canonical = STATE_ORDER_CANONICAL.map(s => incomingByLower.get(s.toLowerCase())).filter(Boolean);
    const canonicalLower = new Set(canonical.map(s => s.toLowerCase()));
    const appended = incoming
      .filter(s => !canonicalLower.has(s.toLowerCase()))
      .sort((a, b) => a.localeCompare(b, 'sv-SE', { numeric: true, sensitivity: 'base' }));
    return [...canonical, ...appended];
  }

  // New order with the state moved one step left (direction < 0) or right; null when it cannot move.
  function moveStateInOrder(order, state, direction) {
    const key = String(state || '').trim();
    if (!key || !Number.isFinite(Number(direction))) return null;
    const idx = order.indexOf(key);
    if (idx < 0) return null;
    const nextIdx = idx + (Number(direction) < 0 ? -1 : 1);
    if (nextIdx < 0 || nextIdx >= order.length) return null;
    const copy = order.slice();
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    return copy;
  }

  // CSV (with BOM, CRLF) of the given cards. helpers: { org, descriptionText(html) }
  function csvContent(items, helpers) {
    const csvEscape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const headers = ['ID', 'Namn', 'Description', 'State', 'Type', 'Parent link'];
    const rows = (items || []).map(item => {
      const parentId = Number(domain.workItemParentId(item));
      const parentLink = parentId > 0 ? `https://dev.azure.com/${helpers.org}/_workitems/edit/${parentId}` : '';
      return [
        item.id,
        item.fields?.['System.Title'] || '',
        helpers.descriptionText(item.fields?.['System.Description']),
        domain.workItemState(item),
        domain.workItemType(item),
        parentLink,
      ].map(csvEscape).join(',');
    });
    return ['﻿' + headers.map(csvEscape).join(','), ...rows].join('\r\n');
  }

  global.DevOpsKanbanCardData = Object.freeze({
    UNASSIGNED,
    PROJECT_PALETTE,
    STATE_ORDER_CANONICAL,
    assigneeText,
    assigneeInitials,
    parentText,
    typeIconMeta,
    createProjectColors,
    revisionFieldValue,
    daysInCurrentState,
    daysInStateTone,
    normalizeStateOrder,
    moveStateInOrder,
    csvContent,
  });
})(window);
