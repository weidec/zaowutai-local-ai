const { test } = require('node:test');
const assert = require('node:assert/strict');
const tools = new Map();
global.registerTool = tool => {
  assert(!tools.has(tool.id));
  tools.set(tool.id, tool);
};
require('../site/creative.js');
delete global.registerTool;
assert.equal(tools.size, 6);
function run(id, override = {}) {
  const t = tools.get(id);
  const fields = Object.fromEntries(t.fields.map(f => [f.key, f.value]));
  return t.run({ ...fields, ...override });
}
for (const [id,t] of tools) {
  test(id + ' example and field contract', () => {
    assert.equal(new Set(t.fields.map(f => f.key)).size, t.fields.length);
    assert(!t.fields.some(f => !['number','select','text','textarea'].includes(f.type)));
    const result = run(id);
    assert.ok(result.text.length > 50);
    assert.equal(new Set(result.csv.map(row => row.length)).size, 1);
    assert.doesNotMatch(JSON.stringify(result), /NaN|undefined|Infinity/);
    for (const f of t.fields.filter(f=> f.type === 'number')) {
      for (const input of ['', 'abc', '-2', String(f.max + 1)]) {
        assert.throws(() => run(id, {[f.key]:input}));
      }
    }
  });
}
test('schedule uses local calendar days across year boundaries', () => {
  const result = run('topic-calendar', {start:'2027-12-31',interval:'1',days:'仅周末',rounds:'3'});
  assert.deepEqual(result.csv.slice(1,4).map(r=>r[0]), ['2028-01-01','2028-01-02','2028-01-08']);
  assert.equal(new Set(result.csv.slice(1).filter(r => r[3] === '花盆选择').map(r => r[4])).size, 3);
  assert.throws(() => run('topic-calendar', {start:'2027-02-29'}));
  assert.throws(() => run('topic-calendar', {topics:'A|B|C\nA|B|C'}));
});
test('digest only emits real excerpts and locations', () => {
  const source = '\n\n这是 3.14 米长的阳台。\n这是 3.14 米长的阳台。\nLight in the morning. How much sun?\n“花盆放在哪？”';
  const {excerpts,absent} = run('source-digest', {source,count:'12',focus:'morning,温度'}).json;
  assert.equal(excerpts.length,4);
  assert.equal(excerpts[0].line,3);
  assert.equal(excerpts[0].text,'这是 3.14 米长的阳台。');
  for(const e of excerpts) assert.ok(source.split('\n')[e.line-1].includes(e.text));
  assert.deepEqual(absent,['温度']);
  assert.throws(() => run('source-digest', {source:'。'}));
});
test('editorial QA handles bracket pairs and mixed languages', () => {
  const result = run('draft-review', { draft:'“Hello” 世界 2027\n（你好）\n《标题》',watch:'' });
  assert.equal(result.json.issueCount,0);
  assert.equal(result.json.units,8);
  assert.equal(run('draft-review',{draft:'（漏了右边的括号。'}).json.issueCount,1);
  assert.equal(run('draft-review').json.issueCount,4);
});
test('UTM values are encoded and existing parameters survive', () => {
  const rows = run('ad-variants', {link:'https://example.com/?utm_content=old&x=1#details',source:'搜索 & 推荐',maxTitle:5}).csv.slice(1);
  for(const r of rows) {
    const url = new URL(r.at(-1));
    assert.equal(url.searchParams.get('utm_source'),'搜索 & 推荐');
    assert.deepEqual(url.searchParams.getAll('utm_content'),[r[0]]);
    assert.equal(url.hash,'#details');
    assert.equal(url.searchParams.get('x'),'1');
    assert.match(r[4],/超出/);
  }
  assert.equal(run('ad-variants',{link:'',source:'',campaign:''}).csv[1].at(-1),'');
  assert.throws(() => run('ad-variants',{link:'file:///a.html'}));
});
test('campaign totals use weighted metrics and defined zero semantics', () => {
  const {total,channels} = run('campaign-audit',{data:'渠道\t花费\t展示\t点击\t订单\t销售额\n测试\t0\t0\t0\t0\t0\n甲\t20\t200\t20\t5\t60\n乙\t60\t300\t60\t3\t120',margin:'50'}).json;
  assert.equal(total.ctr,0.16);
  assert.equal(total.cvr,0.1);
  assert.equal(total.cpa,10);
  assert.equal(total.roas,2.25);
  assert.equal(total.contribution,10);
  for(const k of ['ctr','cvr','roas','cpa']) assert.equal(channels.find(c=>c.label==='测试')[k],null);
  for(const data of ['甲,1,0,2,1,12','甲,1,5,2,3,12','甲,1,5,2,0,12','乙,-1,10,5,1,12']) assert.throws(()=>run('campaign-audit',{data}));
});
test('two-sided z test and interval symmetry', () => {
  const left = run('ab-test', { nA:100,xA:30,nB:100,xB:50 }).json;
  const right = run('ab-test', { nA:100,xA:50,nB:100,xB:30 }).json;
  assert.ok(Math.abs(left.z - 2.886751345948129) < 1e-10);
  assert.ok(Math.abs(left.p - 0.0038924171) < 2e-7);
  assert.equal(left.p,right.p);
  assert.equal(left.confidenceInterval95[0],-right.confidenceInterval95[1]);
  assert.equal(run('ab-test',{nA:50,xA:20,nB:50,xB:20}).json.p,1);
  assert.equal(run('ab-test',{xA:0}).json.relativeChange,null);
  assert.equal(run('ab-test',{xA:0,xB:0}).json.p,null);
  assert.throws(() => run('ab-test',{nB:2,xB:3}));
});
