# Färgplan – DevOps GUI

Mål: appen ska se ut som färgförslaget på canvasen ("DevOps GUI – nytt färgförslag", ritytan **Färgsystem** visar alla värden). Layout, UX och typsnitt ändras inte. Bara färger.

Planen bygger på hur koden ser ut i commit `5825477` ("UX förbättingar av Planering").

## Regler

1. **Röd betyder fel eller blockerat.** Röd används aldrig för rubriker, epic-titlar, länkar eller fasen Later.
2. **Blå betyder klickbart eller valt.** Det finns en accentfärg, `--accent`. Cyan (`rgba(0,180,216,…)`) tas bort.
3. **Kort och rader är vita.** Färgen sitter i ett märke, en punkt eller en kolumnrubrik, inte i hela ytan.
4. **Gul betyder "titta på det här".** Det gäller Stillastående, saknade fält och Väntar.
5. **Grön betyder klart eller i gång.** Det gäller Now, Done och Aktiv.
6. **BDO-rött finns bara i loggan.**

## Läget i koden idag

- `body.bdo-mode` i `bdo-devops-gui.css` (rad 96–206) sätter alla `--tone-*` **två gånger**. Det andra blocket vinner, och där är `--tone-epic-fg` röd (`#c40020`). Det är därför alla epic-titlar är röda.
- Roadmap-rubrikerna (`.rm-col-header.rm-col-*`, rad 4641–4701) har hårdkodade färger för mörkt läge, som ljusrosa och ljusgrönt. Därför är de oläsliga i ljust läge, och Later är röd.
- `scripts/views/roadmap-view.js:110–111` har egna färgkartor för faserna, där Later är röd.
- Kanban-korten (rad 1475–1530) fylls med projektfärgen som gradient. `.updated-recently` ger en svart ram på 2 px.
- I Aktivitet sätter `scripts/views/activity-ticket-table.js:43` och `:47–49` texten "dagar sedan" i rött efter 30 dagar och Stillastående i rött.
- `scripts/views/analysis-view.js` har cirka 20 hårdkodade färger för mörkt läge (`#ff8a80`, `#6bdb78`, `#f0c040`, `#79c0ff`).
- Grupprader (`tr.project-row`, `.prio-group-row`) har cyan eller blå bakgrund och blå text.
- `bdo-devops-gui.css` har cirka 420 hårdkodade färger (hex och `rgba`).

**Tester som låser färger:**
- `scripts/run_tests.py:155` kräver att `#0d1015 #141920 #252c36 #f5f6f8 #ffffff #e2e5ea #0b5cad #d4122f` finns i CSS-filen. Låt de värdena vara kvar, så behöver testet inte ändras. Förslaget skiljer sig bara obetydligt från dem.
- `scripts/test_harness.html` kontrollerar några fasfärger (rad 438: `#1b5e20`, `#0d47a1`), rad 734 och 941. Uppdatera de raderna i samma steg som den färg de kontrollerar.

## Steg

### 1. Nya semantiska variabler

Lägg till variablerna nedan i `:root` (mörkt) och `body.bdo-mode` (ljust). Värdena kommer från canvasens färgsystem.

| Variabel | Ljust | Mörkt |
|---|---|---|
| `--text-2` | `#444c58` | `#b3bcc8` |
| `--muted` (finns) | `#5f6977` | `#8f99a7` |
| `--accent` (finns) | `#0b5cad` (oförändrad) | `#5b9be6` (idag `#4d94e6`) |
| `--accent-hover` | `#094b8e` | `#79aeec` |
| `--accent-soft` | `#e8f0fa` | `rgba(91,155,230,.16)` |
| `--accent-ink` | `#0a4e93` | `#9cc5f5` |
| `--type-epic` | `#c2410c` | `#f08a4b` |
| `--type-feature` | `#7c3aed` | `#a78bfa` |
| `--type-story` | `#2563eb` | `#60a5fa` |
| `--type-bug` | `#dc2626` | `#f87171` |
| `--type-task` | `#0f766e` | `#2dd4bf` |

**Faser:** sex fasnamn × tre variabler (`--ph-<fas>-bg`, `--ph-<fas>-ink`, `--ph-<fas>-dot`).

| Fas | Ljust bg / ink / dot | Mörkt bg / ink / dot |
|---|---|---|
| now | `#e6f4ea` / `#14632f` / `#22a055` | `rgba(34,160,85,.16)` / `#86dba6` / `#34b86a` |
| next | `#e7eefb` / `#1e4fa8` / `#3b76d9` | `rgba(59,118,217,.18)` / `#a3c4f3` / `#5b93e6` |
| later | `#eef0f4` / `#3f4a5a` / `#8792a2` | `rgba(135,146,162,.16)` / `#c2c9d3` / `#8792a2` |
| fin | `#e2f3f1` / `#0f5f57` / `#14a08f` | `rgba(20,160,143,.16)` / `#7fd9cc` / `#22b8a4` |
| cont | `#f0ebfb` / `#5b32a8` / `#8b5cf6` | `rgba(139,92,246,.18)` / `#c9b5fb` / `#a07cf8` |
| done | `#f1f2f4` / `#555d6b` / `#a3aab5` | `rgba(163,170,181,.12)` / `#a8b0bc` / `#6f7885` |

