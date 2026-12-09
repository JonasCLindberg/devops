from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
HARNESS_PATH = "/scripts/test_harness.html"
MASTER_PATH = ROOT / "bdo-devops-gui.html"
MASTER_MAX_BYTES = 525_000
MASTER_MAX_LINES = 13_500
INLINE_STYLE_MAX_MASTER = 78
INLINE_STYLE_MAX_SCRIPTS = 722
CHROME_CANDIDATES = (
    os.environ.get("CHROME_BIN"),
    shutil.which("google-chrome"),
    shutil.which("chromium"),
    shutil.which("chromium-browser"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
)


class QuietRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, _format, *args):
        pass


class TestResultParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.result = ""
        self.report_parts = []
        self.in_report = False

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "body":
            self.result = attributes.get("data-test-result", "")
        if tag == "pre" and attributes.get("id") == "test-results":
            self.in_report = True

    def handle_endtag(self, tag):
        if tag == "pre" and self.in_report:
            self.in_report = False

    def handle_data(self, data):
        if self.in_report:
            self.report_parts.append(data)


def find_browser() -> str | None:
    for candidate in CHROME_CANDIDATES:
        if candidate and Path(candidate).is_file():
            return candidate
    return None


def check_master_size() -> bool:
    content = MASTER_PATH.read_bytes()
    line_count = len(content.splitlines())
    byte_count = len(content)
    print(f"Master HTML size: {line_count} lines, {byte_count} bytes")
    if line_count > MASTER_MAX_LINES or byte_count > MASTER_MAX_BYTES:
        print(
            f"Master HTML exceeds interim limits ({MASTER_MAX_LINES} lines, {MASTER_MAX_BYTES} bytes).",
            file=sys.stderr,
        )
        return False
    return True


# Top-level declarations in the inline script: functions and global let/const/var.
GLOBAL_DEF = re.compile(r"^(?:(?:async )?function (\w+)\(|(?:let|const|var) (\w+)\b)", re.M)


def global_names(text: str) -> set[str]:
    return {a or b for a, b in GLOBAL_DEF.findall(text)}


def check_removed_functions() -> bool:
    """Fails when a top-level function or global variable that exists in the last commit's
    bdo-devops-gui.html was removed (or renamed) but its name is still used in the HTML or scripts."""
    try:
        committed = subprocess.run(
            ["git", "show", "HEAD:bdo-devops-gui.html"],
            cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True,
        ).stdout
    except (OSError, subprocess.CalledProcessError):
        print("Removed-function check skipped (git or HEAD not available).")
        return True

    current = MASTER_PATH.read_text(encoding="utf-8")
    removed = sorted(global_names(committed) - global_names(current))
    if not removed:
        return True

    sources = {"bdo-devops-gui.html": current}
    for path in sorted((ROOT / "scripts").rglob("*.js")) + [ROOT / "scripts" / "test_harness.html"]:
        sources[str(path.relative_to(ROOT))] = path.read_text(encoding="utf-8")

    dangling = {}
    for name in removed:
        # A bare use: not part of a longer identifier and not a member access (obj.name);
        # a spread ("...name") is a bare use.
        pattern = re.compile(r"(?<![\w$])(?<![^.]\.)" + re.escape(name) + r"(?![\w$])")
        hits = [f"{file}:{text.count(chr(10), 0, m.start()) + 1}" for file, text in sources.items() for m in pattern.finditer(text)]
        if hits:
            dangling[name] = hits
    if dangling:
        print("Globals removed since the last commit are still referenced:", file=sys.stderr)
        for name, hits in dangling.items():
            print(f"  {name}: {', '.join(hits[:5])}{' ...' if len(hits) > 5 else ''}", file=sys.stderr)
        return False
    print(f"Removed since last commit (no remaining references): {', '.join(removed)}")
    return True


def count_inline_styles() -> bool:
    master_count = MASTER_PATH.read_text(encoding="utf-8").count('style="')
    script_count = sum(path.read_text(encoding="utf-8").count('style="') for path in (ROOT / "scripts").rglob("*.js"))
    print(f"Inline styles: {master_count} in master, {script_count} in scripts")
    if master_count > INLINE_STYLE_MAX_MASTER:
        print(f"Master inline style count exceeds limit ({INLINE_STYLE_MAX_MASTER}).", file=sys.stderr)
        return False
    if script_count > INLINE_STYLE_MAX_SCRIPTS:
        print(f"Script inline style count exceeds limit ({INLINE_STYLE_MAX_SCRIPTS}).", file=sys.stderr)
        return False
    return True


