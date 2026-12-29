'use strict';
const assert = require('node:assert/strict');
const tools={};
global.registerTool = x=>{ tools[x.id]=x; };
require('../site/marketing.js');
delete global.registerTool;
assert.equal(Object.keys(tools).length,3);
function run(id,v={}) {
  const tool=tools[id];
  return tool.run({...Object.fromEntries(tool.fields.map(f=>[f.key,String(f.value)])),...v});
}
const plan=v=>run('campaign-scheduler',v);
const utm=v=>run('utm-builder',v);
const rfm=v=>run('rfm-segments',v);
const demo=plan();
assert.equal(demo.csv.length,13);
assert.equal(demo.files[0].name,'campaign.ics');
const eventList=demo.files[0].content;
assert.match(eventList,/BEGIN:VCALENDAR\r\n/);
assert.match(eventList,/END:VCALENDAR\r\n$/);
assert.equal((eventList.match(/BEGIN:VEVENT/g)||[]).length,12);
assert.equal((eventList.match(/END:VEVENT/g)||[]).length,12);
assert.equal(new Set(eventList.match(/UID:[^\r]+/g)).size,12);
assert.deepEqual(eventList.match(/UID:[^\r]+/g),plan().files[0].content.match(/UID:[^\r]+/g));
assert.ok(eventList.split('\r\n').every(row=>Buffer.byteLength(row)<=75));
const endOfMonth=plan({campaign:'菜,苗;🥕🌅\\青',launch:'2028-03-01',channels:'A | 23:50 | 任务详情\nB | 23:53 | 说明',
  stages:'发布 | -1 | 检查\\线索,内容;来源',duration:20});
assert.equal(endOfMonth.csv[1][0],'2028-02-29 23:50');
assert.equal(endOfMonth.csv[1][1],'2028-03-01 00:10');
assert.ok(endOfMonth.csv.slice(1).every(row=>row[7]==='有'));
assert.ok(endOfMonth.files[0].content.includes('菜\\,苗\\;🥕🌅\\\\青'));
assert.ok(endOfMonth.files[0].content.includes('检查\\\\线索\\,内容\\;来源'));
assert.throws(()=>plan({launch:'2027-02-29'}),/有效日期/);
assert.throws(()=>plan({stages:'上新|0|试试\n上新|0|试试'}),/重复安排/);
assert.throws(()=>plan({channels:'测试|25:99|发布'}),/24 小时/);
const track=utm({url:'https://example.com/a?UTM_CAMPaiGn=old&utm_content=old&sku=清单&x=3&x=4#a',
  sources:'笔记 | community | a+b & c | 看看\n笔记 | community | a+b & c | 看看\nB | video'});
assert.equal(track.csv.length,3);
const link=new URL(track.csv[1][5]),params=link.searchParams;
assert.equal(params.get('sku'),'清单');
assert.equal(params.get('utm_source'),'笔记');
assert.equal(params.get('utm_term'),'看看');
assert.equal(params.get('utm_content'),'a+b & c');
assert.deepEqual(params.getAll('x'),['3','4']);
assert.equal(link.hash,'#a');
assert.ok(!params.has('UTM_CAMPaiGn'));
assert.ok(!new URL(track.csv[2][5]).searchParams.has('utm_content'));
assert.throws(()=>utm({url:'file:///tmp/test'}),/http/);
assert.throws(()=>utm({url:'https://name:pass@example.org'}),/账号/);
assert.throws(()=>utm({sources:'社群'}),/必填/);
assert.equal(rfm().csv.length,8);
const mini={asOf:'2028-03-01',recent:1,window:5,frequency:2,monetary:'1.00',
  orders:'Y1 | A | 2028-02-29 | 0.90\nY2 | A | 2028-02-26 | 0.1\nY3 | B | 2028-02-28 | 0.01\nY4 | B | 2028-02-25 | 10\nY5 | C | 2028-03-02 | 10'};
const small=rfm(mini);
assert.equal(small.csv.length,3);
assert.deepEqual(small.csv[1].slice(0,6),['A','2028-02-29',1,2,1,'活跃高价值复购']);
assert.equal(small.csv[2][5],'久未购买小额低频');
assert.match(small.text,/已排除区间外 2 单/);
assert.match(small.text,/¥1.01/);
assert.throws(()=>rfm({...mini,orders:mini.orders+'\nY4|S|2028-03-01|1'}),/重复/);
assert.throws(()=>rfm({...mini,orders:'Y1|Q|2028-02-29|-5.1'}),/大于零/);
assert.throws(()=>rfm({...mini,orders:'Y1|Q|2028-02-29|0'}),/退款/);
assert.throws(()=>rfm({...mini,orders:'Y1|Q|2028-02-29|0.001'}),/小数/);
assert.throws(()=>rfm({...mini,orders:'Y1|Q|2028-02-20|9'}),/没有订单/);
const combos=[];
for(let i=0;i<8;i++){
  const d=i&4?'2028-02-29':'2028-02-28', amt=i&1?'10':'0.01';
  combos.push('a'+i+'|c'+i+'|'+d+'|'+amt);
  if(i&2) combos.push('b'+i+'|c'+i+'|'+d+'|'+amt);
}
assert.equal(new Set(rfm({...mini,orders:combos.join('\n')}).csv.slice(1).map(r=>r[5])).size,8);
console.log('PASS marketing tools: RFC calendar folding, conflict checks, URL query preservation, duplicate detection, date boundaries, all eight RFM groups and validation.');
