import { SaxesParser } from 'saxes';
import { OutlineNode, OutlineRange } from './OutlineNode';

export class SvgOutlineParser {
  parse(text: string): OutlineNode[] {
    const roots: OutlineNode[] = [];
    const stack: OutlineNode[] = [];
    let malformed = false;
    let closed = false;

    const parser = new SaxesParser({ xmlns: true });
    parser.on('error', () => { malformed = true; });

    parser.on('opentagstart', (tag: { name: string }) => {
      const endLine = parser.line - 1;
      const nameEndChar = Math.max(0, parser.column - 1);
      const nameStartChar = Math.max(0, nameEndChar - tag.name.length);
      const selectionRange: OutlineRange = {
        startLine: endLine,
        startChar: nameStartChar,
        endLine,
        endChar: nameEndChar,
      };
      const openRange: OutlineRange = {
        startLine: endLine,
        startChar: Math.max(0, nameStartChar - 1),
        endLine,
        endChar: nameEndChar,
      };
      const node: OutlineNode = {
        name: tag.name,
        tagName: tag.name,
        range: openRange,
        selectionRange,
        children: [],
      };
      if (stack.length > 0) {
        stack[stack.length - 1].children.push(node);
      } else {
        roots.push(node);
      }
      stack.push(node);
    });

    parser.on('opentag', (tag: { attributes: Record<string, { value: string }> }) => {
      const node = stack[stack.length - 1];
      if (!node) return;
      const idAttr = tag.attributes.id;
      if (idAttr && typeof idAttr.value === 'string' && idAttr.value.length > 0) {
        node.id = idAttr.value;
        node.name = `${node.tagName}#${idAttr.value}`;
      }
    });

    parser.on('closetag', () => {
      const node = stack.pop();
      if (!node) return;
      node.range.endLine = parser.line - 1;
      node.range.endChar = parser.column;
    });

    try {
      parser.write(text).close();
      closed = true;
    } catch {
      malformed = true;
    }

    if (malformed || !closed || stack.length > 0) return [];
    return roots;
  }
}