**Status:** `--st-<namn>-bg` och `--st-<namn>-ink`.

| Status | Ljust bg / ink | Mörkt bg / ink |
|---|---|---|
| new | `#eef0f3` / `#444c58` | `#232a34` / `#b9c1cc` |
| act | `#e7eefb` / `#1e4fa8` | `rgba(59,118,217,.18)` / `#a3c4f3` |
| ok | `#e6f4ea` / `#14632f` | `rgba(34,160,85,.16)` / `#86dba6` |
| warn | `#fdf3e1` / `#8a5300` | `rgba(224,160,48,.16)` / `#f0c27a` |
| bad | `#fdecec` / `#b42318` | `rgba(240,67,91,.16)` / `#ff9aa8` |

**Diagram och heatmap:**
- `--chart-done`: `#2f9e5b` i ljust, `#34b86a` i mörkt
- `--chart-rest`: `#cbd5e4` i ljust, `#2f3a4a` i mörkt
- `--chart-warn`: `#e0a030`
- `--heat-1`, `--heat-2`, `--heat-3`: `#dbe7f8`, `#a9c6ef`, `#5b93df` i ljust och `#1d2a3c`, `#284a78`, `#4a86d6` i mörkt

**Grundfärgerna** (`--bg`, `--surface`, `--surface2`, `--border`, `--text`) behålls som de är. De ligger redan nära förslaget och några av dem krävs av testet. I mörkt läge sätts `--text-2` och `--muted` enligt tabellen.

**Ta bort dubbletterna.** Ta bort det första `--tone-*`-blocket i `body.bdo-mode` (rad ~110–156), som ändå skrivs över. Kvar blir ett block.

**Låt de gamla `--tone-*`-variablerna peka på de nya.** Exempel: `--tone-green-fg: var(--st-ok-ink)` och `--tone-epic-fg: var(--text)`. Då följer gammal kod med direkt, utan att varje regel behöver skrivas om.

**Klart när:** temat byts utan att något ser trasigt ut, `python3 scripts/run_tests.py` går igenom och `git diff --check` är rent.

### 2. Epics, typer och grupprubriker

- `--tone-epic-fg` och `--tone-epic-bg` blir neutrala (text och yta 2). `tr.epic-row td.title-cell a` och `.epic-link` får `color: var(--text)`.
- Typen visas som en liten fyrkant, 8×8 px med `border-radius: 2px`, före titeln via `::before` med `background: var(--type-*)`. Ersätt `--epic-color`, `--feature-color` och `--story-color` med `--type-*`.
- `.kanban-card-type-icon-*` (rad 1591–1596) använder `--type-*`.
- `tr.project-row td` (rad 3681–3689): `background: var(--surface2)`, `border-top: 1px solid var(--border)`, länk och `::before` i `var(--text)` med vikt 700. Ingen cyan.
- `.prio-group-row` (rad 4481 och 4520): samma behandling som `tr.project-row`.
- `body.focus-mode tr.epic-row td.title-cell a` (rad 4390) har `#d2a8ff` och ska få `var(--text)`.

**Klart när:** inga röda eller lila titlar finns kvar i Backlog, Prioritering och Timeline.

### 3. Roadmap-faser

- Skriv om `.rm-col-*` och `.rm-col-header.rm-col-*` (rad 4641–4701) till `color: var(--ph-X-ink); background: var(--ph-X-bg); border-color: var(--ph-X-dot)`.
- Kolumnkroppen får en svag ton: `color-mix(in srgb, var(--ph-X-bg) 55%, transparent)`.
- `.rm-col-ejsatt` får streckad kant och ingen fyllning.
- `.rm-card.rm-col-*` (rad 4735–…): korten är vita (`--surface`), och `--rm-card-tint` får fasens `-dot`.
- `scripts/views/roadmap-view.js:110–111`: ersätt båda färgkartorna med `{ Now: 'var(--ph-now-ink)', … }`. Då behövs ingen uppdelning på tema i JS.
- Fasmärken i Backlog (Roadmap-kolumnen) ska visas som en piller med punkt: `bg`, `ink` och `dot`.
- Uppdatera `scripts/test_harness.html:438` till de nya värdena.

**Klart när:** alla kolumnrubriker går att läsa i båda teman och Later är grå.

### 4. Status och Aktivitet

