(function initializeDevOpsSettingsView(global) {
  function createState() {
    let active = false;
    return Object.freeze({
      isActive: () => active,
      setActive: value => { active = !!value; },
    });
  }

  function columnRows(mode, columns, settings) {
    return columns.map(c =>
      `<label class="settings-col-row"><input type="checkbox" ${settings[c.key] ? 'checked' : ''} onchange="toggleColSetting('${mode}','${c.key}',this.checked)"> ${c.label}</label>`
    ).join('');
  }

  function statusRows(statusFilters, selectedStatuses) {
    return statusFilters.map(sf =>
      `<label class="settings-col-row"><input type="checkbox" ${selectedStatuses.has(sf.key) ? 'checked' : ''} onchange="toggleStatusSetting('${sf.key}',this.checked)"> ${sf.label} <span style="color:var(--muted);font-size:0.72rem;">(${sf.match.join(', ')})</span></label>`
    ).join('');
  }

  // Renders the whole Settings tab: appearance, tabs, audit/importer/portfolio shortcuts,
  // columns, states, T-shirt tables, overhead factors, Maconomy import and WSJF help.
  function renderSettingsPage(model) {
    const m = model;
    return `<div class="tsc-wrap">
    <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:2px solid var(--border);">
      <div style="margin-bottom:10px;">
        <div style="font-size:0.88rem;font-weight:700;color:var(--text);">Utseende</div>
        <div style="font-size:0.86rem;color:var(--muted);">Välj tema</div>
      </div>
      <div style="display:flex;justify-content:flex-start;gap:16px;">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:0.84rem;color:var(--text);">
          <input type="radio" name="themeRadio" value="bdo" ${m.theme === 'bdo' ? 'checked' : ''} onchange="setTheme('bdo')" /> ☀️ Ljust läge
        </label>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:0.84rem;color:var(--text);">
          <input type="radio" name="themeRadio" value="dark" ${m.theme === 'dark' ? 'checked' : ''} onchange="setTheme('dark')" /> 🌙 Mörkt
        </label>
      </div>
    </div>
    <div style="margin-bottom:24px;padding-bottom:24px;border-bottom:2px solid var(--border);">
      <div class="tsc-section-title">Flikar</div>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:0.84rem;color:var(--text);">
        <input type="checkbox" ${m.infoTabVisible ? 'checked' : ''} onchange="setInfoTabVisible(this.checked)" /> Visa Info-fliken
      </label>
    </div>
    <div style="margin-bottom:24px;padding-bottom:24px;border-bottom:2px solid var(--border);">
      <div class="tsc-section-title">Audit</div>
      <p style="font-size:0.78rem;color:var(--muted);margin:4px 0 12px;">Granska användare och roller per projekt/team för valda projekt.</p>
      <button class="btn btn-outline" id="settingsAuditBtn" onclick="showTab('audit')" style="width:auto;padding:6px 16px;font-size:0.84rem;" ${m.hasSelectedProjects ? '' : 'disabled'}>👥 Öppna Audit</button>
    </div>
    <div style="margin-bottom:24px;padding-bottom:24px;border-bottom:2px solid var(--border);">
      <div class="tsc-section-title">Importer</div>
      <p style="font-size:0.78rem;color:var(--muted);margin:4px 0 12px;">Skapa tickets i DevOps från en CSV- eller Excel-fil.</p>
      <button class="btn btn-outline" id="settingsImporterBtn" onclick="showTab('importer')" style="width:auto;padding:6px 16px;font-size:0.84rem;">📥 Öppna Importer</button>
    </div>
    <div style="margin-bottom:24px;padding-bottom:24px;border-bottom:2px solid var(--border);">
      <div class="tsc-section-title">Portfolio</div>
      <p style="font-size:0.78rem;color:var(--muted);margin:4px 0 12px;">Öppna portfolio-vyerna (Dashboard, Aktiva epics, Analys, Kalkyl, Kostnader).</p>
      <button class="btn btn-outline" id="settingsPortfolioBtn" onclick="setTopSection('portfolio');showTab('dashboard')" style="width:auto;padding:6px 16px;font-size:0.84rem;">🗂 Öppna Portfolio</button>
      <label style="display:flex;align-items:center;gap:8px;margin-top:12px;cursor:pointer;font-size:.84rem;color:var(--text);"><input type="checkbox" id="settingsPortfolioHeaderToggle" ${m.portfolioHeaderVisible ? 'checked' : ''} onchange="setPortfolioHeaderVisible(this.checked)">Visa Portfolio i headern</label>
    </div>
    <div style="margin-bottom:24px;padding-bottom:24px;border-bottom:2px solid var(--border);">
      <div class="tsc-section-title">Kolumner</div>
      <p style="font-size:0.78rem;color:var(--muted);margin:4px 0 12px;">Välj vilka kolumner som visas i normalt läge respektive fokusläge. Ändringen träder i kraft direkt.</p>
      <div class="settings-cols">
        <div class="settings-col-group">
          <h3>Normalt läge</h3>
          ${columnRows('normal', m.columns, m.columnSettings.normal)}
        </div>
        <div class="settings-col-group">
          <h3>Fokusläge</h3>
          ${columnRows('focus', m.columns, m.columnSettings.focus)}
        </div>
      </div>
    </div>
    <div style="margin-bottom:24px;padding-bottom:24px;border-bottom:2px solid var(--border);">
      <div class="tsc-section-title">Inkluderade states</div>
      <p style="font-size:0.78rem;color:var(--muted);margin:4px 0 12px;">Välj vilka states som inkluderas i listan. Ändringen träder i kraft direkt.</p>
      <div style="display:flex;flex-direction:column;gap:6px;">${statusRows(m.statusFilters, m.selectedStatuses)}</div>
      <div style="margin-top:14px;font-size:0.78rem;color:var(--muted);">
        <span style="font-weight:600;">Filtreras alltid bort:</span> ${m.excludedStates.join(', ')}
      </div>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
      <div class="tsc-section-title" style="margin-bottom:0;">T-shirt för <strong>Features och Stories</strong></div>
    </div>
    <table class="tsc-table">
      <thead>
        <tr>
          <th>T-shirt</th>
          <th style="text-align:right;">Fibonacci</th>
          <th style="text-align:right;">Feature size (veckor)</th>
          <th style="text-align:right;">Antal pers</th>
          <th style="text-align:right;">Manmånader</th>
          <th>Ticket size</th>
          <th>Kommentar</th>
        </tr>
      </thead>
      <tbody>${m.featureRowsHtml}</tbody>
    </table>
    ${m.editMode ? `<button class="btn btn-outline" onclick="resetTshirtData()" style="width:auto;padding:6px 16px;font-size:0.84rem;margin-top:12px;">↺ Återställ standardvärden</button>` : ''}
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid var(--border);">
      <div class="tsc-section-title">T-shirt för <strong>Epics (Manmånader)</strong></div>
      <table class="tsc-table">
        <thead>
          <tr>
            <th>T-shirt</th>
            <th style="text-align:right;">Manmånader</th>
            <th>Kommentar</th>
          </tr>
        </thead>
        <tbody>${m.epicRowsHtml}</tbody>
      </table>
      ${m.editMode ? `<button class="btn btn-outline" onclick="resetTshirt2Data()" style="width:auto;padding:6px 16px;font-size:0.84rem;margin-top:12px;">↺ Återställ standardvärden</button>` : ''}
    </div>
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid var(--border);">
      <div class="tsc-section-title">Overheadfaktor</div>
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;">
        <span style="font-size:0.84rem;color:var(--text);">Padding för QA, PL etc</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <input type="number" min="0" max="200" step="1"
            value="${m.qaPadding}"
            ${m.editMode ? `onchange="saveQaPadding(this.value);renderTshirtCalc()"` : 'disabled'}
            style="background:var(--surface2);border:1px solid var(--border);border-radius:4px;color:var(--accent2);font-family:'IBM Plex Mono',monospace;font-size:0.90rem;font-weight:700;padding:3px 6px;width:60px;outline:none;text-align:right;${m.editMode ? '' : 'opacity:0.5;cursor:default;'}" />
          <span style="font-size:0.84rem;color:var(--muted);">%</span>
          <span style="font-size:0.84rem;color:var(--muted);margin-left:4px;">→ multiplicerar Manmånader med <strong style="color:var(--accent2);">${(1 + m.qaPadding/100).toFixed(2)}x</strong> i Kalkyl</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid rgba(125,133,144,.15);">
        <span style="font-size:0.84rem;color:var(--text);">Månader per år (årspers)</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <input type="number" min="1" max="12" step="1"
            value="${m.monthsPerYear}"
            ${m.editMode ? `onchange="saveMonthsPerYear(this.value);renderTshirtCalc()"` : 'disabled'}
            style="background:var(--surface2);border:1px solid var(--border);border-radius:4px;color:var(--accent2);font-family:'IBM Plex Mono',monospace;font-size:0.90rem;font-weight:700;padding:3px 6px;width:60px;outline:none;text-align:right;${m.editMode ? '' : 'opacity:0.5;cursor:default;'}" />
          <span style="font-size:0.84rem;color:var(--muted);">mån</span>
          <span style="font-size:0.84rem;color:var(--muted);margin-left:4px;">→ Årspers = Manmånader / <strong style="color:var(--accent2);">${m.monthsPerYear}</strong> i Kalkyl</span>
        </div>
      </div>
    </div>
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid var(--border);">
      <div class="tsc-section-title">Importera Maconomy-namn</div>
      <div style="font-size:0.88rem;color:var(--muted);margin-bottom:12px;">Välj en Excel-fil (.xlsx). Kolumn A = Maconomy-kod (siffror), Kolumn B = Projektnamn. Resten ignoreras.</div>
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;background:var(--surface2);border:1px solid var(--border);border-radius:6px;padding:7px 14px;font-size:0.88rem;color:var(--text);transition:border-color .15s;"
          onmouseover="this.style.borderColor='var(--accent2)'" onmouseout="this.style.borderColor='var(--border)'">
          📂 Välj Excel-fil
          <input type="file" accept=".xlsx,.xls" style="display:none" onchange="importMaconomyExcel(this.files[0])">
        </label>
        <span id="maconomy-import-status" style="font-size:0.88rem;font-family:'IBM Plex Mono',monospace;color:var(--muted);"></span>
        ${(()=>{ const db = m.maconomyDb; const n = Object.keys(db).length; return n > 0
          ? `<span style="font-size:0.84rem;color:var(--muted);font-family:'IBM Plex Mono',monospace;">${n} koder lagrade
              <button onclick="if(confirm('Rensa all Maconomy-data?')){localStorage.removeItem('${m.maconomyStorageKey}');renderTshirtCalc();}"
                style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:0.7rem;margin-left:4px;">✕ Rensa</button>
            </span>`
          : ''; })()}
      </div>
      ${(()=>{ const db = m.maconomyDb; const entries = Object.entries(db).slice(0,5); return entries.length
        ? `<div style="margin-top:10px;"><table style="border-collapse:collapse;font-size:0.7rem;font-family:'IBM Plex Mono',monospace;">
            <tr><th style="text-align:left;color:var(--muted);padding:2px 12px 2px 0;">Kod</th><th style="text-align:left;color:var(--muted);">Namn</th></tr>
            ${entries.map(([k,v])=>`<tr><td style="padding:2px 12px 2px 0;color:var(--accent2);">${k}</td><td style="color:var(--text);">${v}</td></tr>`).join('')}
            ${Object.keys(db).length > 5 ? `<tr><td colspan="2" style="color:var(--muted);padding-top:4px;">… och ${Object.keys(db).length-5} till</td></tr>` : ''}
          </table></div>`
        : ''; })()}
    </div>
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid var(--border);">
      <div class="tsc-section-title">WSJF-uträkning</div>
      <div style="font-size:0.88rem;color:var(--text);line-height:1.6;background:rgba(88,166,255,.08);border-radius:6px;padding:12px;border-left:3px solid var(--accent2);">
        <div style="margin-bottom:8px;"><strong>Formel:</strong> WSJF = (BV + TC + RR) / Effort</div>
        <div style="margin-bottom:12px;"><strong>Skalor:</strong></div>
        <ul style="margin:0;padding-left:16px;font-family:'IBM Plex Mono',monospace;">
          <li><strong>BV</strong> (Business Value): 1–13 (Fibonacci)</li>
          <li><strong>TC</strong> (Time Criticality): 1–13 (Fibonacci)</li>
          <li><strong>RR</strong> (Risk Reduction/Enablement): 1–3 (High, Medium, Low)</li>
          <li><strong>Effort</strong> (Jobbstorlek): Valfritt positivt tal</li>
        </ul>
        <div style="margin-top:10px;font-size:0.84rem;color:var(--muted);">Högre WSJF-värde = högre prioritet.</div>
      </div>
    </div>
  </div>`;
  }

  global.DevOpsSettingsView = Object.freeze({ createState, renderSettingsPage });
})(window);
