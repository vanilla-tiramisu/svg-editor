import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { SvgFileDecorationProvider } from '../badge/SvgFileDecorationProvider';

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('svg-editor-team.svg-outline');
  assert.ok(extension, 'The SVG extension is available in the development host');
  await extension.activate();
  const examples = vscode.Uri.joinPath(extension.extensionUri, 'examples');
  const badge = new SvgFileDecorationProvider();
  const cancellation = new vscode.CancellationTokenSource();
  try {
    for (const name of ['demo.svg', 'shapes.svg']) {
      const uri = vscode.Uri.joinPath(examples, name);
      const before = await vscode.workspace.fs.readFile(uri);
      const decoration = await badge.provideFileDecoration(uri, cancellation.token);
      assert.equal(decoration?.badge, '[]', name);
      assert.equal(decoration.propagate, false, name);
      assert.deepEqual(await vscode.workspace.fs.readFile(uri), before, name);
    }
    for (const name of ['notes.txt', 'folder.svg', 'missing.svg']) {
      const uri = vscode.Uri.joinPath(examples, name);
      assert.equal(await badge.provideFileDecoration(uri, cancellation.token), undefined, name);
    }
    cancellation.cancel();
    const svg = vscode.Uri.joinPath(examples, 'demo.svg');
    assert.equal(await badge.provideFileDecoration(svg, cancellation.token), undefined);
  } finally {
    cancellation.dispose();
  }

  const demo = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(examples, 'demo.svg'));
  const [root] = await documentSymbols(demo.uri);
  assert.equal(root.name, 'svg');
  const flow = root.children.find(symbol => symbol.name === 'g#flow');
  assert.ok(flow, 'The outline contains the flow group');
  assert.ok(flow.children.some(symbol => symbol.name === 'text'));
  const start = flow.children.find(symbol => symbol.name === 'rect#start');
  assert.ok(start, 'The flow group contains the start rectangle');
  assert.equal(demo.getText(start.selectionRange), 'rect');
  assert.equal(start.selectionRange.start.line, 3);

  const temp = await mkdtemp(join(tmpdir(), 'svg-outline-test-'));
  try {
    const uri = vscode.Uri.file(join(temp, 'edit.svg'));
    await writeFile(uri.fsPath, '<svg><g id="before"/></svg>');
    const document = await vscode.workspace.openTextDocument(uri);
    assert.equal((await documentSymbols(uri))[0].children[0].name, 'g#before');

    await replaceText(document, '<svg><g id="after"><rect/></g></svg>');
    const [editedRoot] = await documentSymbols(uri);
    assert.equal(editedRoot.children[0].name, 'g#after');
    assert.equal(editedRoot.children[0].children[0].name, 'rect');

    await replaceText(document, '<svg><g>');
    assert.deepEqual(await documentSymbols(uri), []);
    assert.equal(await document.save(), true);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }

  console.log('SVG extension host checks passed (badge and outline).');
}

async function documentSymbols(uri: vscode.Uri): Promise<vscode.DocumentSymbol[]> {
  return await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider', uri
  ) ?? [];
}

async function replaceText(document: vscode.TextDocument, text: string): Promise<void> {
  const edit = new vscode.WorkspaceEdit();
  const range = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
  edit.replace(document.uri, range, text);
  assert.equal(await vscode.workspace.applyEdit(edit), true);
}