- Statusmärkena (New, In Progress, Done) använder `--st-*`.
- I `activity-ticket-table.js:43` sätts "dagar sedan" i `var(--muted)` efter 30 dagar, inte `--danger`.
- I `activity-ticket-table.js:47–49` sätts Stillastående till `--st-warn-bg` och `--st-warn-ink` med punkt, och Aktiv till `--st-ok-*`. "Ingen aktivitet" får `--st-new-*`.
- Raden `border-bottom: rgba(125,133,144,.12)` på rad 53 ska bli `var(--border)`.
- `activity-state.js:79` har `#f0c040` och `#6bdb78`, som ska bli `var(--st-warn-ink)` och `var(--st-ok-ink)`.
- **Heatmap:** hitta `renderHeatmapCells` med `grep -rn "renderHeatmapCells" scripts bdo-devops-gui.html`. Byt cellfärgerna till `--heat-1`, `--heat-2` och `--heat-3`, tomma celler till `--surface2`, och uppdatera förklaringsrutan på samma sätt.
- Stapeln för klara stories har `--chart-done` på `--chart-rest`.

**Klart när:** Aktivitet bara är röd för fel.

### 5. Kanban

- `.kanban-card`: ta bort gradienten och den infällda skuggan. Använd `background: var(--surface)`, `border: 1px solid var(--border)`, `border-radius: var(--radius-lg)` och `box-shadow: var(--shadow-1)`.
- **Projektfärgen** visas bara som en 3 px vänsterkant, eller tas bort helt. Variabeln `--kanban-project-color` sätts fortfarande, så testet på `test_harness.html:1430` fortsätter fungera.
- `.kanban-card.updated-recently`: ingen svart ram. Kortet behåller sin kant, och märket `.kanban-card-updated-badge` får `--accent-soft` och `--accent-ink` med punkt.
- `.kanban-card.selected` får `border-color: var(--accent)` och `box-shadow: 0 0 0 2px var(--ring)`.
- `.kanban-card-state-age.tone-*` (rad 1542–1560) ska använda `--st-*`.
- Kolumnrubrikerna får en punkt i fasens eller statusens färg.
- `kanban-card-data.js:53–55` har en palett på 16 färger för projekt. Byt till 8 dämpade färger som syns på vitt, eller behåll den om projektfärgen bara visas i kanten.

**Klart när:** korten är vita och "Uppdaterad" syns utan att skrika.

### 6. Diagram och Datakvalitet

`scripts/views/analysis-view.js`:

| Rader | Idag | Ny färg |
|---|---|---|
| 18 | score-färger | `--st-ok-ink`, `--st-warn-ink`, `--st-bad-ink` |
| 35, 75 | staplar `#ff8a80`, `#79c0ff` | `--chart-warn`, eller `--chart-done` och `--accent` |
| 49–50 | KPI-siffror | `--st-ok-ink`, `--st-warn-ink` |
| 74 | risk | `--st-warn-ink`; `--st-bad-ink` bara för 0 % |
| 82, 130 | avvikelse | samma tre statusfärger |
| 119–125 | Run, Grow, Transform | `--ph-later-dot`, `--ph-next-dot`, `--ph-now-dot` |

- Status per feature (`status-work-charts.js` och `status-flow-charts.js`): klart i `--chart-done`, kvar i `--chart-rest`.

**Klart när:** inga hårdkodade hex-färger finns kvar i `analysis-view.js`.

### 7. Rensa övriga hårdkodade färger

Kör en vy i taget och byt till variabler. Filerna står i ordning efter antal hårdkodade färger:

1. `prioritering-view.js` (30)
2. `processmallar-theme.js` (25)
3. `timeline-view.js` (23)
4. `kalkyl-view.js` (21)
5. `dashboard.js` (21)
6. `git-linking-analysis-view.js` (9)
7. `kostnad-*` (6 per fil)
8. `estimation-view.js` (6)

Kör sedan `grep -nE "#[0-9a-fA-F]{6}|rgba\(" bdo-devops-gui.css` och ta reglerna i block.

Behåll en hårdkodad färg bara om den är en datafärg, som projektpaletten eller färger användaren valt. Skriv då en kommentar om det.

**Klart när:** `grep -c "rgba(88,166,255\|rgba(0,180,216\|#ff8a80\|#6bdb78\|#f0c040\|#79c0ff" bdo-devops-gui.css scripts/**/*.js` ger 0, utom i testfiler.

### 8. Verifiering

- Gå igenom alla flikar i ljust och mörkt läge: Backlog och dess underflikar, Kanban, Roadmap, Sprint, Board, Portfolio och Analys.
- Kontrollera kontrasten. Text på märken ska ha minst 4.5:1. Ink-värdena ovan klarar det på sina bg-värden.
- Kör `python3 scripts/run_tests.py` och `git diff --check`.
- Ta skärmdumpar och jämför dem med canvasen.

## Prompt till VS Code

> Läs `docs/farg-plan.md`. Gör steg 1 och kör `python3 scripts/run_tests.py` och `git diff --check`. Visa sedan diffen och stanna. Ändra bara färger, inte layout, typsnitt eller beteende. Behåll de hex-värden som `scripts/run_tests.py:155` kräver. När jag har godkänt fortsätter vi med nästa steg, ett steg i taget, med samma kontroller efter varje steg.
