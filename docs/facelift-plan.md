# Facelift – plan och instruktioner för resten

Mål: appen ska se ut som mockupen "Backlog – ny layout" och vyerna Roadmap, Dashboard och Board på
canvasen <https://claude.ai/artifact/Q169kb89KdbmhX9CVDhfG4>. Planen gäller `main` i
`/Users/jonas.lindberg/Code/work/Devops` (`bdo-devops-gui.html`, `bdo-devops-gui.css`, `scripts/`).

Samma arbetssätt som i `CLAUDE.md`: ett område per steg, inga beteendeändringar i samma steg som kod flyttas,
`python3 scripts/run_tests.py` och `git diff --check` före varje incheckning.

## Läget i koden (2026-12-08, okommitterat)

| Område | Status |
|---|---|
| Typsnitt | Klart. Manrope och IBM Plex Mono laddas. |
| Designvärden | Delvis/Step 3 klart för huvudytorna. Designtokens finns för font, storlek, spacing, radius och skuggor. Återstående inline-stilar begränsas av tester och består främst av dynamiska bredder/positioner i Board, Timeline och rankningsvyer. Skalorna används i hela CSS och i många vybrickor. |
| Trasig stil | Kvar, men har flyttat till `scripts/views/roadmap-view.js:150` (`text-align:lefttmily:…`). |
| Mindre "terminal" | Inte påbörjat. `IBM Plex Mono` används på 142 ställen och `uppercase` på 58, ungefär som tidigare. |
| Layout | Inte i koden. Den gamla rubriken, flikraden med emoji (`bdo-devops-gui.html:213–232`) och sidopanelen med PAT finns kvar. |
| Teman | `bdo` är standard, `dark` finns och `light` är äldre. Det finns fortfarande 23 regler för `body.light-mode .x` och 22 för `body.bdo-mode .x`. |

Om du har gjort steg som inte syns ovan, till exempel i en annan branch eller utan att spara, kontrollera det
först och stryk dem nedan.

**Steg 0:** checka in det du redan gjort (tokens och typsnitt) som en egen commit innan du börjar på stegen
nedan.

---

## Steg 1 – Rätta den trasiga stilen

- **Fil:** `scripts/views/roadmap-view.js:150`
- **Gör:** byt `text-align:lefttmily:'IBM Plex Mono',monospace;` mot `text-align:left;font-family:var(--font-mono);`.
  Variabeln skapas i steg 2. Gör du det här steget först kan du skriva `'IBM Plex Mono',monospace` direkt.
- **Klart när:** rubriken "Tema / Projekt" i Roadmap är vänsterställd och i mono.

## Steg 2 – Typsnitt som variabler, och mindre "terminal"

- **Fil:** `bdo-devops-gui.css`
- **Gör:**
  1. Lägg till `--font-ui: 'Manrope', system-ui, sans-serif;` och `--font-mono: 'IBM Plex Mono', ui-monospace, monospace;`
     i `:root`.
  2. Byt alla `font-family: 'IBM Plex Mono', monospace` och `'Manrope', sans-serif` mot variablerna, även i
     `scripts/views/*.js` och i inline-stilar i HTML-filen.
  3. Gå igenom alla användningar av `var(--font-mono)` och behåll mono bara för ID, datum, siffror, effort,
     sökvägar och commit-hashar. Allt annat (flikar, knappar, etiketter, rubriker, menyer) blir `var(--font-ui)`.
  4. Lägg `font-variant-numeric: tabular-nums;` på de ställen som behåller mono för siffror.
  5. Ta bort `text-transform: uppercase` och den bredare `letter-spacing` från flikar, knappar och
     tabellrubriker. Behåll versaler bara för små sektionsetiketter (`.section-label`, menygrupper), då med
     `font-size: var(--fs-xs); letter-spacing: .06em; font-weight: 600`.
- **Klart när:** `grep -c "IBM Plex Mono"` ger 1 träff i CSS-filen (variabeln) och högst några i `scripts/`, och
  `grep -c uppercase bdo-devops-gui.css` ger under 10.

## Steg 3 – Använd skalorna överallt — KLART

Strukturellt klart för huvudytorna. Dynamiska `left`, `top`, bredder och procentvärden kan fortsätta vara inline eftersom de beräknas per data; statiska layout-, font-, spacing-, radius- och hoverregler är flyttade till tokens/klasser.

