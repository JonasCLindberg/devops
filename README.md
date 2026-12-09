# DevOps Backlog Explorer

En fristaende, klientbaserad webbapp for att utforska och analysera Azure DevOps-backloggar.
Den aktiva appversionen i repot ar `bdo-devops-gui.html`.

## Modularisering

Huvudappen modulariseras stegvis utan att blanda beteendeförändringar med rena kodflyttar. State, tabell-/vy-rendering, Sprint-modellering och `fetchItems`-hämtning har delats i återanvändbara moduler. De aktuella regressionstesterna körs med `python3 scripts/run_tests.py`; testa alltid ändrade vyer även manuellt efter hård omladdning.

## Vad appen gor

- Hamtar projekt och team fran Azure DevOps-organisationen `BDO-Sweden`.
- Läser Work Items via WIQL och visar backlog med filtrering, sokning och gruppering.
- Backlog innehåller vyerna Alla, Estimering, Prioritering och Timeline. Alla visar hierarkin med kolumner enligt inställningarna för normalt läge och fokusläge. Prioritering har separata kolumnval med T-shirt och Typ som standard.
- Visar även Roadmap, Sprint, Board, Info, Dashboard, Kalkyl, Analys, Kostnader och Audit.
- Activity-vyns Tickets-heatmap mappar `Proposed` till backlogfas, `Active` till In Progress och `Resolved`/`Closed` till klara states.
- Stödjer enklare redigering av vissa falt direkt i UI (PATCH mot Azure DevOps API).
- Har en separat "Audit users"-vy för att lista teammedlemmar per projekt (tillgänglig via Settings).
- Innehaller en "Importer"-vy för att skapa tickets i bulk från CSV/Excel-filer (tillgänglig via Settings).
- Sparar lokala UI-inställningar i webblasaren (localStorage), t.ex. PAT och kolumnval.
- Innehaller en native Board-vy med sparad layout, zoom/pan, axlar, tidsaxel och DevOps-synk for board-state.
- Innehaller en Info-vy dar Debrief-, Scope- och Plan-mallar kan laddas, redigeras och sparas per vald Epic eller Feature.

## Krav

- Tillgang till Azure DevOps-organisationen `BDO-Sweden`.
- Ett Personal Access Token (PAT).
- En modern webblasare (Chrome, Edge eller Safari).

## Snabbstart

1. Oppna `bdo-devops-gui.html` i en webblasare.
2. Fyll i ditt PAT-falt i sidopanelen.
3. Klicka pa `Hamta projekt`.
4. Valj ett eller flera projekt/team.
5. Klicka pa `Hamta data`.
6. Byt flikar for att jobba i onskad vy.

## Rekommenderade PAT-behorigheter

Minst lasbehorighet till Work Items och Projects kravs for hamtning.
Om du vill redigera falt i appen behovs aven skrivbehorighet till Work Items.

## Custom falt och custom work item-typer

Denna app anvander flera processanpassade falt och typer i Azure DevOps.
Nedan listas vad som ar krav respektive kompatibilitets/funktionsfalt.

### Harda krav for full funktion

1. Work item type `Visual board`
  - Anvands av Board-vyn for att skapa, ladda och lista board-tickets.
2. Faltet `Custom.BoardState` (Text/long text rekommenderas)
  - Anvands for att spara boardens JSON-state i DevOps.
3. Work item type `Teamref` (lagringstyp for Team-lage)
  - Appen ar last till denna som primar lagringstyp.
4. Faltet `Custom.teamprojekt`
  - Anvands pa Teamref-item for att lagra kopplade projekt/team-nycklar.
5. Work item type `Info`
  - Anvands av Info-vyn for att skapa och uppdatera sparade informationsmallar kopplade till Epic eller Feature.
6. Faltet `Custom.InfoType`
  - Anvands for att skilja mellan infotyperna `Debrief`, `Scope` och `Plan`.

### Custom work item-typer som anvands

1. `Visual board` (krav for Board-vyn)
2. `Teamref` (krav for Team-lagring)
3. `Teamdef` (fallback vid inlasning i vissa processer)
4. `Info` (krav for Info-vyn)

Notera: `Epic`, `Feature`, `User Story`, `Sprint Goal` anvands ocksa i appen men ar inte custom-typer.

