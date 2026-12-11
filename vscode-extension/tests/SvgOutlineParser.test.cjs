const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SvgOutlineParser } = require('../src/outline/SvgOutlineParser.ts');

const parser = new SvgOutlineParser();

function flatten(nodes, out = []) {
  for (const node of nodes) {
    out.push(node);
    flatten(node.children, out);
  }
  return out;
}

test('场景 1：嵌套分组 —— <g> 包含子元素，层级与源码一致', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">
  <g id="flow">
    <rect id="start" x="0" y="0" width="10" height="10"/>
    <text>hi</text>
  </g>
</svg>`;
  const roots = parser.parse(svg);
  assert.equal(roots.length, 1, '根节点只有一个 svg');
  assert.equal(roots[0].name, 'svg');
  assert.equal(roots[0].children.length, 1, 'svg 下只有一个 g');
  const g = roots[0].children[0];
  assert.equal(g.name, 'g#flow');
  assert.equal(g.children.length, 2, 'g 下有两个子元素');
  assert.equal(g.children[0].name, 'rect#start');
  assert.equal(g.children[1].name, 'text');
  assert.deepEqual(g.selectionRange, { startLine: 1, startChar: 3, endLine: 1, endChar: 4 });
  assert.deepEqual(g.children[0].selectionRange, { startLine: 2, startChar: 5, endLine: 2, endChar: 9 });
});

test('场景 2：无 id 元素 —— 仅显示标签名，有 id 显示 标签名#id', () => {
  const svg = `<svg><g id="a"><rect/><line/></g><circle id="c1"/></svg>`;
  const all = flatten(parser.parse(svg));
  const names = all.map(n => n.name);
  assert.deepEqual(names, ['svg', 'g#a', 'rect', 'line', 'circle#c1']);
  const rect = all.find(n => n.tagName === 'rect');
  assert.equal(rect.id, undefined);
  const circle = all.find(n => n.tagName === 'circle');
  assert.equal(circle.id, 'c1');
});

test('场景 3：编辑内容后解析结果更新 —— 重新 parse 反映新增元素', () => {
  const before = `<svg><rect id="r1"/></svg>`;
  const after = `<svg><rect id="r1"/><circle id="c1"/></svg>`;
  const n1 = flatten(parser.parse(before));
  const n2 = flatten(parser.parse(after));
  assert.equal(n1.length, 2, '编辑前：svg + rect');
  assert.equal(n2.length, 3, '编辑后：svg + rect + circle');
  assert.ok(n2.some(n => n.name === 'circle#c1'), '新增的 circle 出现在大纲');
});

test('场景 4：不完整 XML —— 大纲清空且不抛异常', () => {
  const brokenInputs = [
    { label: 'g 未闭合', xml: '<svg><g id="a"><rect/></svg>' },
    { label: '开始标签截断', xml: '<svg><rect id="r"' },
    { label: '全部未闭合', xml: '<svg><g>' },
    { label: '空文本', xml: '' },
    { label: '非 XML 文本', xml: 'not xml at all' },
  ];
  for (const { label, xml } of brokenInputs) {
    let result;
    assert.doesNotThrow(() => { result = parser.parse(xml); }, `${label}：不应抛异常`);
    assert.deepEqual(result, [], `${label}：应返回空大纲`);
  }
});
