'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const games = new Map();
global.registerTool = tool => {
  assert.equal(tool.category,'game');
  games.set(tool.id,tool);
};
require('../site/game.js');
const run=(id,overrides={})=>{
  const {fields,run}=games.get(id);
  return run({...Object.fromEntries(fields.map(f=>[f.key,f.value])),...overrides});
};
class Element {
  constructor(tag) { this.tag=tag;this.children=[];this.style={};this.events={};this.attrs={}; }
  replaceChildren() {this.children=[];}
  appendChild(el) {this.children.push(el);}
  setAttribute(k,v) {this.attrs[k]=v;}
  focus(){}
  getContext(){return new Proxy({createLinearGradient(){return {addColorStop(){}};}},{get(t,key){return t[key]||(()=>{});}});}
  addEventListener(type,handler) { this.events[type]=handler; }
  all() {return [this,...this.children.flatMap(el=>el.all())];}
}
global.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
test('all tools export files and render previews without HTML interpolation',()=>{
  assert.equal(games.size,3);
  assert.ok(!fs.readFileSync(require.resolve('../site/game.js'),'utf8').toLowerCase().includes('<'+'/script'));
  for (const id of games.keys()) {
    const r=run(id);
    assert.ok(r.files[0].name && r.files[0].content);
    assert.equal(typeof r.preview,'function');
    const el=new Element('div');
    r.preview(el);
    assert.ok(el.all().length>12);
    assert.deepEqual(r.json,run(id).json);
  }
});
function verifyMaze(m) {
  const {edges,width:w,height:h,lights,goal,start}=m;
  assert.equal(edges.length,w*h);
  const offsets=[-w,1,w,-1];
  const seen=new Set([start]), queue=[start],parent=[];
  for (const i of queue) {
    for (let d=0;d<4;d++) {
      if (!(edges[i] & (1<<d))) continue;
      const j=i+offsets[d];
      assert.ok(j>=0 && j<edges.length);
      if (d%2) assert.equal(Math.floor(i/w),Math.floor(j/w));
      assert.ok(edges[j] & (1<<((d+2)%4)));
      if (!seen.has(j)) {seen.add(j);parent[j]=i; queue.push(j);}
    }
  }
  assert.equal(seen.size,w*h);
  assert.equal(new Set([start,goal,...lights]).size,lights.length+2);
  // Independent optimum in a tree: traverse each required edge twice, except the final path to the exit.
  const required=new Set();
  for (const i of [goal,...lights]) {
    for(let j=i;j!==start;j=parent[j]) required.add(j);
  }
  let distance=0;
  for(let i=goal;i!==start;i=parent[i]) distance++;
  assert.equal(m.optimum,2*required.size-distance);
}
test('maze is connected with valid edges and independently verified optimum over repeated seeds and dimensions',()=>{
  for(let i=0;i<50;i++) {
    const level=run('maze-game',{seed:'seed'+i,width:5+i%24,height:5+i%18,lights:i%7}).json;
    verifyMaze(level);
  }
  verifyMaze(run('maze-game',{width:28,height:22,lights:6}).json);
  assert.throws(()=>run('maze-game',{lights:7}),/星光/);
  assert.throws(()=>run('maze-game',{width:'1e5'}),/列数/);
});
test('exported single-file game survives adversarial characters, keyboard playthrough and reset',()=>{
  const seed='<'+ '/script><em>&';
  const r=run('maze-game',{seed});
  const html=r.files[0].content;
  assert.ok(!html.includes(seed));
  const source=html.split('<script>')[1].split('<'+'/script>')[0];
  const host=new Element('main');
  const sandbox={document:{...document,getElementById:()=>host}};
  vm.runInNewContext(source,sandbox);
  const m=r.json;
  const path=sandbox.solveMaze(m,m.start,m.lights);
  const shell=host.children[0];
  const status=host.all().find(el=>el.className==='fg-status');
  const buttons=host.all().filter(el=>el.tag==='button');
  buttons[0].events.click();
  assert.match(status.textContent,/虚线/);
  let at=m.start;
  for(const cell of path) {
    const d=[-m.width,1,m.width,-1].indexOf(cell-at);
    const key=['ArrowUp','d','s','ArrowLeft'][d];
    shell.events.keydown({key,preventDefault(){},stopPropagation(){}});
    at=cell;
  }
  assert.match(status.textContent,/达成最短路线/);
  assert.ok(buttons[1].disabled);
  buttons[buttons.length-1].events.click();
  assert.ok(!buttons[1].disabled);
  assert.match(status.textContent,/收集/);
});
test('loot finite-horizon expectations match a separate streak state probability calculation',()=>{
  const p=.2;
  for(const pity of [0,1,2,5,30]) for (const draws of [1,2,5,18,73,237]) {
    const data=run('loot-lab',{items:'目标|1\n其他|4',pity,draws}).json;
    const states=Array(pity||draws+1).fill(0);states[0]=1;
    let sum=0;
    for(let n=0;n<draws;n++) {
      const hit=pity ? p+(1-p)*states[pity-1] : p;
      sum+=hit;
      for(let i=states.length-1;i>0;i--) states[i]=states[i-1]*(1-p);
      states[0]=hit;
    }
    assert.ok(Math.abs(sum-data.results[0].expectedCount)<1e-9);
    assert.equal(data.results.reduce((a,r)=>a+r.observedCount,0),draws);
    assert.ok(!pity||data.longest<pity);
    assert.ok(Math.abs(data.results.reduce((a,r)=>a+r.expectedCount,0)-draws)<1e-9);
    if(pity===1) assert.equal(data.forced,draws);
    if(pity && draws>=pity) assert.equal(data.firstHitChance,1);
  }
  assert.throws(()=>run('loot-lab',{items:'a|1\na|3'}),/重复/);
  assert.throws(()=>run('loot-lab',{items:'a|0\nb|4'}),/权重/);
});
test('level thresholds increase, match endpoint settings and work as an imported JS module',async()=>{
  for(const cap of [3,30,500]) for (const shape of games.get('level-curve').fields.find(f=>f.key==='shape').options) {
    const r=run('level-curve',{cap,shape});
    const {levels,totalXP}=r.json;
    const {levelAt}=await import('data:text/javascript;base64,'+Buffer.from(r.files[0].content).toString('base64'));
    assert.equal(levels[0].nextXP,360);
    assert.equal(levels[cap-2].nextXP,5040);
    assert.equal(levelAt(totalXP+99),cap);
    for (const row of levels) {
      assert.equal(levelAt(row.totalXP),row.level);
      if(row.level>1) assert.equal(levelAt(row.totalXP-1),row.level-1);
    }
    assert.throws(()=>levelAt(-1),RangeError);
  }
  assert.throws(()=>run('level-curve',{last:2}),/分钟数/);
});