### Alla custom-falt som forekommer i koden

1. `Custom.BoardState`
2. `Custom.Confidence`
3. `Custom.EndDate`
4. `Custom.InfoType`
5. `Custom.Maconomy`
6. `Custom.Milestone`
7. `Custom.PriorityLevel`
8. `Custom.Prioritylevel`
9. `Custom.Reach`
10. `Custom.RiskreductionOpportunityEnablement`
11. `Custom.Roadmap`
12. `Custom.StartDate`
13. `Custom.SuperEpic`
14. `Custom.Targetapps`
15. `Custom.Team`
16. `Custom.Tshirt`
17. `Custom.Typ`
18. `Custom.bc7657eb-88c5-4322-947f-73e86a65dc14` (Affarsomrade)
19. `Custom.teamprojekt`
20. `Custom.valueTimeSaveInt`
21. `Custom.valueTimeSaveText`
22. `Custom.wikipage`

### Praktisk rekommendation

1. Saknas `Custom.BoardState` fungerar Board-visning, men sparning/autospar till DevOps misslyckas.
2. Saknas `Teamref` och/eller `Custom.teamprojekt` fungerar inte Team-lagring fullt ut.
3. Saknas `Info` och/eller `Custom.InfoType` fungerar inte Info-vyns sparning per malltyp.
4. Ovriga custom-falt ar i huvudsak for metadata, filtrering, scoring eller redigering i modaler.

### Setup-checklista i Azure DevOps

1. Bekrafta work item-typ `Visual board` i processen/projektet.
2. Bekrafta custom-falt `Custom.BoardState`.
  - Rekommenderad typ: Plain text (multi-line).
  - Rekommenderad maxlangd: minst 32000 tecken.
3. Bekrafta work item-typ `Teamref`.
4. Bekrafta custom-falt `Custom.teamprojekt` pa `Teamref`.
  - Rekommenderad typ: Plain text (single-line eller multi-line).
  - Innehall lagras som serialiserad lista med projekt/team-nycklar.
5. Bekrafta work item-typ `Info`.
6. Bekrafta custom-falt `Custom.InfoType` pa `Info`.
  - Anvands for att markera om posten avser `Debrief`, `Scope` eller `Plan`.
7. (Valfritt fallback) Bekrafta att `Teamdef` finns om ni har aldre processvariant.
8. Bekrafta att `Custom.wikipage` finns om ni vill redigera Wikipage i ticket-modal.
  - Rekommenderad typ: Plain text (single-line).
9. Verifiera behorigheter med PAT.
  - Minst Work Items Read for lasning.
  - Work Items Read & Write for att skapa/uppdatera Teamref och spara board-state.
10. Funktionstest efter setup.
  - Skapa en ny `Visual board` i appen och spara en nodposition.
  - Ladda om och kontrollera att layouten aterlases.
  - Skapa ett Team och kontrollera att medlemskap sparas i `Custom.teamprojekt`.
  - Oppna Info-vyn, valj en Epic eller Feature via `Visa`, uppdatera mallinnehall och verifiera att en `Info`-post skapas eller uppdateras med ratt `Custom.InfoType`.

## Info-tabben

Info-vyn ar till for att hantera strukturerad dokumentation kopplad till Epic eller Feature direkt i appen.

- Val sker fran listan till vanster via knappen `Visa` pa Epic eller Feature.
- Själva mallen laddas i ett iframe-baserat arbetslage via `processmallar.html`.
- Tre malltyper hanteras: `Debrief`, `Scope` och `Plan`.
- Sparning sker till separata child work items av typen `Info`.
- Malltyp sparas i `Custom.InfoType`.
- Mallens HTML-innehall sparas i `System.Description`.
- Om en `Info`-post redan finns for vald parent + malltyp uppdateras den, annars skapas en ny.

## Importer-verktyget

Importer-vyn tillatar dig att skapa ett stort antal tickets i DevOps utgaende fran en CSV- eller Excel-fil.

### Anvandning

1. Oppna Settings (kugghjuls-ikonen).
2. Klicka pa "Importer".
3. Steg 1: Ladda upp CSV/Excel-fil (PAT hämtas automatiskt frân huvudappen).
4. Steg 2: Välj kolumner för ticket-namn (titel) och beskrivning.
5. Steg 3: Välj vilka rader som ska importeras (med filtrering och markering).
6. Steg 4: Välj projekt, Epic (ny eller befintlig) och tickettyp.
7. Steg 5: Körning - visa ticket-preview, testkör import, eller genomför import.

