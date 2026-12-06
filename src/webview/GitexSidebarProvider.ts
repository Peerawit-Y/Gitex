import * as vscode from 'vscode';

interface SidebarSettings {
  inlineBlame: boolean;
  codeLens: boolean;
  statusBar: boolean;
  petEnabled: boolean;
  petSpecies: 'cat' | 'dog' | 'fox';
}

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
      codeLens: cfg.get<boolean>('codeLens.enabled', true),
      statusBar: cfg.get<boolean>('statusBar.enabled', true),
      petEnabled: cfg.get<boolean>('pet.enabled', true),
      petSpecies: cfg.get<'cat' | 'dog' | 'fox'>('pet.species', 'cat'),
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
      padding: 14px 12px;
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
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      margin-bottom: 16px;
    }
    .hero-btn:hover {
      background: var(--vscode-button-hoverBackground, #1177bb);
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      opacity: 0.65;
      margin: 14px 0 8px;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 8px;
      border-radius: 6px;
      margin-bottom: 4px;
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
      padding: 3px 6px;
      border-radius: 4px;
      border: 1px solid var(--vscode-dropdown-border, #3c3c3c);
      background: var(--vscode-dropdown-background, #252526);
      color: var(--vscode-dropdown-foreground, #cccccc);
      font-size: 12px;
    }
    .hint {
      margin-top: 14px;
      font-size: 11px;
      opacity: 0.6;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <button class="hero-btn" id="openBtn">⎇ Open Visual Git Graph</button>

  <div class="section-title">Editor Settings</div>
  <div class="row">
    <label for="inlineBlame">Inline Git Blame Pill</label>
    <input type="checkbox" id="inlineBlame" />
  </div>
  <div class="row">
    <label for="codeLens">File Header CodeLens</label>
    <input type="checkbox" id="codeLens" />
  </div>
  <div class="row">
    <label for="statusBar">Status Bar Badges</label>
    <input type="checkbox" id="statusBar" />
  </div>

  <div class="section-title">Git Pet Companion</div>
  <div class="row">
    <label for="petEnabled">Show Git Pet on main</label>
    <input type="checkbox" id="petEnabled" />
  </div>
  <div class="row">
    <label for="petSpecies">Default Pet</label>
    <select id="petSpecies">
      <option value="cat">🐱 Cat</option>
      <option value="dog">🐶 Dog</option>
      <option value="fox">🦊 Fox</option>
    </select>
  </div>

  <div class="hint">
    Shortcut: <strong>Cmd+Alt+G</strong><br/>
    All settings apply immediately.
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    const $ = (id) => document.getElementById(id);

    $('openBtn').addEventListener('click', () => vscode.postMessage({ type: 'openGraph' }));

    const bindCheck = (id, key) => {
      $(id).addEventListener('change', (e) => {
        vscode.postMessage({ type: 'updateSetting', key, value: e.target.checked });
      });
    };
    bindCheck('inlineBlame', 'inlineBlame.enabled');
    bindCheck('codeLens', 'codeLens.enabled');
    bindCheck('statusBar', 'statusBar.enabled');
    bindCheck('petEnabled', 'pet.enabled');

    $('petSpecies').addEventListener('change', (e) => {
      vscode.postMessage({ type: 'updateSetting', key: 'pet.species', value: e.target.value });
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg.type === 'settings') {
        $('inlineBlame').checked = msg.payload.inlineBlame;
        $('codeLens').checked = msg.payload.codeLens;
        $('statusBar').checked = msg.payload.statusBar;
        $('petEnabled').checked = msg.payload.petEnabled;
        $('petSpecies').value = msg.payload.petSpecies;
      }
    });

    vscode.postMessage({ type: 'getSettings' });
  </script>
</body>
</html>`;
  }
}
