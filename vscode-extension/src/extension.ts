import * as vscode from 'vscode';
import { SvgFileDecorationProvider } from './badge/SvgFileDecorationProvider';
import { SvgOutlineProvider } from './outline/SvgOutlineProvider';

export function activate(context: vscode.ExtensionContext): void {
  const outlineProvider = new SvgOutlineProvider();

  const selector: vscode.DocumentSelector = [
    { language: 'xml', scheme: 'file', pattern: '**/*.svg' },
    { language: 'svg', scheme: 'file' },
    { scheme: 'file', pattern: '**/*.svg' },
  ];

  context.subscriptions.push(
    vscode.window.registerFileDecorationProvider(new SvgFileDecorationProvider()),
    vscode.languages.registerDocumentSymbolProvider(selector, outlineProvider)
  );
}

export function deactivate(): void {
}