### Funktioner

- **Temaintegration**: Importer använder samma tema (mörkt/ljust/BDO) som huvudappen.
- **PAT-delning**: PAT från huvudappen delas automatiskt via `localStorage`.
- **Formatering**: Stödjer CSV (auto-detect separator) och Excel-filer.
- **Validering**: Hittar dubbletter och visar validerings-fel innan import.
- **Logg**: Detaljerad logg över varje ticket som skapas eller misslyckas.
- **Sparning**: Inställningar och senaste val sparas per session.



- PAT sparas lokalt i webblasaren via `localStorage` (nyckel: `devops_pat`).
- Flera andra UI-inställningar sparas ocksa lokalt.
- Ingen backend finns i detta repo; all API-kommunikation goras direkt fran klienten till Azure DevOps.

## Felsokning

- Tom vy eller fel vid hamtning:
  - Kontrollera att PAT ar giltigt och har ratt scopes.
  - Kontrollera att du valt minst ett projekt/team.
- `HTTP 401/403`:
  - Token saknar behorighet eller har gatt ut.
- Inga projekt laddas:
  - Kontrollera att du har access till organisationen `BDO-Sweden`.

## Testning

Kör befintliga domän- och UI-smoketester automatiskt med:

```sh
python3 scripts/run_tests.py
```

Runnern kräver Python 3 och Google Chrome, Chromium eller Microsoft Edge. Den startar en lokal server och en tillfällig webbläsarprofil; externa värdar blockeras och inget PAT eller Azure DevOps-konto används. Testerna täcker utvalda domän- och UI-flöden, inte hela appen. Verifiera ändrade vyer manuellt och använd setup-checklistan ovan för Azure DevOps-integration.

## Filstruktur

