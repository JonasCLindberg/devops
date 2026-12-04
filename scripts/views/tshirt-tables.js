(function initializeTshirtTables(global) {
  const FEATURE_TSHIRT_CLASSES = {
    XS: 'tshirt-xs', S: 'tshirt-s', M: 'tshirt-m', L: 'tshirt-l',
    XL: 'tshirt-xl', XXL: 'tshirt-xxl', XXXL: 'tshirt-xxxl',
  };
  const EPIC_TSHIRT_CLASSES = {
    XS: 'tshirt-xs', S: 'tshirt-s', M: 'tshirt-m', L: 'tshirt-l',
    XL: 'tshirt-xl', XXL: 'tshirt-xxl',
  };

  function renderFeatureRows(data, editable) {
    return (data || []).map((row, index) => {
      const fte = (row.veckor * row.pers / 4.1).toFixed(1);
      const colorClass = FEATURE_TSHIRT_CLASSES[row.size] || '';
      const weeksCell = editable
        ? `<input class="tsc-input" type="number" min="0" step="0.5" value="${row.veckor}" onchange="updateTshirtField(${index},'veckor',this.value)" />`
        : `<span style="font-family:'IBM Plex Mono',monospace;">${row.veckor}</span>`;
      const peopleCell = editable
        ? `<input class="tsc-input" type="number" min="0" step="0.5" value="${row.pers}" onchange="updateTshirtField(${index},'pers',this.value)" />`
        : `<span style="font-family:'IBM Plex Mono',monospace;">${row.pers}</span>`;
      return `<tr>
        <td><span class="tsc-badge tshirt-badge ${colorClass}">${row.size}</span></td>
        <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:var(--muted);">${row.fibonacci}</td>
        <td style="text-align:right;">${weeksCell}</td>
        <td style="text-align:right;">${peopleCell}</td>
        <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:var(--accent2);">${fte}</td>
        <td style="font-family:'IBM Plex Mono',monospace;font-size:0.84rem;color:var(--muted);">${row.ticketSize}</td>
        <td style="font-size:0.84rem;color:var(--text);">${row.kommentar}</td>
      </tr>`;
    }).join('');
  }

  function renderEpicRows(data, editable) {
    return (data || []).map((row, index) => {
      const colorClass = EPIC_TSHIRT_CLASSES[row.size] || '';
      const fteCell = editable
        ? `<input class="tsc-input" type="number" min="0" step="1" value="${row.fte}" onchange="updateTshirt2Field(${index},'fte',this.value)" />`
        : `<span style="font-family:'IBM Plex Mono',monospace;">${row.fte}</span>`;
      return `<tr>
        <td><span class="tsc-badge tshirt-badge ${colorClass}">${row.size}</span></td>
        <td style="text-align:right;">${fteCell}</td>
        <td style="font-size:0.84rem;color:var(--text);">${row.kommentar}</td>
      </tr>`;
    }).join('');
  }

  global.DevOpsTshirtTables = Object.freeze({ renderFeatureRows, renderEpicRows });
})(window);