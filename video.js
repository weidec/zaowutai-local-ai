// Standalone browser module. All timings stay in integer milliseconds.
(() => {
  'use strict';
  const demo = [
    '租房阳台想种菜，陶盆和塑料盆怎么选？',
    '先看盆底。没有排水孔的花盆，先别急着装土。',
    '把两个同尺寸的空盆放在一起，掂掂重量。',
    '经常搬家，选轻便的塑料盆。',
    '想要透气，可以试试没上釉的陶盆，记得多留意土壤干湿。',
    '买之前，先量好阳台能放下多宽的花盆。'
  ].join('\n');
  const scriptField = () => ({ key:'script', label:'口播稿（换行处强制分段）', type:'textarea', value:demo });
  const numberField = (key,label,value,min,max) => ({key,label,type:'number',value,min,max});
  const select = (key,label,options) => ({key,label,type:'select',value:options[0],options});
  function number(v,key,label,min,max,integer=false) {
    const raw = String(v[key] ?? '').trim(), n = Number(raw);
    if (!raw || !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
      throw new Error(label + '请填写 ' + min + ' 到 ' + max + ' 之间的' + (integer ? '整数' : '数字') + '。');
    }
    return n;
  }
  function readScript(v) {
    const s = String(v.script || '').trim().replace(/\r\n?/g, '\n');
    if (!s) throw new Error('请先输入口播稿。');
    if (s.length > 20000) throw new Error('这段口播稿较长，请分成每次不超过 20,000 个字符的片段。');
    return s.split(/\n+/).map(p=>p.trim().replace(/[\t ]+/g,' ')).filter(Boolean);
  }
  const pad = (n,l=2) => String(n).padStart(l,'0');
  const time = ms => pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms / 60000) % 60) + ':' +
    pad(Math.floor(ms / 1000) % 60) + ',' + pad(ms % 1000,3);
  const sec = ms => Number((ms/1000).toFixed(3));
  const srtText = cues => cues.map((c,i) => (i+1)+'\r\n'+time(c.start)+' --> '+time(c.end)+'\r\n'+
    c.body.replace(/\r?\n/g,'\r\n')).join('\r\n\r\n')+'\r\n';
  const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh',{granularity:'grapheme'}) : null;
  const chars = s => segmenter ? Array.from(segmenter.segment(s),x=>x.segment) : Array.from(s);
  function speechWeight(s) {
    // Approximate reading units. A Latin word counts as two, punctuation adds a pause.
    const plain = s.replace(/<\/?(?:i|b|u|font)\b[^>]*>/gi,'');
    const words = plain.match(/[a-zA-Z]+(?:['’-][a-zA-Z]+)*/g) || [];
    const other = plain.replace(/[a-zA-Z]+(?:['’-][a-zA-Z]+)*/g,'');
    return Math.max(1, words.length*2 + (other.match(/[\p{L}\p{N}]/gu)||[]).length +
      (other.match(/[，、,：:；;]/g)||[]).length*.65 + (other.match(/[。！？!?…]/g)||[]).length*1.25);
  }
  function breakCosts(a) {
    const costs = [0];
    for (let i=1;i<a.length;i++) {
      const x=a[i-1], y=a[i];
      if (/^[，。、…？！：；,.:;?!）】》”’\])]/u.test(y) || /^[（【《“‘[(]$/u.test(x)) costs.push(90);
      else if (/\d/.test(y) && /[.,:]/.test(x) && /\d/.test(a[i-2]||'')) costs.push(70);
      else if (/[。！？!?…；;”’]/u.test(x) || (x==='.' && /\s/.test(y))) costs.push(0);
      else if (/[，、：,:]/.test(x)) costs.push(.46);
      else if (/\s/.test(y) || /\s/.test(x)) costs.push(.83);
      else if (/[\da-zA-Z]/.test(x) && /[\da-zA-Z]/.test(y)) costs.push(14);
      else costs.push(1.7);
    }
    costs.push(0);
    return costs;
  }
  // Minimize poor sentence boundaries and very short tails under a hard length limit.
  function splitPass(a,ideal,cap) {
    if (a.length <= Math.min(cap,ideal*1.12)) return [a.join('')];
    const cost=breakCosts(a), n=a.length;
    const best = new Float64Array(n+1).fill(Infinity), prev = new Int32Array(n+1);
    best[0]=0;
    for (let j=1;j<=n;j++) {
      for (let i=Math.max(0,j-cap); i<j; i++) {
        const ratio=(j-i)/ideal;
        const score=best[i]+4*(ratio-1)**2+cost[j]+(ratio<.23?1:0);
        if (score<best[j]) { best[j]=score; prev[j]=i; }
      }
    }
    const result=[];
    for (let j=n;j>0;j=prev[j]) {
      const p=a.slice(prev[j],j).join('').trim();
      if (p) result.push(p);
    }
    return result.reverse();
  }
  function wrapTwo(s,limit) {
    const a=chars(s);
    if (a.length<=limit) return s;
    const cost=breakCosts(a);
    let mid=limit, lowest=Infinity;
    for (let i=a.length-limit;i<=limit;i++) {
      const score=cost[i]+4*((i-a.length/2)/limit)**2;
      if (score<lowest) { lowest=score; mid=i; }
    }
    return a.slice(0,mid).join('').trim()+'\n'+a.slice(mid).join('').trim();
  }
  function subtitles(paragraphs,limit,twoLines) {
    const cap=limit*(twoLines?2:1);
    return paragraphs.flatMap(p=>splitPass(chars(p),cap*.85,cap)).map(s=>twoLines?wrapTwo(s,limit):s);
  }
  function allocate(items,ms,start) {
    if (ms<items.length) throw new Error('总时长不足以分配时间码，请加长时长或合并段落。');
    const weights=items.map(speechWeight);
    const sum=weights.reduce((a,b)=>a+b,0);
    const floor=Math.max(1,Math.min(500,Math.floor(ms/items.length*.25)));
    let last=start, cumulative=0;
    return items.map((body,i)=>{
      cumulative+=weights[i];
      const end=start+floor*(i+1)+Math.round((ms-floor*items.length)*cumulative/sum);
      const row={start:last,end,body};
      last=end;
      return row;
    });
  }
  function advice(cues,ms) {
    const units=cues.reduce((sum,c)=>sum+speechWeight(c.body),0);
    const suggested=Math.ceil(units/4);
    const fast=cues.filter(c=>c.end-c.start<800 || speechWeight(c.body)*1000/(c.end-c.start)>6).length;
    let message='按每秒约 4 个汉字并计入停顿估算，口播约需 '+suggested+' 秒。';
    if (fast) message+='有 '+fast+' 段停留不足 0.8 秒或语速偏快，建议延长时长或精简口播。';
    else if (ms>suggested*1700) message+='剩余时间可用于画面停留与转场。';
    return message;
  }
  const styles=[
    [/对比|比较|区别|差别|选哪|怎么选|两个|同尺寸|前后|还是|相比/,'对比','把两种选择并排放在同一画面里，保持光线和比例一致。'],
    [/查看|观察|注意|留意|找出|先看|检查|细节/,'细节','先给整体位置，再推近到要观察的细节，用手指示。'],
    [/测量|尺子|量好|量一|距离|宽度|尺寸/,'实测','俯拍量具和物体边缘，停在读数处，让观众看清刻度。'],
    [/点击|打开|界面|设置|下载|登录|菜单|输入/,'录屏','录下操作路径，在点击处放大，保留操作后的界面变化。'],
    [/第一|第二|第三|步骤|接着|然后|最后|搅拌|拧|倒入|装入|放入|制作/,'演示','固定机位拍完一个完整动作，剪辑时保留动作起点和结果。'],
    [/关注|收藏|转发|评论|留言|试试|记住/,'行动','定格关键画面，留出空白放一行行动提示。'],
    [/\d|百分之|倍|数据|费用|价格/,'数据','拍摄数字的原始出处，仅放大与口播相关的数字及单位。'],
    [/如果|适合|想要|经常|需要|建议|可以/,'场景','从使用场景切到主体近景，拍清楚选择它的具体理由。'],
    [/[？?]|为什么|如何|怎样/,'提问','先展示问题出现时的状态，再切到人物反应。']
  ];
  function shot(s,i,n) {
    const rule=styles.find(r=>r[0].test(s));
    const [kind,action]=rule ? rule.slice(1) : i===0 ? ['开场','把最能代表主题的实物或结果放到画面中央。'] :
      i===n-1 ? ['收束','回到开场机位，展示结果，最后留出半秒停顿。'] :
      i%2 ? ['近景','切到与这句口播对应的实物或动作，拍清关键细节。'] :
      ['中景','让主体与周围环境同时入镜，交代动作发生的位置。'];
    const clauses=s.split(/[，。！？、,!?：；:;]/u).map(x=>x.trim()).filter(Boolean);
    const key=clauses.find(x=>/选|没有|推荐|注意|记得|需要|量好|留意|适合|\d/.test(x)) || clauses[0] || s;
    return {kind,action,key:chars(key).length>16?chars(key).slice(0,15).join('')+'…':key};
  }
  const pace=['均衡（约 5 秒一镜）','快切（约 3 秒一镜）','慢讲（约 8 秒一镜）'];
  const frames=['9:16 竖屏','16:9 横屏','1:1 方形'];
  registerTool({
    id:'shot-planner',category:'video',title:'智能分镜表',
    desc:'按口播节奏分配镜头时长，生成机位建议、画面重点和字幕。',
    fields:[scriptField(),numberField('seconds','成片时长（秒）',30,1,7200),select('pace','剪辑节奏',pace),select('frame','画幅',frames)],
    run(v) {
      const paragraphs=readScript(v);
      const ms=Math.round(number(v,'seconds','成片时长',1,7200)*1000);
      const perShot=[5,3,8][pace.indexOf(v.pace)] || 5;
      const frame=frames.includes(v.frame)?v.frame:frames[0];
      const framing=['主体居中，右侧留出互动按钮的位置，字幕避开底部。','主体放在画面三分线附近，给动作方向留空间。','主体靠中心，检查四边裁切，字幕留在下方内侧。'][frames.indexOf(frame)];
      const ideal=Math.min(70,Math.max(7,chars(paragraphs.join('')).length*perShot*1000/ms));
      const lines=paragraphs.flatMap(s=>splitPass(chars(s),ideal,Math.ceil(ideal*1.5)));
      const cues=allocate(lines,ms,0);
      const csv=[['镜号','开始','结束','时长（秒）','画幅','镜头类型','画面建议','口播','屏幕重点']];
      const script=[], subtitleCues=[];
      cues.forEach((c,i)=>{
        const plan=shot(c.body,i,cues.length);
        const length=sec(c.end-c.start);
        csv.push([i+1,time(c.start),time(c.end),length,frame,plan.kind,plan.action,c.body,plan.key]);
        script.push(pad(i+1)+'  '+plan.kind+'  '+time(c.start)+' → '+time(c.end)+'  （'+length+' 秒）\n画面  '+plan.action+'\n口播  '+c.body+'\n屏幕重点  '+plan.key);
        const subs=subtitles([c.body],frame===frames[1]?20:14,true);
        subtitleCues.push(...allocate(subs,c.end-c.start,c.start));
      });
      return {text:[frame+'  ·  '+cues.length+' 镜  ·  '+sec(ms)+' 秒',framing,advice(cues,ms),
        '镜头以换行和标点为参考，字幕按朗读量估时，请按实录微调。','',script.join('\n\n')].join('\n'),
        csv,files:[{name:'storyboard.srt',content:srtText(subtitleCues)}]};
    }
  });
  const rowTypes=['最多两行','单行'];
  registerTool({
    id:'subtitle-maker',category:'video',title:'字幕断句与排时',
    desc:'按标点和行宽拆分口播稿，分配时间码并导出 SRT 字幕。',
    fields:[scriptField(),numberField('seconds','口播时长（秒，填 0 自动估算）',30,0,7200),
      numberField('limit','每行最多字符数',14,4,50),select('rows','每条字幕行数',rowTypes),
      numberField('offset','首条开始时间（毫秒）',0,0,86400000)],
    run(v) {
      const paragraphs=readScript(v);
      const seconds=number(v,'seconds','口播时长',0,7200);
      const limit=number(v,'limit','每行字符数',4,50,true);
      const start=number(v,'offset','开始时间',0,86400000,true);
      const pieces=subtitles(paragraphs,limit,v.rows!==rowTypes[1]);
      let end=start;
      const cues=seconds===0 ? pieces.map(body=>{
        const from=end;
        end+=Math.max(800,Math.round(speechWeight(body)*250));
        return {start:from,end,body};
      }) : allocate(pieces,Math.round(seconds*1000),start);
      const ms=cues[cues.length-1].end-start;
      const content=srtText(cues);
      return {text:[cues.length+' 条字幕  ·  '+sec(ms)+' 秒  ·  每行至多 '+limit+' 个字符',
        advice(cues,ms),'时间码按文本估算，导入剪辑软件后请对照音轨微调。','',content].join('\n'),
        files:[{name:'captions.srt',content}]};
    }
  });
  const sampleSrt=[
    '1\n00:00:00,300 --> 00:00:03,600\n租房阳台想种菜，\n陶盆和塑料盆怎么选？',
    '2\n00:00:03,400 --> 00:00:05,000\n先看盆底。',
    '3\n00:00:05,100 --> 00:00:08,800\n没有排水孔的花盆，\n先别急着装土。'
  ].join('\n\n');
  function parseStamp(s,i) {
    const m=/^(\d{1,2}):([0-5]\d):([0-5]\d)[,.](\d{1,3})$/.exec(s.trim());
    if (!m) throw new Error('第 '+i+' 段时间码无效，请使用 00:00:01,000 格式。');
    return (Number(m[1])*3600+Number(m[2])*60+Number(m[3]))*1000+Number(m[4].padEnd(3,'0'));
  }
  function readSrt(v) {
    const raw=String(v.srt||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
    if (!raw) throw new Error('请粘贴 SRT 字幕，包含时间码和字幕正文。');
    if (raw.length>2000000) throw new Error('请把字幕分成每次不超过 200 万个字符的片段。');
    return raw.split(/\n(?:[ \t]*\n)+/).map((block,index)=>{
      const i=index+1, parts=block.trim().split('\n');
      const label=/^\d+$/.test(parts[0].trim())?parts.shift().trim():'';
      const stamp=(parts.shift()||'').split('-->');
      if (stamp.length!==2) throw new Error('第 '+i+' 段缺少有效的时间轴，请检查起止时间及中间的 -->。');
      if (parts.some(s=>/^\s*\d+:\d+:\d+.*-->/.test(s))) throw new Error('第 '+i+' 段含多个时间轴，请在字幕段之间加一个空行。');
      if (!parts.join('').trim()) throw new Error('第 '+i+' 段缺少字幕正文，请补充后重试。');
      return {i,label,start:parseStamp(stamp[0],i),end:parseStamp(stamp[1],i),body:parts.join('\n')};
    });
  }
  const modes=['校时并修复重叠','只检查原稿'];
  registerTool({
    id:'subtitle-fixer',category:'video',title:'SRT 校时与质检',
    desc:'检查重叠、倒序、时长和编号，支持整体偏移及时间轴缩放。',
    fields:[{key:'srt',label:'SRT 字幕原文',type:'textarea',value:sampleSrt},select('mode','处理方式',modes),
      numberField('shift','整体偏移（毫秒，负数提前）',0,-86400000,86400000),
      numberField('scale','时间轴长度（%，以零点为基准）',100,1,1000),
      numberField('gap','最小间隔（毫秒）',0,0,5000)],
    run(v) {
      const original=readSrt(v);
      const inspect=v.mode===modes[1];
      const shift=inspect?0:number(v,'shift','整体偏移',-86400000,86400000,true);
      const scale=inspect?1:number(v,'scale','时间轴长度',1,1000)/100;
      const gap=number(v,'gap','最小间隔',0,5000,true);
      const rows=original.map((c,index)=>{
        const notes=[];
        if (c.label!==String(c.i)) notes.push('序号缺失或不连续');
        if (index && c.start<original[index-1].start) notes.push('原稿时间倒序');
        if (c.end<=c.start) notes.push('原稿结束不晚于开始');
        else if (c.end-c.start<800) notes.push('原稿停留不足 0.8 秒');
        else if (speechWeight(c.body)*1000/(c.end-c.start)>6) notes.push('原稿阅读速度偏快');
        return {...c,notes,start:Math.round(c.start*scale)+shift,end:Math.round(c.end*scale)+shift};
      }).sort((a,b)=>a.start-b.start || a.i-b.i);
      let maxEnd=-Infinity;
      for (let j=0;j<rows.length;j++) {
        const c=rows[j];
        if (c.start<maxEnd) c.notes.push(inspect?'与前文重叠':'校时后存在重叠');
        else if (c.start<maxEnd+gap) c.notes.push('间隔小于 '+gap+' 毫秒');
        maxEnd=Math.max(maxEnd,c.end);
        if (inspect) continue;
        if (c.start<0) {
          if (c.end<=0) throw new Error('偏移后原稿第 '+c.i+' 段完全早于零点，请减小提前量，以保留这段字幕。');
          c.notes.push('起点移至零点');
          c.start=0;
        }
        if (c.end<=c.start) { c.end=c.start+800; c.notes.push('时长改为 0.8 秒'); }
        const prev=rows[j-1];
        if (prev && prev.end+gap>c.start) {
          const target=c.start-gap;
          if (target>=prev.start+400) {
            prev.notes.push('结束提前 '+(prev.end-target)+' 毫秒');
            prev.end=target;
          } else {
            const delay=prev.end+gap-c.start;
            c.start+=delay; c.end+=delay;
            c.notes.push('整段延后 '+delay+' 毫秒');
          }
        }
        if (c.end>=360000000) throw new Error('校时后第 '+c.i+' 段时间超出 99 小时范围，请减小延后量或缩放比例。');
      }
      const csv=[['原稿位置','原始编号','原开始','原结束',inspect?'检查顺序':'新序号',inspect?'开始':'新开始',inspect?'结束':'新结束','检查与校正记录','字幕正文']];
      const issues=[];
      rows.forEach((c,j)=>{
        const old=original[c.i-1];
        if (!inspect && c.end-c.start<800 && !c.notes.includes('原稿停留不足 0.8 秒')) c.notes.push('校时后停留不足 0.8 秒');
        if (c.notes.length) issues.push('原稿第 '+c.i+' 段  '+c.notes.join('，'));
        csv.push([c.i,c.label,time(old.start),time(old.end),j+1,time(c.start),time(c.end),c.notes.join('，')||'正常',c.body]);
      });
      const headline=inspect?'已检查 '+rows.length+' 段原稿，'+issues.length+' 段有提示。':
        '已校时 '+rows.length+' 段，'+issues.length+' 段有校正记录或阅读提示。';
      const intro=inspect?'按原始时间检查，未应用偏移与缩放。':
        '原时间 × '+Number((scale*100).toFixed(4))+'% '+(shift>=0?'+ ':'− ')+Math.abs(shift)+' 毫秒。按开始时间重排，最小间隔 '+gap+' 毫秒。\n重叠时优先缩短上一段，若不足 0.4 秒则顺延下一段。请对照音轨复核。';
      const list=issues.slice(0,30);
      if (issues.length>30) list.push('其余 '+(issues.length-30)+' 条请查看 CSV 报告。');
      const result={text:[headline,intro,'',...list].join('\n').trim(),csv};
      if (!inspect) {
        const content=srtText(rows);
        result.files=[{name:'corrected.srt',content}];
        result.text+='\n\n校正后字幕'+(rows.length>8?'（前 8 段）':'')+'\n\n'+srtText(rows.slice(0,8));
      }
      return result;
    }
  });
})();
