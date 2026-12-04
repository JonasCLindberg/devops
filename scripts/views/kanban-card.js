(function initializeKanbanCard(global) {
  function render(item, options) {
    const {
      state,
      stateEsc,
      itemById,
      selected = false,
      updatedRecently = false,
      showDaysInState = false,
      helpers,
    } = options;
    const {
      escHtml,
      kanbanAssigneeText,
      kanbanAssigneeInitials,
      kanbanCardTypeIconMeta,
      kanbanParentText,
      kanbanProjectText,
      kanbanProjectColor,
      kanbanDaysInStateText,
      kanbanDaysInStateTone,
    } = helpers;

    const title = String(item?.fields?.['System.Title'] || '').trim() || `#${item.id}`;
    const assigneeFull = kanbanAssigneeText(item);
    const assignee = kanbanAssigneeInitials(assigneeFull);
    const typeIconMeta = kanbanCardTypeIconMeta(item);
    const typeIconHtml = typeIconMeta
      ? `<span class="kanban-card-type-icon kanban-card-type-icon-${typeIconMeta.key}" title="${escHtml(typeIconMeta.label)}">${typeIconMeta.icon}</span>`
      : '';
    const parentText = kanbanParentText(item, itemById);
    const project = kanbanProjectText(item);
    const projectColor = kanbanProjectColor(project);
    const changedDateText = item?.fields?.['System.ChangedDate'] ? new Date(item.fields['System.ChangedDate']).toLocaleString('sv-SE') : '–';
    const selectedClass = selected ? ' selected' : '';
    const updatedClass = updatedRecently ? ' updated-recently' : '';
    const updatedBadgeHtml = updatedRecently
      ? `<span class="kanban-card-updated-badge" title="Senast ändrad ${escHtml(changedDateText)}">Uppdaterad</span>`
      : '';
    const daysInStateText = kanbanDaysInStateText(item);
    const daysInStateTone = kanbanDaysInStateTone(item);
    const daysInStateHtml = showDaysInState
      ? `<span class="kanban-card-state-age${daysInStateTone ? ` ${daysInStateTone}` : ''}" title="Dagar i nuvarande state">${escHtml(daysInStateText)} d</span>`
      : '';

    return `<article class="kanban-card${selectedClass}${updatedClass}"
      data-item-id="${item.id}"
      style="--kanban-project-color:${projectColor};"
      draggable="true"
      onclick="kanbanOpenCard(event, ${item.id})"
      ondragstart="kanbanDragStart(event, ${item.id})"
      ondragend="kanbanDragEnd(event)"
      ondragover="kanbanDragOverCard(event, '${stateEsc}', ${item.id})"
      ondrop="kanbanDropOnCard(event, '${stateEsc}', ${item.id})"
      title="Klicka for detaljer. Dra for att flytta.">
      <div class="kanban-card-main">
        ${typeIconHtml}
        <div class="kanban-card-id">#${item.id}</div>
        <div class="kanban-card-title">${escHtml(title)}</div>
      </div>
      <div class="kanban-card-meta">
        <div class="kanban-card-assignee" title="${escHtml(assigneeFull)}">${escHtml(assignee)}</div>
        ${daysInStateHtml}
        ${updatedBadgeHtml}
      </div>
      <div class="kanban-card-parent" title="${escHtml(parentText)}">${escHtml(parentText)}</div>
    </article>`;
  }

  global.DevOpsKanbanCard = Object.freeze({ render });
})(window);