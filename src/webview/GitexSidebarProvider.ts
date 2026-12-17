import * as vscode from 'vscode';

interface SidebarSettings {
  inlineBlame: boolean;
  inlineBlameStyle: 'pill' | 'subtle';
  codeLens: boolean;
  statusBar: boolean;
  maxCommits: number;
  defaultZoom: number;
  compact: boolean;
  namedBranchesOnly: boolean;
  pathTracer: boolean;
  showMinimap: boolean;
  conflictRadar: boolean;
  autoRefresh: boolean;
  petEnabled: boolean;
  petSpecies: 'cat' | 'dog' | 'fox';
  showXpCard: boolean;
}

const ALL_KEYS = [
  'inlineBlame.enabled',
  'inlineBlame.style',
  'codeLens.enabled',
  'statusBar.enabled',
  'graph.maxCommits',
  'graph.defaultZoom',
  'graph.compact',
  'graph.namedBranchesOnly',
  'graph.pathTracer',
  'graph.showMinimap',
  'graph.conflictRadar',
  'graph.autoRefresh',
  'pet.enabled',
  'pet.species',
  'pet.showXpCard',
];

export class GitexSidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'gitex.launcherView';
  private view: vscode.WebviewView | undefined;

  public resolveWebviewView(webviewView: vscode.WebviewView) {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = this.getHtml();

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      if (msg.type === 'openGraph') {
        await vscode.commands.executeCommand('gitex.openGraph');
      } else if (msg.type === 'openNativeSettings') {
        await vscode.commands.executeCommand('workbench.action.openSettings', '@ext:peerawit-y');
      } else if (msg.type === 'resetDefaults') {
        const cfg = vscode.workspace.getConfiguration('gitex');
        for (const key of ALL_KEYS) {
          await cfg.update(key, undefined, vscode.ConfigurationTarget.Global);
        }
        this.pushSettings();
        void vscode.window.showInformationMessage('Gitex settings reset to defaults.');
      } else if (msg.type === 'getSettings') {
        this.pushSettings();
      } else if (msg.type === 'updateSetting') {
        const cfg = vscode.workspace.getConfiguration('gitex');
        await cfg.update(msg.key, msg.value, vscode.ConfigurationTarget.Global);
        this.pushSettings();
      }
    });

    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('gitex')) {
        this.pushSettings();
      }
    });

    this.pushSettings();
  }

  private readSettings(): SidebarSettings {
    const cfg = vscode.workspace.getConfiguration('gitex');
    return {
      inlineBlame: cfg.get<boolean>('inlineBlame.enabled', true),
      inlineBlameStyle: cfg.get<'pill' | 'subtle'>('inlineBlame.style', 'pill'),
      codeLens: cfg.get<boolean>('codeLens.enabled', true),
      statusBar: cfg.get<boolean>('statusBar.enabled', true),
      maxCommits: cfg.get<number>('graph.maxCommits', 200),
      defaultZoom: cfg.get<number>('graph.defaultZoom', 100),
      compact: cfg.get<boolean>('graph.compact', false),
      namedBranchesOnly: cfg.get<boolean>('graph.namedBranchesOnly', false),
      pathTracer: cfg.get<boolean>('graph.pathTracer', true),
      showMinimap: cfg.get<boolean>('graph.showMinimap', true),
      conflictRadar: cfg.get<boolean>('graph.conflictRadar', true),
      autoRefresh: cfg.get<boolean>('graph.autoRefresh', true),
      petEnabled: cfg.get<boolean>('pet.enabled', true),
      petSpecies: cfg.get<'cat' | 'dog' | 'fox'>('pet.species', 'cat'),
      showXpCard: cfg.get<boolean>('pet.showXpCard', true),
    };
  }

  private pushSettings() {
    void this.view?.webview.postMessage({
      type: 'settings',
      payload: this.readSettings(),
    });
  }

  private getHtml(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body {
      margin: 0;
      padding: 12px 12px 24px;
      font-family: var(--vscode-font-family, system-ui, sans-serif);
      font-size: var(--vscode-font-size, 13px);
      color: var(--vscode-foreground);
    }
    .hero-btn {
      width: 100%;
      padding: 8px 12px;
      border: none;
      border-radius: 6px;
      background: var(--vscode-button-background, #0e639c);
      color: var(--vscode-button-foreground, #ffffff);
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      margin-bottom: 12px;
    }
    .hero-btn:hover {
      background: var(--vscode-button-hoverBackground, #1177bb);
    }
    .section-title {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      opacity: 0.65;
      margin: 14px 0 6px;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 6px;
      margin-bottom: 3px;
      background: rgba(255, 255, 255, 0.03);
    }
    .row label {
      font-size: 12px;
      cursor: pointer;
      flex: 1;
    }
    .row input[type="checkbox"] {
      accent-color: #38bdf8;
      cursor: pointer;
      width: 15px;
      height: 15px;
    }
    select {
      padding: 2px 6px;
      border-radius: 4px;
      border: 1px solid var(--vscode-dropdown-border, #3c3c3c);
      background: var(--vscode-dropdown-background, #252526);
      color: var(--vscode-dropdown-foreground, #cccccc);
      font-size: 11.5px;
    }
    .footer-actions {
      display: flex;
      gap: 6px;
      margin-top: 16px;
    }
    .sec-btn {
      flex: 1;
      padding: 5px 8px;
      border-radius: 5px;
      border: 1px solid var(--vscode-panel-border, #3c3c3c);
      background: transparent;
      color: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .sec-btn:hover {
      background: rgba(255, 255, 255, 0.06);
    }
    .hint {
      margin-top: 10px;
      font-size: 11px;
      opacity: 0.58;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <button class="hero-btn" id="openBtn">⎇ Open Visual Git Graph</button>

  <div class="section-title">Editor & Status Bar</div>
  <div class="row">
    <label for="inlineBlame">Inline Git Blame</label>
    <input type="checkbox" id="inlineBlame" />
  </div>
  <div class="row">
    <label for="inlineBlameStyle">Blame Style</label>
    <select id="inlineBlameStyle">
      <option value="pill">Pill Badge</option>
      <option value="subtle">Subtle Text</option>
    </select>
  </div>
  <div class="row">
    <label for="codeLens">File Header CodeLens</label>
    <input type="checkbox" id="codeLens" />
  </div>
  <div class="row">
    <label for="statusBar">Status Bar Badges</label>
    <input type="checkbox" id="statusBar" />
  </div>

  <div class="section-title">2D Swimlane Graph</div>
  <div class="row">
    <label for="maxCommits">Initial Commits</label>
    <select id="maxCommits">
      <option value="100">100</option>
      <option value="200">200</option>
      <option value="500">500</option>
    </select>
  </div>
  <div class="row">
    <label for="defaultZoom">Default Zoom</label>
    <select id="defaultZoom">
      <option value="75">75%</option>
      <option value="100">100%</option>
      <option value="115">115%</option>
    </select>
  </div>
  <div class="row">
    <label for="compact">Compact Rows</label>
    <input type="checkbox" id="compact" />
  </div>
  <div class="row">
    <label for="namedBranchesOnly">Named Branches Only</label>
    <input type="checkbox" id="namedBranchesOnly" />
  </div>
  <div class="row">
    <label for="pathTracer">Path Tracer</label>
    <input type="checkbox" id="pathTracer" />
  </div>
  <div class="row">
    <label for="showMinimap">Timeline Minimap</label>
    <input type="checkbox" id="showMinimap" />
  </div>
  <div class="row">
    <label for="conflictRadar">Conflict Radar</label>
    <input type="checkbox" id="conflictRadar" />
  </div>
  <div class="row">
    <label for="autoRefresh">Auto-Refresh (.git)</label>
    <input type="checkbox" id="autoRefresh" />
  </div>

  <div class="section-title">Git Pet Companion</div>
  <div class="row">
    <label for="petEnabled">Show Git Pet</label>
    <input type="checkbox" id="petEnabled" />
  </div>
  <div class="row">
    <label for="petSpecies">Pet Species</label>
    <select id="petSpecies">
      <option value="cat">🐱 Cat</option>
      <option value="dog">🐶 Dog</option>
      <option value="fox">🦊 Fox</option>
    </select>
  </div>
  <div class="row">
    <label for="showXpCard">Show Level & XP Card</label>
    <input type="checkbox" id="showXpCard" />
  </div>

  <div class="footer-actions">
    <button class="sec-btn" id="resetBtn">↺ Reset</button>
    <button class="sec-btn" id="nativeBtn">⚙ All Settings</button>
  </div>

  <div class="hint">Shortcut: <strong>Cmd+Alt+G</strong> · Applies immediately</div>

  <script>
    const vscode = acquireVsCodeApi();
    const $ = (id) => document.getElementById(id);

    $('openBtn').addEventListener('click', () => vscode.postMessage({ type: 'openGraph' }));
    $('resetBtn').addEventListener('click', () => vscode.postMessage({ type: 'resetDefaults' }));
    $('nativeBtn').addEventListener('click', () => vscode.postMessage({ type: 'openNativeSettings' }));

    const bindCheck = (id, key) => {
      $(id).addEventListener('change', (e) => {
        vscode.postMessage({ type: 'updateSetting', key, value: e.target.checked });
      });
    };
    const bindSelect = (id, key, isNum = false) => {
      $(id).addEventListener('change', (e) => {
        const val = isNum ? Number(e.target.value) : e.target.value;
        vscode.postMessage({ type: 'updateSetting', key, value: val });
      });
    };

    bindCheck('inlineBlame', 'inlineBlame.enabled');
    bindSelect('inlineBlameStyle', 'inlineBlame.style');
    bindCheck('codeLens', 'codeLens.enabled');
    bindCheck('statusBar', 'statusBar.enabled');
    bindSelect('maxCommits', 'graph.maxCommits', true);
    bindSelect('defaultZoom', 'graph.defaultZoom', true);
    bindCheck('compact', 'graph.compact');
    bindCheck('namedBranchesOnly', 'graph.namedBranchesOnly');
    bindCheck('pathTracer', 'graph.pathTracer');
    bindCheck('showMinimap', 'graph.showMinimap');
    bindCheck('conflictRadar', 'graph.conflictRadar');
    bindCheck('autoRefresh', 'graph.autoRefresh');
    bindCheck('petEnabled', 'pet.enabled');
    bindSelect('petSpecies', 'pet.species');
    bindCheck('showXpCard', 'pet.showXpCard');

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg.type === 'settings') {
        const s = msg.payload;
        $('inlineBlame').checked = s.inlineBlame;
        $('inlineBlameStyle').value = s.inlineBlameStyle;
        $('codeLens').checked = s.codeLens;
        $('statusBar').checked = s.statusBar;
        $('maxCommits').value = String(s.maxCommits);
        $('defaultZoom').value = String(s.defaultZoom);
        $('compact').checked = s.compact;
        $('namedBranchesOnly').checked = s.namedBranchesOnly;
        $('pathTracer').checked = s.pathTracer;
        $('showMinimap').checked = s.showMinimap;
        $('conflictRadar').checked = s.conflictRadar;
        $('autoRefresh').checked = s.autoRefresh;
        $('petEnabled').checked = s.petEnabled;
        $('petSpecies').value = s.petSpecies;
        $('showXpCard').checked = s.showXpCard;
      }
    });

    vscode.postMessage({ type: 'getSettings' });
  </script>
</body>
</html>`;
  }
}
