(function initializeKostnadImportView(global) {
  function renderImportSection(options) {
    const { db, mappingMode, storageKey } = options;
    const mappingButton = mappingMode
      ? `<button onclick="kostnadMappingState.mappingMode=false;renderKostnader()" class="btn btn-outline" style="width:auto;padding:6px 18px;font-size:0.84rem;border-color:var(--accent2);color:var(--accent2);">✓ Klar</button>`
      : `<button onclick="kostnadMappingState.mappingMode=true;renderKostnader()" class="btn btn-outline" style="width:auto;padding:6px 18px;font-size:0.84rem;">🔗 Mappa epics mot Maconomy</button>`;
    const status = db ? `${db.rows.length} rader, ${db.months.length} månader inlästa` : 'Ingen data importerad';
    return `<div style="margin-bottom:4px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px;padding-bottom:8px;border-bottom:2px solid var(--border);">
        <div style="font-size:0.8rem;font-family:'Manrope',sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--accent2);">Importera kostnadsdata</div>${mappingButton}
      </div>
      <div style="font-size:0.86rem;color:var(--muted);margin-bottom:10px;">Excel-fil med Maconomy-koder i kolumn A och månadsdata i kolumnerna B→. Första numeriska raden med ÅÅÅÅ-MM som rubriker identifieras automatiskt.</div>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;background:var(--surface2);border:1px solid var(--border);border-radius:6px;padding:7px 14px;font-size:0.88rem;color:var(--text);transition:border-color .15s;" onmouseover="this.style.borderColor='var(--accent2)'" onmouseout="this.style.borderColor='var(--border)'">
          📂 Välj Excel-fil<input type="file" accept=".xlsx,.xls" style="display:none" onchange="importKostnadExcel(this.files[0])">
        </label>
        <span id="kostnad-import-status" style="font-size:0.88rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);">${status}</span>
        ${db ? `<button onclick="localStorage.removeItem('${storageKey}');renderKostnader();" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:0.7rem;">✕ Rensa</button>` : ''}
      </div>
    </div>`;
  }

  global.DevOpsKostnadImportView = Object.freeze({ renderImportSection });
})(window);