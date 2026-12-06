import * as vscode from 'vscode';
import { getFileSummary } from '../git/blameService.js';

export class FileCodeLensProvider implements vscode.CodeLensProvider {
  public async provideCodeLenses(document: vscode.TextDocument): Promise<vscode.CodeLens[]> {
    if (document.uri.scheme !== 'file') return [];
    const enabled = vscode.workspace
      .getConfiguration('gitex')
      .get<boolean>('codeLens.enabled', true);
    if (!enabled) return [];

    const summary = await getFileSummary(document.uri.fsPath);
    if (!summary) return [];

    const topRange = new vscode.Range(0, 0, 0, 0);
    const title = `⎇ Gitex · ${summary.commitCount} commit${
      summary.commitCount === 1 ? '' : 's'
    } · Last by ${summary.lastAuthor} (${summary.lastDate})`;

    return [
      new vscode.CodeLens(topRange, {
        title,
        tooltip: `${summary.lastSubject} — Click to open Gitex 2D Swimlane Map`,
        command: 'gitex.openGraph',
      }),
    ];
  }
}