- `bdo-devops-gui.html`: aktiv huvudversion av applikationen.
- `bdo-devops-gui.css`: huvudappens gemensamma stylesheet, laddad relativt för fortsatt `file://`-stöd.
- `Importer.html`: verktyg för att skapa tickets i bulk från CSV/Excel-filer.
- `processmallar.html`: egen frame för Info-tabben.
- `scripts/api-client.js`: delad API-transport för huvudappen.
- `scripts/items-api-fetch.js`: WIQL-/batchhämtning för projekt och team, iterationskatalog samt parent-work-items.
- `scripts/items-postprocess.js`: API-oberoende filtrering, normalisering, lookup-tabeller, taggar och priority-fältdetektion.
- `scripts/domain.js`: rena Work Item-fältaccessorer som delas av vyerna.
- `scripts/importer-data.js`: CSV-delimiter, citerad CSV-parsing, nyckelnormalisering och radnormalisering för Importer-sidan.
- `scripts/views/info-template-data.js`: normalisering av Debrief/Scope/Plan, parent- och mallmap, samt update/create-payload för Info-posterna.
- `scripts/views/processmallar-data.js`: ren normalisering mellan textarea-text och rich-text-editor-HTML för processmallarna.
- `scripts/backlog-state.js`, `scripts/kanban-state.js`, `scripts/prioritering-state.js`, `scripts/sprint-state.js`, `scripts/status-state.js` och `scripts/timeline-state.js`: state-objekt för respektive flik.
- `scripts/views/status-view.js`: Status-flikens renderorkestrering, tvåpanels-skal, filterkontroller, lanes och panelvärdar.
- `scripts/views/sprint-goals-view.js`: Sprint-vyns fokuspanel, sprintmålskort, kolumnmarkup, projektlanes och render-shell.
- `scripts/views/sprint-goals-data.js`: team-/iteration-input, boardmodell, goal-to-column mapping, kolumndatum, kolumnalias/dedup, focus-iteration, hierarchy och länkade Sprint Goals.
- `scripts/views/prioritering-view.js`: Prioriteringens renderorkestrering, modellknappar, Target Apps-filter, headers och rader för Ranking, WSJF, RICE, Tidsbesparing, Prio 1–5 och MoSCoW.
- `scripts/prioritering-data.js`: completed-Epic-cutoff, Typ/Super Epic/Target Apps-filter och hierarchy-row inputs för Prioritering.
- `scripts/views/backlog-table-rows.js` och `scripts/views/backlog-table-view.js`: Backlog-rader, header-/filtermodell, tabellskal, kontrollrad och post-render-filterbindning.
- `scripts/views/timeline-view.js`: Timeline-vyns row-urval, renderorkestrering, skal, Target Apps-options, roadmap-legend, datumskala, axlar, chartbars och score-rader.
- `scripts/backlog-data.js`: Backlog-tabellens view model, parent-/grupptotaler och synliga Epic-urval.
- `scripts/estimation-data.js`: Epic-/Feature-/Story-scope, Target Apps-filter och hierarchy view-model för Estimering.
- `scripts/views/estimation-view.js`: renderar Estimeringens Target Apps-filter, panel-shell, grupper, hierarchy-celler, legends, sizing-guide-panel, effort- och T-shirt-kontroller samt storleksstaplar.
- `scripts/workflow-rules.js`: delad klassificering av statuslanes, tillåtna Work Item-typer och Kanban-kolumnordning.
- `scripts/kanban-sprint-data.js` och `scripts/views/kanban-board-view.js`: sprintkatalog, Kanban-rendermodell, filter-/kolumnskal och boardmarkup.
- `scripts/kanban-ordering.js`: rankvärde, stabil Kanban-sortering och fördelning av grupp-ranks.
- `scripts/status-flow-data.js`: Status-flödets revisionstidslinjer, state-at-time och CFD-aggregat per lokal dag.
- `scripts/status-flow-charts.js`: SVG-renderering för CFD, aging, per-ticket state och cykeltid.
- `scripts/status-work-charts.js`: SVG-/HTML-renderering för burndown och per-feature-progress.
- `scripts/status-cycle-data.js`: cykeltidsrader, P85 och snitt från avslutade Work Items.
- `scripts/status-burndown-data.js`: RemainingWork-/ticketserier, baseline-delta och totalvärde för burndown.
- `scripts/status-feature-data.js`: original-/burned-summering grupperad per Feature.
- `scripts/git-ticket-links.js`: gemensam parsning av ticket-ID:n ur Git-commits och PR-metadata.
- `scripts/git-linking-analysis.js`: klassificering av olänkade PR:er och summering av länkningstäckning.
- `scripts/git-commit-noise.js`: filtrering och orsaksräkning för merge- och rebase-dubbletter i Git-data.
- `scripts/git-export.js`: generering av CSV-innehåll för commit-, PR- och ticket-länkningsvyerna.
- `scripts/git-api-read.js`: JSON-felhantering och org-scope fallback för Git API-läsningar.
- `scripts/git-data-fetch.js`: projekt/repository-pagination för commits och PRs samt PR-work-itemhämtning.
- `scripts/git-toolbar.js`: GIT-vyns datumfält, tabbar, statusmodell, resultatrouting och refresh/exportkontroller.
- `scripts/views/git-linking-analysis-view.js`: renderering av Git Ticket-länkningsrapportens metrics och tabeller.
- `scripts/views/git-pull-request-table.js`: GIT-flödets pull request-tabell och länkar till PR/Work Items.
- `scripts/views/git-commit-table.js`: commits-tabellens header, commit-/ticketlänkar och ticketmetadata.
- `scripts/views/git-stats-overview.js`: veckosummering och adaptiva tidsbucketar för Commit/PR-statistik.
- `scripts/views/git-stats-overview-view.js`: renderering av Git-statistikens veckoöversikt och trendgraf.
- `scripts/views/git-stats-table.js`: aggregering per repository, person och vecka för Git-statistik.
- `scripts/views/git-stats-table-view.js`: renderering av Git-statistikens repository- och persontabeller.
- `scripts/views/activity-state.js`: Activity-vyns normalisering av states, revisionsövergångar och heatmap-intervall.
- `scripts/views/activity-calendar.js`: Activity-vyns kalenderveckor och ISO-veckonummer.
- `scripts/views/activity-progress.js`: Activity-vyns ticket- och storyprogress per Epic och vecka.
- `scripts/views/activity-events.js`: Activity-vyns hierarkiska aggregering av statusaktivitet och regel för nylig aktivitet.
- `scripts/views/activity-hierarchy.js`: Activity-vyns synliga Epic-/Feature-hierarki, Epic-ancestry-filter, Feature-upplösning och parent-hämtning från Work Item-relationer.
- `scripts/views/activity-date-range.js`: delad datumformatering/parsing och Activity-vyns intervall/presets.
- `scripts/views/activity-selection.js`: urval av synliga Activity-epics inklusive regeln för nyligen avslutade.
- `scripts/views/activity-heatmap.js`: markup för Activity-vyns veckoceller med aktivitetsintensitet och completion.
- `scripts/views/activity-ticket-table.js`: Activity/Tickets-tabellens kolumnhuvud, sparkline/heatmap-rader och statusfält.
- `scripts/views/activity-list-rows.js`: vänsterpanelen i Activity-hierarkin med grupp-, Epic- och Feature-rader.
- `scripts/views/activity-tab.js`: Activity Tickets-skalet med datumfilter, visningslägen, legend, lista och chartvärdar.
- `scripts/views/activity-git-table.js`: Activity/GIT-vyns hierarkifilter, veckoceller, totalsummor och tabellmarkup.
- `scripts/views/activity-git-data.js`: normalisering av commit/PR-aktiviteter och aggregering per Feature och vecka.
- `scripts/views/audit-view.js`: Audit-vyns läge, sökfiltrering, dataformning och HTML-rendering.
- `scripts/views/dashboard.js`: Dashboard-rendering, AO-filteralternativ och Effort-visningsläge.
- `scripts/views/analysis-view.js`: bygger RGT-fördelning och renderar completeness, RGT, koncentrationsrisk samt kapacitetspanelens tröskellägen.
- `scripts/views/kalkyl-view.js`: Kalkyl-vyns FTE-beräkningar, segmentering och rendering.
- `scripts/views/kanban-card.js`: Kanban-kortets markup och presentationsbadges.
- `scripts/views/kostnad-mapping-rows.js`: delad rendering av mappade/omappade Epic-rader i Kostnader.
- `scripts/views/kostnad-mapping.js`: Kostnadsmappningens gruppering och tvåpanelsrendering.
- `scripts/views/kostnad-report.js`: månadsrapport, kostnadstabell och Epic-aktivitet per Maconomy-kod.
- `scripts/views/kostnad-import.js`: importstatus, Excel-filkontroll och mapping-toggle för Kostnader.
- `scripts/views/portfolio-active-epics.js`: overview-kort och resultattabell för Aktiva epics.
- `scripts/views/roadmap-cards.js`: Roadmap-kortens metadataheader, enkla och detaljerade markup.
- `scripts/views/roadmap-view.js`: Roadmapens epicmetrics, urvals-/swimlane-modell, toolbar, kortmetrics, Super Epic summary och grid.
- `scripts/views/board-native-view.js`: Board Native-nodkort, länkar, axelmarkörer/guides, tidsskala, milestones, node spans och placement ghost markup.
- `scripts/views/importer-tab.js`: markup för Importer-flikens iframe-skal.
- `scripts/views/roadmap-state.js`: state som tillhör Roadmap-vyn.
- `scripts/views/tshirt-tables.js`: rendering av Features/Stories- och Epic-storlekstabellerna i Settings.
- `scripts/run_tests.py` och `scripts/test_harness.html`: lokal headless-browser test runner.

