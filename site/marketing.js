// Marketing utilities. Calendar days use UTC arithmetic to avoid shifts across DST.
(() => {
  'use strict';
  const field=(key,label,value,type='text',extra={})=>({key,label,type,value:String(value),...extra});
  const area=(key,label,value)=>field(key,label,value,'textarea');
  const num=(key,label,value,min,max)=>field(key,label,value,'number',{min,max});
  const clean=x=>String(x??'').trim();
  const fail=msg=>{throw new Error(msg);};
  function required(raw,label,limit=120) {
    const s=clean(raw);
    if (!s || s.length>limit || /[\x00-\x1f\x7f]/.test(s)) fail(label+'请填写 1 至 '+limit+' 个字符，不能含换行或控制字符。');
    return s;
  }
  function integer(raw,label,min,max) {
    const n=Number(raw);
    if (!/^[+-]?\d+$/.test(clean(raw)) || n<min || n>max) fail(label+'请填写 '+min+' 至 '+max+' 的整数。');
    return n;
  }
  function table(raw,label,lo,hi,max) {
    const text=clean(raw);
    if (!text || text.length>max*600) fail('请填写'+label+'，最多 '+max+' 行。');
    const lines=text.split(/\r\n?|\n/).filter(s=>s.trim());
    if (lines.length>max) fail(label+'最多 '+max+' 行。');
    return lines.map((s,i)=>{
      const cells=s.split(/[|｜\t]/).map(clean);
      if (cells.length<lo || cells.length>hi || cells.slice(0,lo).some(x=>!x)) {
        fail(label+'第 '+(i+1)+' 行请用 | 分隔各列，前 '+lo+' 列必填。');
      }
      if (cells.some(x=>x.length>240 || /[\x00-\x1f\x7f]/.test(x))) fail(label+'第 '+(i+1)+' 行有控制字符或单列超过 240 个字符。');
      return cells;
    });
  }
  const DAY=86400000;
  const dateAt=d=>new Date(d).toISOString().slice(0,10);
  const now=new Date();
  const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  function day(raw,label) {
    const s=clean(raw), stamp=Date.parse(s+'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(stamp) || dateAt(stamp)!==s || +s.slice(0,4)<1000 || +s.slice(0,4)>9998) {
      fail(label+'请填写有效日期，格式为 YYYY-MM-DD。');
    }
    return stamp;
  }
  function stamp(ms) {
    return new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'');
  }
  const wall=ms=>new Date(ms).toISOString().slice(0,16).replace('T',' ');
  const escapeIcs=x=>x.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[;,]/g,'\\$&');
  // RFC 5545 folds content lines by UTF-8 octets, including continuation spaces.
  function fold(line) {
    let bytes=0, value='';
    for (const c of line) {
      const n=c.codePointAt(0), width=n<=127?1:n<=2047?2:n<=65535?3:4;
      if (bytes+width>75) {value+='\r\n '; bytes=1;}
      bytes+=width;
      value+=c;
    }
    return value;
  }
  function uid(key) {
    let a=2166136261,b=1393900933;
    for(let i=0;i<key.length;i++) {
      a=Math.imul(a^key.charCodeAt(i),16777619);
      b=Math.imul(b^key.charCodeAt(i),1597334677);
    }
    return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')+'@campaign.local';
  }
  registerTool({
    id:'campaign-scheduler',category:'marketing',title:'多渠道活动排期',
    desc:'围绕上线日排好各渠道任务，检查时间冲突，导出 ICS 日历。',
    fields:[
      field('campaign','活动名称','阳台种植套装上新'),
      field('launch','上线日期（YYYY-MM-DD）',dateAt(today+4*DAY)),
      area('channels','每行填写渠道 | 发布时间 | 渠道要求','小红书 | 12:20 | 封面用阳台实拍，正文附尺寸\n抖音 | 18:30 | 竖屏演示，标明每一步\n社群 | 20:00 | 一张清单配一句提问'),
      area('stages','每行填写阶段 | 距上线日天数 | 任务','预热 | -3 | 征集阳台宽度与选盆问题\n发布 | 0 | 展示套装内容，发布上新链接\n答疑 | 2 | 演示排水孔和接水盘的用法\n复盘 | 5 | 汇总点击、订单和常见问题'),
      num('duration','每次任务占用分钟数',20,1,360)
    ],
    run(v) {
      const name=required(v.campaign,'活动名称',80);
      const base=day(v.launch,'上线日期');
      const duration=integer(v.duration,'任务时长',1,360);
      const channels=table(v.channels,'渠道',3,3,20).map(([channel,t,brief],i)=>{
        const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(t);
        if (!m) fail('第 '+(i+1)+' 个渠道请用 24 小时制填写时间，例如 18:30。');
        return {channel,brief,minute:+m[1]*60+(+m[2])};
      });
      const stages=table(v.stages,'阶段',3,3,30).map(([phase,d,task],i)=>
        ({phase,offset:integer(d,'第 '+(i+1)+' 个阶段的天数',-365,365),task}));
      const events=[],ids=new Set();
      for (const {channel,brief,minute} of channels) {
        for (const {phase,offset,task} of stages) {
          const start=base+offset*DAY+minute*60000, end=start+duration*60000;
          if (new Date(start).getUTCFullYear()<1000 || new Date(end).getUTCFullYear()>9999) fail('活动排期超出四位数年份，请调整上线日期。');
          const code=uid(JSON.stringify([name,channel,phase,start]));
          if (ids.has(code)) fail(channel+' 的「'+phase+'」有重复安排，请检查渠道和阶段。');
          ids.add(code);
          events.push({channel,phase,start,end,task,brief,code,overlap:false});
        }
      }
      events.sort((a,b)=>a.start-b.start);
      const csv=[['开始时间（本地）','结束时间（本地）','活动','阶段','渠道','任务','渠道要求','时间冲突']];
      const calendar=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Local Tools//Campaign Planner//ZH','CALSCALE:GREGORIAN'];
      const created=stamp(Date.now())+'Z';
      for (let i=0;i<events.length;i++) {
        const c=events[i],p=events[i-1];
        if (p && c.start<p.end) p.overlap=c.overlap=true;
        calendar.push('BEGIN:VEVENT','UID:'+c.code,'DTSTAMP:'+created,'DTSTART:'+stamp(c.start),'DTEND:'+stamp(c.end),
          'SUMMARY:'+escapeIcs(c.phase+' · '+c.channel+' · '+name),
          'DESCRIPTION:'+escapeIcs(c.task+'\n渠道要求  '+c.brief),'END:VEVENT');
      }
      calendar.push('END:VCALENDAR');
      const count=events.filter(e=>e.overlap).length;
      const text=[name+'  ·  '+channels.length+' 个渠道  ·  '+events.length+' 项任务',
        '上线日 '+dateAt(base)+'。日历按导入设备的本地时间显示，未设置提醒。',
        count?'有 '+count+' 项任务同时进行。如由同一人执行，建议错开时间。':'所有任务的时间均已错开。'];
      let prev='';
      for (const e of events) {
        const d=dateAt(e.start);
        if (prev!==d) {
          text.push('',d+' 周'+'日一二三四五六'[new Date(e.start).getUTCDay()]);
          prev=d;
        }
        text.push(wall(e.start).slice(-5)+'  '+e.channel+' · '+e.phase+(e.overlap?'  [时间重叠]':'')+'\n'+e.task+'。'+e.brief);
        csv.push([wall(e.start),wall(e.end),name,e.phase,e.channel,e.task,e.brief,e.overlap?'有':'无']);
      }
      return {text:text.join('\n'),csv,files:[{name:'campaign.ics',content:calendar.map(fold).join('\r\n')+'\r\n'}]};
    }
  });
  registerTool({
    id:'utm-builder',category:'marketing',title:'UTM 批量链接',
    desc:'为渠道和素材生成归因链接，保留页面原有参数与锚点，自动去重。',
    fields:[
      field('url','落地页网址（请替换示例域名）','https://example.com/balcony-kit?sku=green#details'),
      field('campaign','活动标识（utm_campaign）','balcony_kit_launch'),
      area('sources','每行填写来源 | 媒介 | 素材（选填） | 关键词（选填）',
        'xiaohongshu | social | planting_guide\ndouyin | video | unboxing_15s\nwechat | community | 阳台种植套装清单\nsearch | cpc | copy_a | 阳台种菜')
    ],
    run(v) {
      const url=required(v.url,'落地页网址',4096);
      let base;
      try {base=new URL(url);} catch {fail('请填写完整网址，例如 https://example.com/product。');}
      if (!/^https?:\/\//i.test(url) || !['https:','http:'].includes(base.protocol) || base.username || base.password) {
        fail('请使用不含账号或密码的 http 或 https 网址。');
      }
      const campaign=required(v.campaign,'活动标识');
      const sources=table(v.sources,'渠道',2,4,500);
      const old=new Set([...base.searchParams.keys()].filter(k=>/^utm_(source|medium|campaign|content|term)$/i.test(k)));
      for (const k of old) base.searchParams.delete(k);
      const csv=[['utm_source','utm_medium','utm_campaign','utm_content','utm_term','完整链接']];
      const set=new Set(), links=[];
      let long=0;
      for (const [source,medium,content='',term=''] of sources) {
        const link=new URL(base.href);
        for (const [key,x] of Object.entries({source,medium,campaign,content,term})) {
          if (x) link.searchParams.set('utm_'+key,x);
        }
        if (set.has(link.href)) continue;
        set.add(link.href);
        if (link.href.length>2048) long++;
        links.push([source,medium,content,term].filter(Boolean).join(' · ')+'\n'+link.href);
        csv.push([source,medium,campaign,content,term,link.href]);
      }
      const text=[campaign+'  ·  '+set.size+' 条链接  ·  移除 '+(sources.length-set.size)+' 条重复记录'];
      if (old.size) text.push('已替换或清除原网址的 '+[...old].join('、')+'，避免旧参数干扰本次归因。');
      if (long) text.push('有 '+long+' 条链接超过 2048 个字符，投放前请检查渠道长度限制。');
      if (/(^|\.)example\.(com|org|net)$/i.test(base.hostname)) text.push('当前使用示例网址，请换成真实落地页后再投放。');
      text.push('请先测试跳转并检查分析平台能否收到 UTM 参数。','',links.join('\n\n'));
      return {text:text.join('\n'),csv};
    }
  });
  function cents(raw,label) {
    const s=clean(raw);
    if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(s)) fail(label+'请填写大于零的金额，最多 9 位整数和 2 位小数。');
    const [whole,fraction='']=s.split('.');
    const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
    if (n<1) fail(label+'须大于零，请排除取消及全额退款订单。');
    return n;
  }
  const cash=n=>(n/100).toFixed(2);
  const demoOrders=[['A01',81,89],['A01',42,65],['A01',5,69],['A02',12,89],['A03',120,145],
    ['A03',74,119],['A04',118,68],['A05',3,229],['A06',20,35],['A06',7,18],['A07',4,99]];
  const groups={
    '111':['活跃高价值复购','邀请分享种植记录，收集下一季新品需求。'],
    '110':['活跃小额复购','提供常用耗材组合，跟踪组合装的复购率。'],
    '101':['近期高消费低频','发送安装与使用指南，在首次使用后回访。'],
    '100':['近期小额低频','提供入门教程，观察首次补货或第二单。'],
    '011':['待唤回高价值复购','先了解停购原因，再按上次购买品类建议补货。'],
    '010':['待唤回小额复购','按原有补货周期提醒一次，观察回流率。'],
    '001':['久未购买高消费低频','了解产品使用情况，提供售后和配件信息。'],
    '000':['久未购买小额低频','降低触达频率，仅向有订阅意愿的人提供季节内容。']
  };
  registerTool({
    id:'rfm-segments',category:'marketing',title:'RFM 客群分层',
    desc:'按最近购买、订单数和实付金额划分客群，导出客户清单与跟进建议。',
    fields:[
      area('orders','每行填写订单号 | 匿名客户号 | 日期 | 实付元（每单一行）',
        demoOrders.map(([id,ago,amount],i)=>'B'+(101+i)+' | '+id+' | '+dateAt(today-ago*DAY)+' | '+amount).join('\n')),
      field('asOf','统计截止日（YYYY-MM-DD）',dateAt(today)),
      num('window','统计天数（含截止日）',180,1,36500),
      num('recent','最近购买距截止日不超过几天算活跃',30,0,36500),
      num('frequency','高频订单数下限',2,2,10000),
      num('monetary','高消费累计实付下限（元）',180,0.01,999999999.99)
    ],
    run(v) {
      const end=day(v.asOf,'统计截止日');
      const window=integer(v.window,'统计天数',1,36500);
      const start=end-(window-1)*DAY;
      const r=integer(v.recent,'活跃天数',0,36500),f=integer(v.frequency,'高频订单数',2,10000),m=cents(v.monetary,'高消费门槛');
      const rows=table(v.orders,'订单',4,4,10000);
      const seen=new Set(),customers=new Map();
      let total=0,ignored=0;
      rows.forEach(([order,id,when,amt],i)=>{
        const d=day(when,'第 '+(i+1)+' 行日期'), paid=cents(amt,'第 '+(i+1)+' 行实付');
        if (seen.has(order)) fail('第 '+(i+1)+' 行订单号重复。请先合并同一订单的明细，再按一单一行输入。');
        seen.add(order);
        if (d<start || d>end) {ignored++;return;}
        const item=customers.get(id)||{id,last:d,count:0,paid:0};
        item.last=Math.max(d,item.last);
        item.count++;
        item.paid+=paid;
        total+=paid;
        customers.set(id,item);
      });
      if (!customers.size) fail('统计区间内没有订单，请核对截止日期和统计天数。');
      const byGroup=new Map();
      for (const c of customers.values()) {
        c.days=(end-c.last)/DAY;
        const key=[c.days<=r,c.count>=f,c.paid>=m].map(Number).join('');
        const group=byGroup.get(key)||{key,items:[],paid:0};
        group.items.push(c);
        group.paid+=c.paid;
        byGroup.set(key,group);
      }
      const text=[dateAt(start)+' 至 '+dateAt(end)+'  ·  '+customers.size+' 位客户  ·  '+(rows.length-ignored)+' 单',
        '累计实付 ¥'+cash(total)+'，客单价 ¥'+cash(total/(rows.length-ignored))+'。已排除区间外 '+ignored+' 单。',
        '活跃指距上次购买 ≤ '+r+' 天，高频指订单 ≥ '+f+' 单，高消费指实付 ≥ ¥'+cash(m)+'。'];
      if (r>=window-1) text.push('活跃天数覆盖整个统计期，区间内所有客户都会归为活跃。');
      const csv=[['匿名客户号','最近购买日','R 距截止日天数','F 订单数','M 累计实付（元）','客群','建议']];
      for (const {key,items,paid} of [...byGroup.values()].sort((a,b)=>b.paid-a.paid)) {
        const [label,action]=groups[key];
        text.push('',label+'  ·  '+items.length+' 人  ·  ¥'+cash(paid)+'（占实付 '+(paid/total*100).toFixed(1)+'%）',action);
        items.sort((a,b)=>b.paid-a.paid || a.days-b.days);
        text.push('客户号  '+items.slice(0,6).map(c=>c.id).join('、')+(items.length>6?' 等，详见 CSV':''));
        for (const c of items) csv.push([c.id,dateAt(c.last),c.days,c.count,Number(cash(c.paid)),label,action]);
      }
      text.push('','仅统计区间内有付款记录的客户。每单使用扣除退款后的实付金额，营销触达前请核对订阅状态。');
      return {text:text.join('\n'),csv};
    }
  });
})();