Gör ett område per commit, i den här ordningen: rubrik och sidopanel, flikrad och verktygsfält, tabeller,
märken, dialoger, och sist en vy i taget.

- **Gör:**
  - `font-size` → närmaste `--fs-*`. Lägg till `--fs-2xl: 1.5rem` för sidrubriker. Värden som inte passar ska
    avrundas, inte få egna variabler.
  - `padding`, `margin` och `gap` i px → `--space-*`.
  - `border-radius` → `--radius-sm` (märken), `--radius-md` (knappar och fält), `--radius-lg` (kort och
    paneler). Lägg till `--radius-xl: 12px` för stora kort och `999px` för chips.
  - Hårdkodade hexfärger → `--text`, `--muted`, `--border`, `--surface*` eller `--tone-*`.
- **Inline-stilar:** flytta `style="…"` i HTML-filen och i genererad HTML i `scripts/views/*.js` till klasser.
  Börja med de mest upprepade mönstren, till exempel `font-size:0.84rem`, `color:var(--muted)` och
  flexrader. Ta också bort `onmouseover`/`onmouseout`-stylingen på `#globalEditBtn` och `#settingsNavBtn`
  och använd `.btn-outline` i stället.
- **Klart när:** hexfärger i CSS-filen finns bara i temablocken, och antalet `style="` har minskat tydligt
  per vy. Lägg gärna in räknare i `run_tests.py` som får sjunka men aldrig öka, på samma sätt som
  storleksgränserna.

## Steg 4 – Teman: bara variabler — KLART

- **Fil:** `bdo-devops-gui.css`, `scripts/ui-preferences.js`
- **Gör:**
  1. Ge `body.bdo-mode` mockupens ljusa palett: `--bg:#f5f6f8; --surface:#ffffff; --surface2:#f0f2f5;
     --border:#e2e5ea; --text:#14171c; --muted:#5a6371; --accent:#0b5cad; --brand:#d4122f`. Tonerna
     (`--tone-*-bg/fg`) hämtar du från "Designvärden" på canvasen.
  2. Ge mörkt läge (`:root`) mockupens mörka palett: `--bg:#0d1015; --surface:#141920; --border:#252c36;
     --text:#e8ecf1; --accent:#4d94e6`.
  3. Skriv om de 23 + 22 reglerna `body.light-mode .x` och `body.bdo-mode .x` så att komponenten använder en
     variabel och temat bara sätter den.
  4. Ta bort `light-mode`. `themeFromStorage` gör redan om `light` till `bdo`. Ta bort CSS-blocket och
     klassen i `THEME_CLASSES`, och sök efter `light-mode` i `bdo-devops-gui.html` (rad cirka 6563 och 6803).
  5. Ersätt `--accent2` (cyan) med `--accent` där det betyder "valt" eller "klickbart". Ersätt sedan
     `--select-color` med `--accent` och `--select-fill` med `--accent-soft`.
- **Klart när:** inga selektorer som `body.<tema> .något` finns kvar, och båda temana ser ut som mockupen.
  Kontrollera kontrasten för text i `--muted` mot `--surface` (minst 4.5:1).

## Steg 5 – Komponenter — KLART

- **Fil:** `bdo-devops-gui.css` (`.btn` cirka rad 709, fält cirka 425, `table`/`th`/`td` cirka 3018 och 3494,
  `.badge` cirka 3516)
- **Gör:**
  - **Knappar:** höjd 36px, `--radius-md`, vikt 500. Ge `.btn-primary`, `.btn-outline` och `.btn-ghost` egna
    hover-färger i stället för `opacity: .88`. Lägg till `.btn-danger` (ljus röd bakgrund, röd text) och
    `.btn-icon` (36×36).
  - **Fält:** höjd 36px, kant `--border-strong`, fokus med kant `--accent` och
    `box-shadow: 0 0 0 3px var(--ring)`.
  - **Fokus:** en gemensam regel för `:focus-visible` på `button`, `a`, `[tabindex]`, `.tab-btn` och
    `.nav-item`: `outline: 2px solid var(--accent); outline-offset: 2px`.
  - **Tabeller:** rubriker som stannar kvar vid scroll (`position: sticky; top: 0`), rubriktext i `--fs-sm`
    med vikt 600 och färg `--muted`, utan versaler. Raderna får en hover-färg och markering med
    `box-shadow: inset 3px 0 0 var(--accent)` på första cellen. Lägg till klassen `.dense` för kompakta rader.
  - **Märken:** höjd 22px, `--radius-sm`, vikt 600. Status får en prick (`.dot`) före texten. Prio visas som
    prick och text utan bakgrund.
  - **Chips:** ny klass `.chip` (30px, rund) med läget `.on` (fylld med `--text`), för filter och gruppering.
  - **Segmentväljare:** ny klass `.seg` / `.seg-btn` för till exempel Estimates/Tickets och Luftig/Kompakt.
    Låt `.status-right-tab-btn` och `.project-mode-btn` använda den.
