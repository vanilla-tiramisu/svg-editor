import * as vscode from 'vscode';
import { SvgOutlineParser } from './SvgOutlineParser';
import { OutlineNode, OutlineRange } from './OutlineNode';

export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  private readonly parser = new SvgOutlineParser();

  provideDocumentSymbols(
    document: vscode.TextDocument,
    _token: vscode.CancellationToken
  ): vscode.DocumentSymbol[] {
    const nodes = this.parser.parse(document.getText());
    return nodes.map(node => this.toSymbol(node));
  }

  private toRange(range: OutlineRange): vscode.Range {
    return new vscode.Range(
      new vscode.Position(range.startLine, range.startChar),
      new vscode.Position(range.endLine, range.endChar)
    );
  }

  private toSymbol(node: OutlineNode): vscode.DocumentSymbol {
    const kind = node.children.length > 0
      ? vscode.SymbolKind.Namespace
      : vscode.SymbolKind.Object;
    const symbol = new vscode.DocumentSymbol(
      node.name,
      '',
      kind,
      this.toRange(node.range),
      this.toRange(node.selectionRange)
    );
    symbol.children = node.children.map(child => this.toSymbol(child));
    return symbol;
  }
}