## Kodens uppbyggnad

- Huvudappen innehåller sidstruktur, vyer, delat UI-tillstånd och Azure DevOps-logik. Gemensam styling ligger i `bdo-devops-gui.css`; några vyer behåller små dynamiska style-block.
- Huvudappens nätverkstrafik går via `scripts/api-client.js`; appen tillför PAT och Azure DevOps-konfiguration genom tunna adaptrar.
- `scripts/domain.js` innehåller rena accessorer för Work Item-typ, state, projekt, parent och estimat. Vyerna behåller globala adapterfunktioner tills de kan migreras stegvis.
- `scripts/importer-data.js` delar ren CSV- och radnormalisering med den fristående Importer-sidan; filinläsning, API-anrop och ticketcreation stannar i Importer.html.
- `scripts/views/processmallar-data.js` normaliserar malltext; rich-text-toolbar, DOM-selection, tabbar och radhantering ligger kvar i processmallar.html.
- `scripts/views/sprint-goals-view.js` renderar sprintmålskort, kolumner, focus-list-rader och focus-panelens sektioner/controls från injicerade helpers; dataurval, drag/drop och DevOps-åtgärder ligger kvar i huvudappen.
- `scripts/views/sprint-goals-data.js` bygger team-/iteration-scope, kolumnmodell, kolumndatum och focus-hierarchy från befintlig link-map; API-hämtning, länkmarkör-fetch och renderstate ligger kvar i huvudappen.
- `scripts/views/prioritering-view.js` renderar modellknappar, Target Apps-filter, rubriker och score-/listrader; filterstate och sparcallbacks skickas in från huvudappen.
- `scripts/prioritering-data.js` bygger Prioriteringens Epic/Feature/Story-scope och grupperade rader; filterstate och gemensamma domänadaptrar skickas in från huvudappen.
- `scripts/views/backlog-table-rows.js` renderar tabellrader från sorterade Backlog-data; filtrering, edit-state, save-callbacks och table DOM stannar i huvudappen.
- `scripts/views/timeline-view.js` formar Target Apps-options, roadmap-legend och datumskala samt renderar månadshuvuden, rutnät, labels, datumceller, chartbars och score-rader; DOM-montering och dragbindning ligger kvar i huvudvyn.
- `scripts/backlog-data.js` bygger parent- och gruppsummor från filtrerade Backlog-rader; selection-state och tabellrendering stannar i huvudappen.
- `scripts/estimation-data.js` formar Estimeringens synliga hierarchy-data och `scripts/views/estimation-view.js` renderar filter, panel-shell, hierarchy-rader, sizing-legends och sizing-guide; event-livscykel och DOM-montering stannar i huvudappen.
- `scripts/workflow-rules.js` äger rena status-/workflow-regler; huvudappen behåller globala wrappers och Work Item-type-adaptern.
- `scripts/kanban-sprint-data.js` bygger katalog och synliga sprintprojekt; all/none- och per-projektval använder samma wrapper/scope.
- `scripts/kanban-ordering.js` beräknar rankordning och grupp-ranks utan DOM; drag/drop- och patchhantering stannar i huvudappen.
- `scripts/status-flow-data.js` bygger Status-flödets serie- och ticketdata från redan hämtade revisionsresultat; huvudappen behåller revision-fetch och SVG-/panelmontering.
- `scripts/views/status-view.js` renderar Status-skalet och formar lane-body/summary HTML; `scripts/status-flow-data.js` klassificerar revisioner till lanes och bygger triage-listan. Revisionshämtning, DOM-montering och paneluppdatering ligger kvar i huvudappen.
- `scripts/status-flow-charts.js` renderar färdiga Status-flow-dataset; huvudappen behåller panelmontering och tooltip-bindning.
- `scripts/status-work-charts.js` renderar burndown- och featuredata; modekontroller och panel-DOM stannar i huvudappen.
- `scripts/status-cycle-data.js`, `scripts/status-burndown-data.js` och `scripts/status-feature-data.js` bygger cykeltids-, burndown- och featureaggregat från revisionsresultat; SVG, fetch och DOM-montering ligger kvar i huvudappen.
- `scripts/views/audit-view.js` äger Audit-vyns data, läge, sökfiltrering och båda tabellpresentationerna. Huvudappen behåller nätverkshämtning, export, DOM-montering och tunna callbacks.
- `scripts/views/dashboard.js` äger Dashboardens aggregering och rendering. Huvudappen matar in Work Items och delade domänhelpers och monterar resultatet i vyn.
- `scripts/views/analysis-view.js` bygger RGT-andelar och renderar completeness, koncentrationsrisk, RGT och kapacitet; portfolio-urval, inställningar och montering stannar i huvudappen.
- `scripts/views/kalkyl-view.js` beräknar och renderar kalkylresultatet från epics, T-shirt-lookup och lokala parametrar; huvudappen äger lagring och DOM-montering.
- `scripts/views/kanban-card.js` renderar ett Kanban-kort från item, state och visningshelpers; filtrering, sortering, selection och drag/drop-koordinering ligger kvar i Kanban-vyn.
- `scripts/views/kostnad-mapping-rows.js` delar Epic-radens markup mellan vänster och höger mappingpanel; gruppering, drag/drop och DevOps-sparning ligger kvar i huvudappen.
- `scripts/views/kostnad-mapping.js` formar vänster/höger-panelerna från epics, Maconomy-koder och gruppering; containermontering och persistenta drop-handlers ligger i huvudappen.
- `scripts/views/kostnad-report.js` bygger månadsväljare, totalsummor och Epic-rader från kostnadsdata; `scripts/views/kostnad-import.js` renderar importstatus och importkontroller. Excel-läsning, vald månad och DOM-montering ligger i huvudappen.
- `scripts/views/portfolio-active-epics.js` renderar färdiga aktiva Epic-resultat; revisionshämtning, datumintervall, status och DOM-montering ligger i huvudappen.
- `scripts/views/activity-state.js` hanterar ren state-normalisering och övergångsberäkning; revisionshämtning, vydata och DOM-rendering stannar i huvudappen.
- `scripts/views/activity-calendar.js` beräknar lokala kalenderveckor och ISO-år; Activity-vyn behåller urval och rendering.
- `scripts/views/activity-progress.js` räknar statusbaserad ticketprogress per vecka och storyprogress i Epic-hierarkier; huvudappen tillför hierarki- och state-adaptrar.
- `scripts/views/activity-events.js` sprider revisionshändelser från tickets till föräldrar och avgör om kvalificerande aktivitet skett under de senaste 14 dagarna.
- `scripts/views/activity-hierarchy.js` formar Activity-hierarkin och löser Epic-ancestry, Feature-förälder och hierarkiska relation-URL:er; huvudappen tillför den vanliga System.Parent-accessorn.
- `scripts/views/activity-date-range.js` äger ren datumformattering, lokal datumtolkning och Activity-intervall; huvudappen behåller vyernas datumfält och rendering.
- `scripts/views/activity-selection.js` filtrerar synliga epics och begränsar avslutade epics till 180 dagar; typ-, state- och inställningsvärden injiceras av huvudappen.
- `scripts/views/activity-heatmap.js` renderar veckoceller från events och completion-värden; färger och HTML-escaping tillförs av huvudappen.
- `scripts/views/activity-ticket-table.js` renderar Tickets-tabellens header och Epic-rader i båda aktivitetslägena; data, exportval och små renderhelpers skickas in av huvudappen.
- `scripts/views/activity-list-rows.js` renderar Activity-listans grupp- och itemrader; hierarki-, state-, roadmap- och sprinthelpers injiceras av huvudappen.
- `scripts/views/activity-tab.js` renderar Activity Tickets-skalet från förberedda rader och state; revisionshämtning, filtrering och panelmontering ligger kvar i huvudvyn.
- `scripts/views/activity-git-table.js` formar och renderar Git-data per Epic/Feature/Story; fetch, valda filter och gemensamma hierarkirenderare stannar i huvudappen.
- `scripts/views/activity-git-data.js` formar poster och kopplar tickets till synliga features; API-anrop och ancestor-fetch ligger kvar i huvudappen.
- `scripts/git-ticket-links.js` prioriterar Work Item-länkar, AB#, Merged PR-text, branch, prefix och hashreferenser; huvudappen behåller en kompatibel adapterfunktion.
- `scripts/git-linking-analysis.js` bygger repository- och personstatistik från merge commits; huvudappen behåller den befintliga vyadaptern.
- `scripts/git-commit-noise.js` filtrerar PR-förhandsmerges, synkmerges och rebase-dubbletter före Git-vyernas sammanställning.
- `scripts/git-export.js` bygger CSV-rader och headers; browserns Blob, object URL och nedladdningslänk ligger kvar i huvudappen.
- `scripts/git-api-read.js` hanterar Git API-svar och projektprefixets 404-retry med injicerad transport; cache och fetch-loopar ligger kvar i huvudappen.
- `scripts/git-data-fetch.js` hanterar Git projekt-/repository-fetch, pagination och PR-länkar med injicerad JSON-läsare; cache-key och Promise-livscykel ligger kvar i huvudappen.
- `scripts/git-toolbar.js` renderar GIT-vyns toolbar, formar status/export-state och väljer resultatpresentation; fetch, tillstånd och DOM-bindning ligger kvar i huvudappen.
- `scripts/views/git-linking-analysis-view.js` renderar täckning, person-/repositorytabeller och klassade olänkade PR:er från analysresultatet.
- `scripts/views/git-pull-request-table.js` renderar PR-rader från redan hämtade poster; vyval och CSV-export stannar i huvudappen.
- `scripts/views/git-commit-table.js` renderar commitrader från hämtade poster; filtrering, urval och DOM-montering stannar i huvudappen.
- `scripts/views/git-stats-overview.js` sammanställer veckocounts och dag/vecka/månad-bucketar; SVG-rendering ligger kvar i huvudappen.
- `scripts/views/git-stats-overview-view.js` renderar veckobars och SVG-trend från overviewmodellen; datumlabelescaping injiceras.
- `scripts/views/git-stats-table.js` formar repo-/personaggregat och måttspecifika veckocounts; HTML-tabellerna ligger kvar i huvudappen.
- `scripts/views/git-stats-table-view.js` renderar statistikmodellen och mått-/inaktivkontrollerna; vyinställningarnas handlers finns kvar som globala callbacks.
- `scripts/views/roadmap-cards.js` renderar enkla och detaljerade kort från epic-data och visningsalternativ; kolumnval, metrics, drag/drop och DOM-montering ligger i huvudvyn.
- `scripts/views/roadmap-view.js` bygger epic-/kortmetrics och kolumn-/swimlane-modell samt renderar toolbar, Super Epic-summering och grid; stateägarskap, DOM-montering och persistenta drop-handlers ligger i huvudappen.
- `scripts/views/board-native-view.js` renderar Board Native-stage/axlar och beräknar marquee/time spans från runtime state; viewport events, selection handlers och persistence ligger kvar i huvudappen.
- `scripts/views/tshirt-tables.js` renderar T-shirt-tabellrader från data och edit-läge; lagring och event-callbacks stannar i huvudappen.
- Roadmapens filter- och visningsläge ägs av `scripts/views/roadmap-state.js`; Importer-flikens iframe-skal renderas av `scripts/views/importer-tab.js`.
- Importer och mallredigeraren är fristående HTML-sidor med egen styling och JavaScript. `processmallar.html` används i Info-vyn via iframe.
- Modulerna laddas som vanliga script-taggar; appen saknar separat byggsteg och är fortsatt avsedd att öppnas direkt i webbläsaren.
- `scripts/run_tests.py` stoppar regressionsökningar över den interimme mastergränsen 20 100 rader / 900 000 byte. Slutmålet är under 18 000 rader / 700 000 byte när de största kvarvarande inline-vyerna har extraherats.