- **Klart när:** alla knappar och fält i Inställningar, Backlog och Status ser ut som i "Designvärden", och
  Tab ger en synlig fokusring överallt.

## Steg 6 – Ikoner i stället för emoji — VISUELLT ÅTERSTÄLLT

- **Ny fil:** `scripts/icons.js`, som exponerar `DevOpsIcons.svg(name, size)`. Den returnerar inline-SVG med
  `stroke="currentColor"` och `aria-hidden="true"`. Ta sökvägarna från mockupen (Lucide-liknande, 24×24).
- **Gör:** byt emoji i flikar, knappar (`✎ Editera`, `⚙ Inställningar`, `🔍 Hämta data`, `⟳`, `‹`) och
  verktygsfält mot ikoner. Lägg till `aria-label` på knappar som bara har en ikon.
- **Test:** en `runIconsTests` i `test_harness.html` som kontrollerar att alla namn som `navigation.js`
  använder finns.

## Steg 7 – Ny layout

Det här är det största steget. Gör det i fyra commits.

**7a – Navigation i vänsterkanten**
- **Fil:** `scripts/navigation.js`, `bdo-devops-gui.html` (rad 121–232), CSS för `header`, `.tab-bar` och
  `.main-sidebar`
- Lägg till `NAV_GROUPS` i `navigation.js`, med etikett och ikon per flik:
  - *Planera:* backlog, estimering, prioritering, roadmap
  - *Följa upp:* sprint, kanban, status, aktivitet, commits (GIT), timeline
  - *Analysera:* dashboard, aktiva-epics, portfolio-analys, analys (Datakvalitet), kostnader, kalkyl
  - *Arbeta:* board, info

  Behåll `SECTIONS` tills vidare så att `setTopSection` och sparat tillstånd fungerar. Grupperna styr bara
  hur menyn ritas.
- Rendera menyn som `<nav class="app-nav">` med en `.nav-item` per flik. Behåll id:na `tab-<namn>` på
  knapparna, så att `showTab()` och koden för `disabled` fungerar utan ändringar.
- Ta bort `.tab-bar` och `.top-section-switch`. Sektionen sätts av gruppen för den valda fliken.
- **Klart när:** alla flikar nås från menyn, `disabled` och Info-flikens synlighet fungerar som förut, och
  testerna för `DevOpsNavigation` är utökade med `NAV_GROUPS`.

**7b – Anslutning och projektval i en panel**
- Flytta innehållet i `.main-sidebar` (PAT, Projektval/Team, Hämta data, Övrigt) till en panel som öppnas
  från knappen "BDO-Sweden · N projekt" överst i menyn. Använd ett `<dialog>` eller en panel som glider in.
  Behåll alla id:n (`patInput`, `projectCheckboxes`, `fetchBtn` …) så att `project-panel-view.js` fungerar
  utan ändringar.
- När ingen PAT finns ska paneln öppnas automatiskt.
- `toggleSidebar()` fäller nu ihop menyn till en smal ikonrad, så återanvänd `sidebar-collapsed`.

**7c – Toppfält**
- Byt ut `<header>` mot ett toppfält med brödsmulor (grupp › flik), sökfält med `⌘K`, sekundära knappar
  och en primärknapp per flik. Ge `navigation.js` en `primaryAction` per flik, till exempel "Hämta data".
- Lägg "Editera" och "Inställningar" längst ner i menyn, tillsammans med växeln mellan ljust och mörkt läge.

