'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const tools=new Map();
global.registerTool=t=>tools.set(t.id,t);
require('../site/three.js');
delete global.registerTool;
assert.equal(tools.size,3);
function run(id,params) {
  const tool=tools.get(id);
  return tool.run({...Object.fromEntries(tool.fields.map(f=>[f.key,f.value])),...params});
}
const inspect=source=>run('obj-inspect',{source}).json;
const cube=tools.get('obj-inspect').fields[0].value;
test('OBJ unit cube has exact count, area and volume',()=>{
  const r=inspect(cube);
  assert.equal(r.vertices,8);
  assert.equal(r.triangles,12);
  assert.equal(r.faceCount,6);
  assert.equal(r.area,6);
  assert.equal(r.signedVolume,1);
  assert.equal(r.closedEdges,true);
  assert.ok(Object.values(r.counts).every(c=>c===0));
});
test('mixed negative and slash-separated indices, comments and open boundary',()=>{
  const r=inspect('v 0 0 0\nv 0 1 0\nv 1 0 0\nf -3/1 -2//1 3/5/6 # triangle');
  assert.equal(r.triangles,1);
  assert.equal(r.counts.boundaryEdges,3);
  assert.equal(r.area,.5);
  assert.equal(r.signedVolume,null);
});
test('bad vertices preserve line indices and do not pollute preview',()=>{
  const r=inspect('v 1 2\nv 0 0 0\nv 3 0 0\nv 0 1 0\nf 2 3 4\nf 1 3 4\nf 2 3 3\nf 0 3 4');
  assert.equal(r.area,1.5);
  assert.equal(r.counts.invalidVertices,1);
  assert.equal(r.counts.invalidFaces,2);
  assert.equal(r.counts.degenerateFaces,1);
  assert.equal(r.closedEdges,false);
  assert.equal(inspect('v 0 0 0').triangles,0);
  assert.throws(()=>inspect(''));
  assert.throws(()=>inspect('v NaN 1 3'));
  assert.throws(()=>inspect('v 3 3 3\n'.repeat(15001)));
  assert.throws(()=>inspect('z'.repeat(1600001)));
});
test('surface defects show up in inspection',()=>{
  const flipped=inspect(cube.replace('f 1 4 3 2','f 2 3 4 1'));
  assert.equal(flipped.counts.windingConflicts,4);
  const duplicated=inspect(cube+'\nf 2 3 4 1');
  assert.equal(duplicated.counts.duplicateFaces,1);
  assert.equal(duplicated.counts.nonManifoldEdges,4);
  assert.equal(duplicated.signedVolume,null);
  const withUnused=inspect(cube+'\nv 0.5 0.5 0.5');
  assert.equal(withUnused.counts.unusedVertices,1);
  assert.equal(withUnused.counts.repeatedVertices,1);
});
function checkExport(id,params) {
  const model=run(id,params);
  const [obj,stl]=model.files;
  assert.ok(obj.name.endsWith('.obj') && stl.name.endsWith('.stl'));
  assert.doesNotMatch(stl.content,/NaN|Infinity|undefined/);
  const r=inspect(obj.content);
  assert.equal(r.closedEdges,true);
  assert.equal(r.triangles,model.json.triangles);
  assert.equal(r.signedVolume,model.json.signedVolume);
  assert.ok(r.signedVolume>0);
  assert.equal(stl.content.match(/facet normal/g).length,r.triangles);
  assert.equal(stl.content.match(/vertex /g).length,r.triangles*3);
  assert.match(stl.content,/\nendsolid/);
  return model;
}
test('terrain meshes are reproducible and watertight for all styles',()=>{
  for(const style of ['海岛','丘陵','梯田']) {
    const r=checkExport('terrain-mesh',{style});
    assert.equal(r.files[0].content,run('terrain-mesh',{style}).files[0].content);
    assert.deepEqual(r.json.box.size,[120,36.3,100]);
  }
  checkExport('terrain-mesh',{resolution:56,seed:0});
  checkExport('terrain-mesh',{resolution:4,seed:2147483647});
  assert.notEqual(run('terrain-mesh',{seed:0}).json.area,run('terrain-mesh',{seed:1}).json.area);
  for(const input of [{width:'nan'},{resolution:0},{resolution:57},{style:'undefined'}]) assert.throws(()=>run('terrain-mesh',input));
});
test('solid vessel check using exact polygonal cylinder volumes with and without drain',()=>{
  for(const hole of [0,4]) {
    const sides=12;
    const model=checkExport('vase-lathe',{hole,sides,profile:'0,10\n20,10',wall:2,floor:5});
    const factor=sides/2*Math.sin(2*Math.PI/sides);
    const expected=factor*(10**2*20-8**2*15-5*(hole/2)**2);
    assert.ok(Math.abs(model.json.signedVolume-expected)<1e-4);
  }
  checkExport('vase-lathe',{sides:96,profile:Array.from({length:32},(_,i)=>i+',10').join('\n'),hole:4,floor:.2});
  for(const input of [{profile:'0,3\n1,8'},{profile:'3,8\n12,8'},{wall:0},{hole:100},{profile:'0,12\n1,12\n1,12'},{floor:144}]) assert.throws(()=>run('vase-lathe',input));
});
test('preview wiring, pointer, wheel and keyboard controls',()=>{
  const nodes=[],callbacks=[];
  let fills=0;
  const noop=()=>{};
  const ctx=new Proxy({fill:()=>fills++,createLinearGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]??noop});
  global.document={createElement:tag=>{
    const el={tag,style:{},handlers:{},appendChild:noop,getContext:()=>ctx,setPointerCapture:noop,setAttribute:noop,addEventListener(type,f){this.handlers[type]=f;}};
    nodes.push(el);return el;
  }};
  global.requestAnimationFrame=callback=>callbacks.push(callback);
  try {
    for (const id of tools.keys()) {
      nodes.length=0;fills=0;
      const model=run(id);
      model.preview({appendChild:noop});
      assert.ok(fills>0 && fills<=model.json.triangles);
      const initial=fills;
      const h=nodes.find(n=>n.tag==='canvas').handlers;
      const event={button:0,pointerId:1,clientX:20,clientY:20,preventDefault:noop};
      h.pointerdown(event);h.pointermove({...event,clientY:35});h.pointerup(event);
      h.wheel({deltaY:22,preventDefault:noop});h.keydown({key:'ArrowUp',preventDefault:noop});
      for(const b of nodes.filter(n=>n.tag==='button')) b.handlers.click();
      assert.equal(callbacks.length,1);
      callbacks.shift()();
      assert.equal(fills,initial*2);
    }
  } finally {delete global.document;delete global.requestAnimationFrame;}
});
