import * as vscode from 'vscode';
import { SvgOutlineProvider } from './outline/SvgOutlineProvider';

export function activate(context: vscode.ExtensionContext): void {
  const outlineProvider = new SvgOutlineProvider();

  const selector: vscode.DocumentSelector = [
    { language: 'xml', scheme: 'file', pattern: '**/*.svg' },
    { language: 'svg', scheme: 'file' },
    { scheme: 'file', pattern: '**/*.svg' },
  ];

  const disposable = vscode.languages.registerDocumentSymbolProvider(
    selector,
    outlineProvider
  );
  context.subscriptions.push(disposable);
}

export function deactivate(): void {
}
