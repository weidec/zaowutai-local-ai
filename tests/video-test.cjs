'use strict';
const assert = require('node:assert/strict');
const tools={};
global.registerTool = x=>{ tools[x.id]=x; };
require('../site/video.js');
delete global.registerTool;
assert.equal(Object.keys(tools).length,3);
function run(id,v={}) {
  const tool=tools[id];
  return tool.run({...Object.fromEntries(tool.fields.map(f=>[f.key,String(f.value)])),...v});
}
const shot=v=>run('shot-planner',v);
const make=v=>run('subtitle-maker',v);
const fix=v=>run('subtitle-fixer',v);
const contents=r=>r.files[0].content;
const parseTime=s=>s.split(/[:,]/).reduce((a,p,i)=>a+Number(p)*[3600000,60000,1000,1][i],0);
const parseSrt=r=>contents(r).trim().split('\r\n\r\n').map((p,j)=>{
  const [id,stm,...lines]=p.split('\r\n');
  assert.equal(Number(id),j+1);
  const [start,end]=stm.split(' --> ').map(parseTime);
  assert.ok(end>start && start>=0 && lines.length>0);
  return {start,end,lines};
});
const board=shot();
assert.equal(board.csv.length,7);
assert.equal(board.csv.at(-1)[2],'00:00:30,000');
assert.equal(shot({frame:'1:1 方形'}).csv[1][4],'1:1 方形');
assert.ok(shot({pace:'快切（约 3 秒一镜）'}).csv.length>=board.csv.length);
assert.throws(()=>shot({script:' '}),/输入口播稿/);
assert.throws(()=>shot({seconds:'0'}),/成片时长/);
assert.throws(()=>make({limit:'5.1'}),/整数/);
assert.throws(()=>make({seconds:'.0004'}),/总时长不足/);
assert.equal(contents(fix({srt:contents(make())})),contents(make()));
assert.equal(contents(fix({srt:contents(board)})),contents(board));
const segmenter=new Intl.Segmenter('zh',{granularity:'grapheme'});
const script='上班第一天，带着 3.14 米的绳子，去市区面试！ 🧑‍🍳\nHello, my name is 小王。\n结束。';
for (const limit of [4,5,7,9,14,20,50]) {
  for (const rows of ['单行','最多两行']) {
    const cues=parseSrt(make({script,limit,rows,seconds:'51.045',offset:'3599999'}));
    let ms=3599999;
    for (const c of cues) {
      assert.equal(c.start,ms);
      ms=c.end;
      assert.ok(c.lines.length<=(rows==='单行'?1:2));
      for (const line of c.lines) assert.ok([...segmenter.segment(line)].length <= limit);
    }
    assert.equal(ms,3599999+51045);
    assert.equal(cues.flatMap(c=>c.lines).join('').replace(/\s/g,''),script.replace(/\s/g,''));
  }
}
for (const c of parseSrt(make({script:'短\n一句很长很长很长很长很长很长很长的句子。',seconds:0}))) {
  assert.ok(c.end-c.start>=800);
}
const checked=fix({mode:'只检查原稿'});
assert.equal(checked.files,undefined);
assert.match(checked.text,/重叠/);
assert.equal(parseSrt(fix({shift:-200,gap:80}))[0].end,3120);
const broken='\uFEFF5\r\n00:00:02.880 --> 00:00:01,900\r\n最后\r\n\r\n00:00:01.0 --> 00:00:02,800\r\n第一\r\n\r\n2\r\n00:00:01.1 --> 00:00:01,900\r\n第二';
const fixed=parseSrt(fix({srt:broken,scale:125,shift:-500,gap:50}));
assert.deepEqual(fixed.flatMap(c=>c.lines),['第一','第二','最后']);
assert.equal(fixed[0].start,750);
assert.ok(fixed.slice(1).every((c,j)=>c.start>=fixed[j].end+50));
assert.throws(()=>fix({srt:'1\n00:60:00,000 --> 00:00:00,010\n错误'}),/时间码无效/);
assert.throws(()=>fix({srt:'00:00:00,000 --> 00:00:01,000'}),/缺少字幕正文/);
assert.throws(()=>fix({srt:'不是字幕'}),/时间轴/);
assert.throws(()=>fix({shift:-5000}),/早于零点/);
assert.throws(()=>fix({srt:'99:59:58,300 --> 99:59:59,999\n终点',shift:1}),/超出/);
console.log('PASS video tools: shot list, 14 width/row combinations, Unicode and timing, SRT round-trip, correction, inspection, invalid input.');
