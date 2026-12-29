'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {spawnSync} = require('node:child_process');
const tools = new Map();
global.registerTool = tool => {
  assert.equal(tool.category,'agent');
  assert.equal(tools.has(tool.id),false);
  tools.set(tool.id, tool);
};
require('../site/agents.js');
const run = (id, changes = {}) => {
  const {fields,run} = tools.get(id);
  return run({...Object.fromEntries(fields.map(f => [f.key,f.value])),...changes});
};
test('five tools return text and downloadable outputs',() => {
  assert.equal(tools.size,5);
  for (const id of tools.keys()) {
    const result = run(id);
    assert.ok(result.text.length > 20);
    assert.ok(result.files.length);
    assert.ok(result.files.every(f=>f.name && f.content));
    JSON.stringify(result.json);
    if (result.csv) assert.ok(result.csv.every(r=>r.length === result.csv[0].length));
  }
});
test('Harness default checks, length and JSON fields',() => {
  const evaluate = (rules,samples) => run('harness-check',{rules,samples}).json.results.map(s=>s.passed);
  assert.deepEqual(run('harness-check').json.results.map(r=>r.passed),[true,false]);
  assert.deepEqual(evaluate('长度 | 1-1\n结尾 | 🌳', '🌳\n---\n 🌳🌳'),[true,false]);
  assert.deepEqual(evaluate('JSON\n字段 | data.0.title', '{"data":[{"title":false}]}\n---\n{"data":[{"title":null}]}\n---\n{}'),[true,false,false]);
  assert.deepEqual(evaluate('字段 | constructor', '{}'),[false]);
  assert.deepEqual(evaluate('字段 | values.length', '{"values":[]}'),[false]);
  assert.throws(()=>evaluate('长度 | 5-1','a'),/长度/);
  assert.throws(()=>evaluate('xxx','a'),/格式/);
  assert.throws(()=>evaluate('JSON','---'),/样本/);
});
test('repeated report and handoff text stays bounded for large batches',() => {
  const rules = '包含 | ' + '长'.repeat(11000);
  const samples = Array(200).fill('样本').join('\n---\n');
  assert.throws(()=>run('harness-check',{rules,samples}),/报告过大/);
  assert.equal(run('harness-check',{rules,samples:'样本'}).json.results.length,1);
  const tasks = ['A|x|1|-|' + '字'.repeat(11000), ...Array.from({length:199},(_,i)=>'B'+i+'|y|1|A|b')].join('\n');
  assert.throws(()=>run('agent-planner',{tasks}),/交接文件过大/);
});
test('Harness exported script passes, fails and detects empty files',() => {
  const script = run('harness-check',{rules:'包含 | 中文'}).files[0].content;
  for (const [input,status] of [['中文',0],['x',1],['',2]]) {
    const proc = spawnSync(process.execPath,['-e',script],{encoding:'utf8',input});
    assert.equal(proc.status,status,proc.stderr);
    if (input) assert.equal(JSON.parse(proc.stdout)[0].passed,!status);
  }
});
test('skill validates references, name, YAML quoting',() => {
  const skill = values => run('skill-builder',values);
  const description = '中文 "示例" # foo: bar';
  const file = skill({description}).files[0].content;
  assert.ok(file.includes('description: ' + JSON.stringify(description)));
  assert.throws(()=>skill({slug:'../error'}),/技能名称/);
  assert.throws(()=>skill({steps:'{{文档}}'}),/文档/);
  assert.throws(()=>skill({steps:'{{产品}}'}),/反馈/);
  assert.throws(()=>skill({params:'同名 | 1\n同名 | 2'}),/重复/);
});
test('as-of date, TTL, normalized duplicates, same-day update order and JSONL round trip',() => {
  const query = (values={}) => run('memory-search',{query:'*',asOf:'2024-03-01',ttl:'1',...values});
  const r = query({records:'2024-02-29|Ａ|first\n2024-03-01|a|last\n2024-03-01|A|real\n2024-02-29|b|a|b\n2024-02-28|x|old\n2024-03-02|A|next'});
  assert.deepEqual(r.json.stats,{total:6,superseded:2,future:1,expired:1,active:2});
  assert.deepEqual(r.json.matches.map(x=>x.content),['real','a|b']);
  assert.deepEqual(query({records:r.files[0].content}).json.matches,r.json.matches);
  assert.throws(()=>query({records:'2023-02-29|A|x'}),/日期/);
  assert.equal(query({asOf:'2020-03-01'}).files.length,0);
  const memory = run('memory-search');
  const ctx = run('context-packer',{sources:memory.files[1].content,window:999});
  assert.equal(ctx.csv.length,memory.json.matches.length + 1);
});
test('context planner respects budget and chooses maximum score among feasible subsets',() => {
  assert.throws(()=>run('context-packer',{window:100,reserve:20}),/超出额度/);
  const sources = '必选 | 主 | 必须保留\n8 | 一 | AAA\n9 | 二 | BBB\n17 | 三 | 1234567890ABCDEFGHIJKLMN\n7 | 四 | 45678';
  const packed = run('context-packer',{sources,window:1000,reserve:10});
  const base = packed.json.estimate.input - packed.csv.slice(2).reduce((sum,r)=>sum+r[2],0);
  for (let budget = 0; budget < 100; budget++) {
    const result = run('context-packer',{sources,window:base+budget+10,reserve:10});
    assert.ok(result.json.estimate.free >= 0);
    assert.ok(result.json.messages[1].content.includes('必须保留'));
    const rows = result.csv.slice(2);
    const found = rows.reduce((sum,r)=>sum+(r[3]==='选入'?r[1]:0),0);
    let best = 0;
    for (let mask = 0; mask < (1 << rows.length); mask++) {
      let cost = 0, score = 0;
      rows.forEach((r,i)=>{if (mask & (1<<i)) {cost+=r[2];score+=r[1];}});
      if(cost <= budget) best = Math.max(best,score);
    }
    assert.equal(found,best);
  }
});
test('multi-agent dependency failures, serial and parallel slot limits',() => {
  const plan = (values={})=>run('agent-planner',values).json;
  assert.equal(plan().minutes,45);
  assert.equal(plan({parallel:1}).minutes,63);
  assert.equal(plan({tasks:'A|x|20|-|a\nB|x|30|-|b\nC|y|40|-|c'}).minutes,50);
  assert.throws(()=>plan({tasks:'A|x|10|B|a\nB|y|12|A|b'}),/循环/);
  assert.throws(()=>plan({tasks:'A|x|10|C|a'}),/不存在/);
  assert.throws(()=>plan({tasks:'A|x|10|-|a\nA|y|12|-|b'}),/重复/);
  assert.throws(()=>plan({parallel:0}),/整数/);
  const {tasks} = plan();
  for (const t of tasks) {
    const active = tasks.filter(x => x.start <= t.start && t.start < x.end);
    assert.ok(active.length <= 2);
    assert.equal(new Set(active.map(x=>x.role)).size,active.length);
    assert.ok(t.needs.every(n => tasks.find(x=>x.name===n).end <= t.start));
  }
});
