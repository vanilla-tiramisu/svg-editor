export interface OutlineRange {
  startLine: number;
  startChar: number;
  endLine: number;
  endChar: number;
}

export interface OutlineNode {
  name: string;
  tagName: string;
  id?: string;
  range: OutlineRange;
  selectionRange: OutlineRange;
  children: OutlineNode[];
}