def check_theme_variables() -> bool:
    css = (ROOT / "bdo-devops-gui.css").read_text(encoding="utf-8")
    forbidden = ("--accent2", "--select-color", "--select-fill", "light-mode")
    found = [name for name in forbidden if name in css]
    component_theme_selectors = re.findall(r"body\.bdo-mode\s+\.[^\s,{]+|body\.light-mode\s+\.[^\s,{]+", css)
    if found or component_theme_selectors:
        if found:
            print("Legacy theme tokens found:", ", ".join(found), file=sys.stderr)
        if component_theme_selectors:
            print("Body component theme selectors found:", len(component_theme_selectors), file=sys.stderr)
        return False
    required = ("#0d1015", "#141920", "#252c36", "#f5f6f8", "#ffffff", "#e2e5ea", "#0b5cad", "#d4122f")
    missing = [value for value in required if value not in css]
    if missing:
        print("Missing theme palette values:", ", ".join(missing), file=sys.stderr)
        return False
    print("Theme variables: no legacy tokens or component selectors")
    return True


def main() -> int:
    if not check_master_size():
        return 1
    if not count_inline_styles():
        return 1
    if not check_theme_variables():
        return 1
    if not check_removed_functions():
        return 1

    browser = find_browser()
    if not browser:
        print("Chrome or Chromium not found. Set CHROME_BIN to its executable path.", file=sys.stderr)
        return 2

    server = ThreadingHTTPServer(("127.0.0.1", 0), QuietRequestHandler)
    server_thread = threading.Thread(target=server.serve_forever, daemon=True)
    server_thread.start()
    harness_url = f"http://localhost:{server.server_port}{HARNESS_PATH}"

    try:
        with tempfile.TemporaryDirectory(prefix="devops-gui-tests-") as profile_dir:
            command = [
                browser,
                "--headless=new",
                "--disable-gpu",
                "--disable-background-networking",
                "--no-first-run",
                "--no-default-browser-check",
                f"--user-data-dir={profile_dir}",
                "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost",
                "--virtual-time-budget=10000",
                "--dump-dom",
                harness_url,
            ]
            completed = subprocess.run(
                command,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=45,
                check=False,
            )
    except subprocess.TimeoutExpired:
        print("Browser test run timed out.", file=sys.stderr)
        return 1
    finally:
        server.shutdown()
        server.server_close()

    parser = TestResultParser()
    parser.feed(completed.stdout)
    report_text = "".join(parser.report_parts)

    if completed.returncode != 0 or not report_text:
        print("Browser test harness did not return a result.", file=sys.stderr)
        print(f"Browser exit code: {completed.returncode}", file=sys.stderr)
        if completed.stdout:
            print("Browser output (tail):", file=sys.stderr)
            print(completed.stdout[-3000:], file=sys.stderr)
        if completed.stderr:
            print(completed.stderr[-3000:], file=sys.stderr)
        return 1

    try:
        report = json.loads(report_text)
    except json.JSONDecodeError:
        print("Could not parse the browser test report:", report_text, file=sys.stderr)
        return 1

    if parser.result != "passed" or not report.get("ok"):
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 1

    print("Domain tests: passed ({passed})".format(**report["domain"]))
    print("UI smoke tests: passed ({passed})".format(**report["smoke"]))
    print("Domain module tests: passed ({passed})".format(**report["domainModule"]))
    print("API client tests: passed ({passed})".format(**report["apiClient"]))
    print("Roadmap state tests: passed ({passed})".format(**report["roadmapState"]))
    print("Roadmap view tests: passed ({passed})".format(**report["roadmapView"]))
    print("Board native view tests: passed ({passed})".format(**report["boardNativeView"]))
    print("Board UI state tests: passed ({passed})".format(**report["boardUiState"]))
    print("Importer tab view tests: passed ({passed})".format(**report["importerTab"]))
    print("Importer data tests: passed ({passed})".format(**report["importerData"]))
    print("Info template data tests: passed ({passed})".format(**report["infoTemplateData"]))
    print("Info state tests: passed ({passed})".format(**report["infoState"]))
    print("Processmallar data tests: passed ({passed})".format(**report["processmallarData"]))
    print("Processmallar theme tests: passed ({passed})".format(**report["processmallarTheme"]))
    print("Sprint Goals view tests: passed ({passed})".format(**report["sprintGoalsView"]))
    print("Prioritering view tests: passed ({passed})".format(**report["prioriteringView"]))
    print("Prioritering state tests: passed ({passed})".format(**report["prioriteringState"]))
    print("Prioritering tab tests: passed ({passed})".format(**report["prioriteringTab"]))
    print("Prioritering data tests: passed ({passed})".format(**report["prioriteringData"]))
    print("Audit view tests: passed ({passed})".format(**report["auditView"]))
    print("Dashboard view tests: passed ({passed})".format(**report["dashboardView"]))
    print("T-shirt table tests: passed ({passed})".format(**report["tshirtTables"]))
    print("Kalkyl view tests: passed ({passed})".format(**report["kalkylView"]))
    print("Roadmap card tests: passed ({passed})".format(**report["roadmapCards"]))
    print("Kanban card tests: passed ({passed})".format(**report["kanbanCard"]))
    print("Kanban board view tests: passed ({passed})".format(**report["kanbanBoardView"]))
    print("Kostnad mapping row tests: passed ({passed})".format(**report["kostnadRows"]))
    print("Kostnad mapping view tests: passed ({passed})".format(**report["kostnadView"]))
    print("Kostnad report tests: passed ({passed})".format(**report["kostnadReport"]))
    print("Kostnad import tests: passed ({passed})".format(**report["kostnadImport"]))
    print("Portfolio active Epics tests: passed ({passed})".format(**report["portfolioActiveEpics"]))
    print("Activity state tests: passed ({passed})".format(**report["activityState"]))
    print("Activity calendar tests: passed ({passed})".format(**report["activityCalendar"]))
    print("Activity progress tests: passed ({passed})".format(**report["activityProgress"]))
    print("Activity event tests: passed ({passed})".format(**report["activityEvents"]))
    print("Activity hierarchy tests: passed ({passed})".format(**report["activityHierarchy"]))
    print("Activity date range tests: passed ({passed})".format(**report["activityDateRange"]))
    print("Activity selection tests: passed ({passed})".format(**report["activitySelection"]))
    print("Activity heatmap tests: passed ({passed})".format(**report["activityHeatmap"]))
    print("Activity ticket table tests: passed ({passed})".format(**report["activityTicketTable"]))
    print("Activity list row tests: passed ({passed})".format(**report["activityListRows"]))
    print("Activity tab view tests: passed ({passed})".format(**report["activityTabView"]))
    print("Activity tab render tests: passed ({passed})".format(**report["activityTabRender"]))
    print("Activity Git table tests: passed ({passed})".format(**report["activityGitTable"]))
    print("Activity Git data tests: passed ({passed})".format(**report["activityGitData"]))
    print("Git ticket link tests: passed ({passed})".format(**report["gitTicketLinks"]))
    print("Git linking analysis tests: passed ({passed})".format(**report["gitLinkingAnalysis"]))
    print("Git commit noise tests: passed ({passed})".format(**report["gitCommitNoise"]))
    print("Git linking view tests: passed ({passed})".format(**report["gitLinkingView"]))
    print("Git pull request table tests: passed ({passed})".format(**report["gitPullRequestTable"]))
    print("Git stats overview tests: passed ({passed})".format(**report["gitStatsOverview"]))
    print("Git stats overview view tests: passed ({passed})".format(**report["gitStatsOverviewView"]))
    print("Git stats table tests: passed ({passed})".format(**report["gitStatsTable"]))
    print("Git stats table view tests: passed ({passed})".format(**report["gitStatsTableView"]))
    print("Git export tests: passed ({passed})".format(**report["gitExport"]))
    print("Git commit table tests: passed ({passed})".format(**report["gitCommitTable"]))
    print("Git API read tests: passed ({passed})".format(**report["gitApiRead"]))
    print("Git data fetch tests: passed ({passed})".format(**report["gitDataFetch"]))
    print("Git toolbar tests: passed ({passed})".format(**report["gitToolbar"]))
    print("Commits tab render tests: passed ({passed})".format(**report["commitsTabRender"]))
    print("Workflow rule tests: passed ({passed})".format(**report["workflowRules"]))
    print("Status flow data tests: passed ({passed})".format(**report["statusFlowData"]))
    print("Status view tests: passed ({passed})".format(**report["statusView"]))
    print("Status flow chart view tests: passed ({passed})".format(**report["statusFlowCharts"]))
    print("Status work chart view tests: passed ({passed})".format(**report["statusWorkCharts"]))
    print("Status cycle data tests: passed ({passed})".format(**report["statusCycleData"]))
    print("Status burndown data tests: passed ({passed})".format(**report["statusBurndownData"]))
    print("Status feature data tests: passed ({passed})".format(**report["statusFeatureData"]))
    print("Status feature PDF tests: passed ({passed})".format(**report["statusFeaturePdf"]))
    print("Kanban sprint data tests: passed ({passed})".format(**report["kanbanSprintData"]))
    print("Kanban ordering tests: passed ({passed})".format(**report["kanbanOrdering"]))
    print("Backlog data tests: passed ({passed})".format(**report["backlogData"]))
    print("Backlog state tests: passed ({passed})".format(**report["backlogState"]))
    print("Items postprocess tests: passed ({passed})".format(**report["itemsPostprocess"]))
    print("Items API fetch tests: passed ({passed})".format(**report["itemsApiFetch"]))
    print("Backlog table view tests: passed ({passed})".format(**report["backlogTableView"]))
    print("Timeline state tests: passed ({passed})".format(**report["timelineState"]))
    print("Backlog table row tests: passed ({passed})".format(**report["backlogTableRows"]))
    print("Timeline view tests: passed ({passed})".format(**report["timelineView"]))
    print("Sprint Goals data tests: passed ({passed})".format(**report["sprintGoalsData"]))
    print("Sprint state tests: passed ({passed})".format(**report["sprintState"]))
    print("Estimation data tests: passed ({passed})".format(**report["estimationData"]))
    print("Estimation state tests: passed ({passed})".format(**report["estimationState"]))
    print("Estimation view tests: passed ({passed})".format(**report["estimationView"]))
    print("Analysis view tests: passed ({passed})".format(**report["analysisView"]))
    print("Epic analysis data tests: passed ({passed})".format(**report["epicAnalysisData"]))
    print("Epic analysis view tests: passed ({passed})".format(**report["epicAnalysisView"]))
    print("Project favorites data tests: passed ({passed})".format(**report["projectFavoritesData"]))
    print("Project directory API tests: passed ({passed})".format(**report["projectDirectoryApi"]))
    print("Project panel view tests: passed ({passed})".format(**report["projectPanelView"]))
    print("Project panel state tests: passed ({passed})".format(**report["projectPanelState"]))
    print("T-shirt settings data tests: passed ({passed})".format(**report["tshirtSettingsData"]))
    print("Settings view tests: passed ({passed})".format(**report["settingsView"]))
    print("Navigation tests: passed ({passed})".format(**report["navigation"]))
    print("UI preferences tests: passed ({passed})".format(**report["uiPreferences"]))
    print("Backlog filter tests: passed ({passed})".format(**report["backlogFilter"]))
    print("Status PDF export tests: passed ({passed})".format(**report["statusPdfExport"]))
    print("Status lanes view tests: passed ({passed})".format(**report["statusLanesView"]))
    print("Kanban card data tests: passed ({passed})".format(**report["kanbanCardData"]))
    print("Kanban move plan tests: passed ({passed})".format(**report["kanbanMovePlan"]))
    print("Sprint iterations tests: passed ({passed})".format(**report["sprintIterations"]))
    print("Sprint board chrome tests: passed ({passed})".format(**report["sprintBoardChrome"]))
    print("Sprint move plan tests: passed ({passed})".format(**report["sprintMovePlan"]))
    print("Sprint goal links tests: passed ({passed})".format(**report["sprintGoalLinks"]))
    print("Board model tests: passed ({passed})".format(**report["boardModel"]))
    print("Board data tests: passed ({passed})".format(**report["boardData"]))
    print("Board command tests: passed ({passed})".format(**report["boardCommands"]))
    print("Board DevOps flow tests: passed ({passed})".format(**report["boardDevOpsFlows"]))
    print("Backlog rows tests: passed ({passed})".format(**report["backlogRows"]))
    print("Work item modal tests: passed ({passed})".format(**report["workItemModal"]))
    print("Work item create tests: passed ({passed})".format(**report["workItemCreate"]))
    print("Kanban state tests: passed ({passed})".format(**report["kanbanState"]))
    print("Reference integrity: {memberChecks} module members and {handlerChecks} inline handlers checked".format(**report["referenceIntegrity"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())