### Rekommenderad refaktoreringsordning

1. Gör de befintliga testsviterna möjliga att köra automatiskt innan större kodflyttar.
2. API-transport och gemensamma Work Item-accessorer ligger i separata scriptmoduler; flytta resterande ren logik dit stegvis med tester.
3. Fortsätt flytta vyernas rendering och vy-specifika tillstånd stegvis; Backlog-data, Estimering-data, Roadmap-state/kort, Kanban-kort, Kanban-sprintdata/ordering, Importer-skal, Audit, Dashboard, T-shirt-tabeller, Kalkyl, Kostnadsvyer, Portfolio Active Epics-rendering, Activity-state, Activity-kalender, Activity-progress, Activity-events, Activity-hierarchy, Activity-datumintervall, Activity-urval, Activity-heatmap, Activity/Tickets-tabellen, Activity-listan, Activity/GIT-tabellen, Activity/GIT-datamodellen, Git-ticketlänkning, Git-analys/CSV, Git API-läsning, Git-datahämtning, GIT-toolbar, Git commit-tabell, workflow-regler, Status-flow-data, Status-flow-charts, Status-work-charts, Status-cycle-data, Status-burndown-data och Status-feature-data är första slices och täcks av testharnessen.
4. Inför byggverktyg först om moduluppdelningen kräver det; kontrollera då hur distribution via direktöppnad HTML ska fungera.

## Begransningar

- Organisationen ar hardkodad till `BDO-Sweden` i koden.
- Ingen automatisk CI-pipeline finns; testsviterna kan köras lokalt med kommandot ovan. Appen är fortfarande avsedd som en fristående HTML-app.
