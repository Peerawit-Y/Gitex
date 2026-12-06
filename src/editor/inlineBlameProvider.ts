import * as vscode from 'vscode';
import { formatRelativeTime, getLineBlame } from '../git/blameService.js';

export class InlineBlameController implements vscode.Disposable {
  private readonly decorationType: vscode.TextEditorDecorationType;
  private readonly disposables: vscode.Disposable[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.decorationType = vscode.window.createTextEditorDecorationType({
      after: {
        margin: '0 0 0 3em',
        color: new vscode.ThemeColor('editorCodeLens.foreground'),
        fontStyle: 'italic',
      },
      isWholeLine: true,
    });

    this.disposables.push(
      this.decorationType,
      vscode.window.onDidChangeActiveTextEditor((editor) => this.scheduleUpdate(editor)),
      vscode.window.onDidChangeTextEditorSelection((e) => this.scheduleUpdate(e.textEditor)),
    );

    if (vscode.window.activeTextEditor) {
      this.scheduleUpdate(vscode.window.activeTextEditor);
    }
  }

  private scheduleUpdate(editor: vscode.TextEditor | undefined) {
    if (this.timer) clearTimeout(this.timer);
    if (!editor || editor.document.uri.scheme !== 'file') {
      return;
    }

    this.timer = setTimeout(() => {
      void this.updateEditor(editor);
    }, 160);
  }

  private async updateEditor(editor: vscode.TextEditor) {
    if (editor.document.uri.scheme !== 'file') return;
    const lineIdx = editor.selection.active.line;
    const filePath = editor.document.uri.fsPath;

    const blame = await getLineBlame(filePath, lineIdx + 1);
    if (!blame) {
      editor.setDecorations(this.decorationType, []);
      return;
    }

    // Ensure cursor hasn't moved while git blame was running
    if (editor.selection.active.line !== lineIdx) return;

    const relTime = blame.isUncommitted ? 'uncommitted' : formatRelativeTime(blame.authorTime);
    const shortSummary =
      blame.summary.length > 52 ? `${blame.summary.slice(0, 52)}…` : blame.summary;
    const contentText = blame.isUncommitted
      ? `You · ${blame.summary}`
      : `${blame.author}, ${relTime} · ${shortSummary}`;

    const hover = new vscode.MarkdownString(
      blame.isUncommitted
        ? `**Gitex Inline Blame**\n\nUncommitted change on line ${lineIdx + 1}.\n\n[Open in Gitex Graph](command:gitex.openGraph)`
        : `**Gitex Inline Blame** (\`${blame.shortHash}\`)\n\n**${blame.summary}**\n\nAuthor: **${blame.author}** · ${relTime}\n\n[Open in Gitex 2D Graph](command:gitex.openGraph)`,
    );
    hover.isTrusted = true;

    const lineEnd = editor.document.lineAt(lineIdx).range.end;
    const range = new vscode.Range(lineEnd, lineEnd);

    editor.setDecorations(this.decorationType, [
      {
        range,
        hoverMessage: hover,
        renderOptions: {
          after: {
            contentText,
          },
        },
      },
    ]);
  }

  public dispose() {
    if (this.timer) clearTimeout(this.timer);
    for (const d of this.disposables) d.dispose();
  }
}
