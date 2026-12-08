# CLAUDE.md

Klientbaserad webbapp (ingen byggprocess, inga npm-beroenden) för Azure DevOps-backloggar.
Huvudappen är `bdo-devops-gui.html`. Se `README.md` för funktioner och krav på DevOps-fält.

## Pågående arbete: modularisering

Målet är att krympa `bdo-devops-gui.html` genom att flytta ut JS till `scripts/` och CSS till
`bdo-devops-gui.css`. Kvar inline finns fortfarande ett stort `<script>`-block; efter senaste
modulariseringsserien är huvudfilen cirka 13 100 rader. Använd `run_tests.py` som storleksvakt i stället
för att förlita dig på en uppskattad funktionsräkning.

Arbeta i små steg: ett område per steg, kör testerna, checka in. Ändra inte beteende i samma steg som kod flyttas.

## Modulmönster

Varje fil är en IIFE som exponerar ett fryst objekt på `window`, med namnet `DevOps<Namn>`:

```js
(function initializeDevOpsFooView(global) {
  function renderFoo(items) { /* ... */ }
  global.DevOpsFooView = Object.freeze({ renderFoo });
})(window);
```

- `scripts/*.js`: data- och domänlogik utan DOM (t.ex. `*-data.js`, `domain.js`, `workflow-rules.js`).
- `scripts/views/*.js`: HTML-rendering och vylogik (t.ex. `*-view.js`, `*-table.js`).
- Håll moduler rena: ta in beroenden som argument i stället för att läsa globala variabler när det går.
- Inline-koden anropar modulerna via `window.DevOpsXxx`. Globala hjälpfunktioner som `escHtml` finns
  fortfarande inline och skickas in som argument i testerna.
- Nya filer läggs till som `<script src="scripts/...">` i `bdo-devops-gui.html`. Ordningen spelar roll:
  en modul måste laddas efter de moduler den använder och före inline-blocket.
- Inline `onclick`/`onchange`-attribut i genererad HTML anropar globala funktioner. De måste fortfarande
  finnas på `window` efter en utbrytning.
- Innan en inline-funktion tas bort: sök efter namnet som ord (`\bnamn\b`), inte bara som anrop `namn(`.
  Funktioner skickas ofta som referenser i helper-objekt (t.ex. `startOfWeekMs: boardNativeStartOfWeekMs`),
  och de vägarna täcks inte alltid av testerna. Två automatiska kontroller fångar de vanligaste missarna:
  - `run_tests.py` jämför med senaste commit och fallerar om en borttagen funktion fortfarande används.
    Kör därför testerna *före* incheckning.
  - Testharnessen (`referenceIntegrity`) kontrollerar att varje `DevOpsXxx.medlem` finns och att varje
    funktion som anropas från ett inline-attribut (`onclick="..."` m.fl., även i genererad HTML) är global.

## Tillstånd per flik

Flikarnas tillstånd flyttas från lösa globala `let` till ett objekt per flik, skapat av en modul
(`DevOpsXxxState.create(...)`), t.ex. `kanbanState` från `scripts/kanban-state.js`. Modulen tar storage bara
när den behöver persistenta värden. Inline-koden och
genererade `onclick`-attribut läser och skriver `kanbanState.falt`. Det är första steget innan flikens
render-funktion kan flyttas till en vy som tar tillståndet som parameter. State-objekt finns nu för Kanban,
Prioritering, Status, Sprint, Tidslinje och Backlog; Roadmap och Kalkyl hade redan egna state-objekt.
Aktivitet, Commits, Info/Processmallar och mindre inställningsflikar återstår.

Vid namnbyten av globala variabler: ersätt även användningar efter spridningsoperatorn (`[...namn]`), och kör
testerna – `run_tests.py` fallerar om ett borttaget globalt namn fortfarande används.

## Tester

```bash
python3 scripts/run_tests.py
```

- Startar en lokal server, laddar `scripts/test_harness.html` i headless Chrome/Edge. Harnessen laddar appen
  i en iframe och kör alla `run*Tests`.
- Ny modul: lägg till en `run<Namn>Tests(...)`-funktion i `test_harness.html`, anropa den i `handleAppLoad`,
  ta med resultatet i `report`. `report.ok` räknas fram från alla poster i `report`, så varje testgrupp
  måste returnera ett objekt med `ok: true/false`.
- `run_tests.py` har storleksgränser för huvudfilen (`MASTER_MAX_LINES=13500`, `MASTER_MAX_BYTES=525000`).
  Sänk dem vidare när huvudfilen krymper så att koden inte växer tillbaka.
- Kör även `git diff --check` före incheckning.
- `scripts/app-self-tests.js` (`runPhase6DomainTests`, `runStep7UiSmokeTests`) laddas inte av appen. Harnessen
  lägger in filen i app-ramen, där den delar appens globala scope. Lägg aldrig testkod i `bdo-devops-gui.html`.

## Förhandsvisning

`.claude/launch.json` har konfigurationen `devops-gui` (`python3 -m http.server 8765`). Öppna
`http://localhost:8765/bdo-devops-gui.html` och kontrollera att konsolen är fri från fel efter varje steg.
Testharnessen kan också öppnas på `http://localhost:8765/scripts/test_harness.html`.
`http.server` skickar inga cache-headers, så webbläsaren kan visa en gammal version av HTML-filen efter
en ändring. Ladda med en ny query-parameter (t.ex. `?v=2`) och kontrollera att de nya `<script>`-taggarna finns.

Appen sparar PAT och inställningar i `localStorage`. Läs eller ändra inte användarens PAT.

Sprintens felsökningsloggning är avstängd som standard. Slå på den med
`localStorage.setItem('devops_sprint_debug', '1')` och ladda om (loggen hamnar i konsolen och `window.sprintDebugLog`).

## Konventioner

- UI-texter och README skrivs på svenska.
- Användaren synkar repot mot GitHub från VS Code. Checka in eller pusha bara när det efterfrågas.
