import * as vscode from 'vscode';

export class SvgFileDecorationProvider implements vscode.FileDecorationProvider {
  async provideFileDecoration(
    uri: vscode.Uri,
    token: vscode.CancellationToken
  ): Promise<vscode.FileDecoration | undefined> {
    if (token.isCancellationRequested || !uri.path.toLowerCase().endsWith('.svg')) {
      return undefined;
    }

    let stat: vscode.FileStat;
    try {
      stat = await vscode.workspace.fs.stat(uri);
    } catch {
      // A resource may disappear or become inaccessible before Explorer renders it.
      return undefined;
    }

    if (token.isCancellationRequested || (stat.type & vscode.FileType.File) === 0) {
      return undefined;
    }

    const decoration = new vscode.FileDecoration('[]', 'SVG file');
    decoration.propagate = false;
    return decoration;
  }
}