**7d – Sidrubrik och verktygsrad**
- Varje vy får en sidrubrik (`h1` i `--fs-2xl`), en underrad i `--muted` (antal, projekt, "uppdaterad hh:mm")
  och en rad med chips för filter. Gör en hjälpfunktion `pageHeaderHtml({ title, meta, actions })` i
  `scripts/views/` och använd den i alla vyer.

## Steg 8 – Detaljpanel

- **Fil:** `scripts/views/work-item-modal.js`, `backlog-table-view.js`
- Klick på en titel i Backlog öppnar en detaljpanel till höger, i stället för eller före dialogen, med
  typ, ID, titel, status, prio, storlek, iteration, ansvarig, beskrivning och knapparna "Redigera" och
  "Öppna i DevOps". "Redigera" öppnar den befintliga dialogen.
- Esc och ×-knappen stänger panelen. Den valda raden markeras.
- Använd samma panel i Roadmap och Board (steg 9).

## Steg 9 – Vyerna, en i taget

Gör en commit per vy. Jämför med mockupen och gör bara utseendeändringar.

| Vy | Fil | Viktigast |
|---|---|---|
| Backlog | `backlog-table-view.js`, `backlog-table-rows.js` | Tabellen i ett kort, typen som färgad ruta före titeln, indrag per nivå, valet Luftig/Kompakt, chips för typ |
| Roadmap | `roadmap-view.js`, `roadmap-cards.js` | Kolumner Now/Next/Later/Löpande/Klar med färgad ruta och antal, kort med projekt, status, typ, förlopp för features och sprint, chips för projekt |
| Dashboard | `dashboard.js` | Nyckeltal överst, kort med stapeldiagram per roadmap-läge och typ, kort för datakvalitet, lista med pågående epics |
| Board | `board-native-view.js` | Prickat rutnät, flytande verktygsrad, zoom och Fit nere till höger, noder som kort, panel för markerad nod, status för synk i toppfältet |
| Status, Sprint, Kanban, Aktivitet, GIT | respektive vy | Samma kort, märken, segmentväljare och tabellstil. Inga nya funktioner. |
| Kalkyl, Kostnader, Estimering, Prioritering, Analys | respektive vy | Kort och tabeller enligt steg 5 |

## Steg 10 – Tomma lägen och laddning

- När data saknas ska vyn visa en startsida: "Anslut → Välj projekt → Hämta data", med en knapp för steget
  man står på. Byt ut dagens utgråade flikar och texten om att data behöver hämtas.
- Medan data laddas: grå platshållarrader i tabeller och kort, i stället för tomma ytor.
- Inget att visa: en mening och en knapp för att rensa filtret.

## Steg 11 – Kontroll

- Klicka igenom alla flikar i båda temana och vid 1280 och 1440 px bredd.
- Använd bara tangentbordet: Tab genom menyn, filter, tabell och detaljpanel.
- Skriv ut Status och Kalkyl till PDF. Exporten använder egna färger, så kontrollera att den fortfarande ser
  rätt ut.
- Kontrollera `processmallar.html` i Info-vyn (`processmallar-theme.js`) mot båda temana.
- Sänk `MASTER_MAX_LINES` och `MASTER_MAX_BYTES` om HTML-filen har krympt.

---

## Instruktion att ge Claude eller Copilot i VS Code

Klistra in för ett steg i taget och byt `N`:

```text
Läs docs/facelift-plan.md och CLAUDE.md. Gör steg N, och bara det steget.
Ändra inget beteende, bara utseende och struktur. Behåll alla id:n och globala funktioner som
onclick-attribut använder. Kör python3 scripts/run_tests.py och git diff --check.
Om testerna går igenom: visa diffen och föreslå ett commit-meddelande på svenska. Checka inte in.
Säg till om något i steget inte går att göra som det står.
```

Ordning och storlek, ungefär:

| Steg | Storlek | Kan göras parallellt med |
|---|---|---|
| 1 | några minuter | – |
| 2 | liten | – |
| 3 | stor, flera commits | 6 |
| 4 | medel | 6 |
| 5 | medel | 6 |
| 6 | liten | 3, 4, 5 |
| 7a–7d | stor | – (kräver 5 och 6) |
| 8 | medel | 9 |
| 9 | stor, en commit per vy | 8 |
| 10 | liten | 9 |
| 11 | liten | – |
