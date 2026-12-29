'use strict';
const main=$('#main'),search=$('#query');
const saved = new Map(), ordered=Object.keys(meta).map(id=>tools.get(id)).filter(Boolean);
const initial=t=>Object.fromEntries(t.fields.map(f=>[f.key,String(f.value??'')]));
const preference=(k,value)=>{
 try{
  if(value!==undefined)localStorage.setItem('zwt.'+k,JSON.stringify(value));
  else return JSON.parse(localStorage.getItem('zwt.'+k));
 }catch{if(value!==undefined)toast('浏览器已禁用本地存储，本次更改仅在当前窗口有效。');}
};
const likes = new Set((preference('favorites')||[]).filter(id=>tools.has(id)));
let mode=preference('layout')==='list'?'list':'grid',page='',current=null,runResult,previous='',links=[],timer;
let studioDraft='给第一次在出租屋阳台种菜的人写三条短视频开场白。每条不超过 25 字，语气轻松，用一个具体问题开头。';
let repoGroup='all',repoText='',repoOrder='hot',landing='all';
function toast(text){const el=$('#toaster');el.textContent=text;el.classList.add('shown');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('shown'),2900);}
function download(name,content,type='text/plain;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function csvFile(rows){
 return '\ufeff'+rows.map(row=>row.map(v=>{
   let s=String(v??'');
   if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]/.test(s)&&!/^[-+]?\d+(\.\d+)?%?$/.test(s))s="'"+s;
   return '"'+s.replace(/"/g,'""')+'"';
 }).join(',')).join('\r\n')+'\r\n';
}
async function copyText(s){
 if(!s)return;
 try{await navigator.clipboard.writeText(s);}
 catch{
  const box=document.createElement('textarea');box.value=s;document.body.append(box);box.select();
  const done=document.execCommand('copy');box.remove();
  if(!done){toast('无法访问剪贴板，请选中文本后按 Ctrl+C。');return;}
 }
 toast('已复制到剪贴板');
}
function favorite(id){
 const yes=likes.has(id),label=yes?'取消收藏':'收藏工具';
 return '<button class="sq favorite'+(yes?' loved':'')+'" data-action="favorite" data-id="'+id+'" aria-pressed="'+yes+'" title="'+label+'" aria-label="'+label+'">'+icon('star',18,yes)+'</button>';
}
function updateNav(){
 const active=current?current.category:page;
 function row(id,symbol,label,count){
  return '<a href="#'+id+'" class="navlink'+(id===active?' active':'')+'" '+(id===active?'aria-current="page"':'')+'>'+icon(symbol,19)+label+(count!==undefined?'<small>'+count+'</small>':'')+'</a>';
 }
 $('#nav').innerHTML=row('all','all','全部工具',tools.size)+row('favorites','star','我的收藏',likes.size)+row('studio','spark','AI 创作室')+
 '<div class="navTitle">工具分类</div>'+Object.entries(groups).map(([id,n])=>row(id,id,n,ordered.filter(t=>t.category===id).length)).join('')+
 '<div class="navTitle">资源</div>'+row('repos','github','GitHub 选集',CATALOG.length);
}
function hero(){
 return '<section class="hero"><div class="heroPhoto"><img src="objects.png" alt=""><span class="cross cross1"></span><span class="cross cross2"></span><span class="cross cross3"></span></div>'+
 '<div class="heroCopy"><div class="eyeline"><b></b>本地 AI 工作台</div><h1>把想法做出来<span>。</span></h1><p>从内容创作到 3D 建模，7 个方向，'+tools.size+' 款实用工具。</p>'+
 '<div class="toolbar"><a class="btn ink" href="#studio">'+icon('spark',17)+'AI 创作室'+icon('arrow',16)+'</a><a class="quiet" href="#repos">'+icon('github',17)+'GitHub 选集'+icon('out',14)+'</a></div></div></section>';
}
function toolMark(t){return '<span class="toolMark '+t.category+'">'+icon(meta[t.id][0],23)+'</span>';}
function card(t){
 const title=t.id==='maze-game'?'萤光归途 · 迷宫':t.title;
 return '<article class="card '+t.category+'"><a class="toolLink" href="#'+t.id+'" data-tool="'+t.id+'"><div class="cardtitle">'+toolMark(t)+'<h3>'+esc(title)+'</h3></div>'+
 '<p>'+esc(t.desc)+'</p><div class="cardfoot"><span>'+groups[t.category]+'</span><b>·</b><small>'+meta[t.id][1]+'</small>'+icon('arrow',17)+'</div></a>'+favorite(t.id)+'</article>';
}
function home(){
 const term=search.value.trim().toLowerCase();
 const list=ordered.filter(t=>
   term?term.split(/\s+/).every(s=>[t.title,t.desc,t.id,groups[t.category],...meta[t.id], 'txt'].join(' ').toLowerCase().includes(s)):
   page==='all'||page===t.category||(page==='favorites'&&likes.has(t.id)));
 const heading=term?'搜索结果':page==='favorites'?'我的收藏':groups[page]||'全部工具';
 main.innerHTML=(page==='all'&&!term?hero():'')+
 '<section class="shelf"><div class="sectionHead"><h2>'+heading+'<small>'+list.length+'</small></h2>'+
 (term?'<button class="textbtn" data-action="clearSearch">清空搜索</button>':(groups[page]?'<button class="textbtn" data-action="groupRepos" data-group="'+page+'">'+icon('github',16)+'相关项目</button>':''))+
 '<div class="switch"><button class="sq '+(mode==='grid'?'on':'')+'" title="网格视图" aria-label="网格视图" data-action="grid">'+icon('all',16)+'</button><button class="sq '+(mode==='list'?'on':'')+'" title="列表视图" aria-label="列表视图" data-action="list">'+icon('list',18)+'</button></div></div>'+
 (list.length?'<div class="tools '+mode+'">'+list.map(card).join('')+'</div>':'<div class="empty">'+icon(term?'search':'star',32)+'<h3>'+(term?'没有找到匹配的工具':'还没有收藏工具')+'</h3><p>'+(term?'试试搜索「分镜」「记忆」或「OBJ」。':'点击工具卡片右上角的星标，常用工具就会出现在这里。')+'</p><a class="btn" href="#all" data-action="clearSearch">浏览全部工具</a></div>')+'</section>';
}
function heading(title,desc,symbol,extra=''){
 return '<div class="pageHead"><div class="titlegroup">'+symbol+'<div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div></div>'+extra+'</div>';
}
function crumbs(name,back='all'){
 return '<div class="crumbs"><a href="#'+back+'">'+icon('back',16)+(groups[back]||({favorites:'我的收藏',all:'全部工具'}[back])||'全部工具')+'</a>'+icon('right',13)+esc(name)+'</div>';
}
function fieldHTML(f,v){
 const id='f-'+f.key;
 const param=' id="'+id+'" name="'+f.key+'"';
 const attrs=param+' class="control"';
 let el='',attach='',compact=f.type==='number'||f.type==='select';
 if(f.type==='textarea'){
   const rows=Math.min(9,Math.max(v.split('\n').length+1,4));
   el='<textarea'+attrs+' spellcheck="false" rows="'+rows+'"></textarea>';
   attach='<button class="textbtn upload" type="button" data-action="upload" data-key="'+f.key+'">'+icon('upload',14)+'导入</button>';
 }else if(f.type==='select'){
   el='<select'+attrs+'>'+f.options.map(o=>'<option>'+esc(o)+'</option>').join('')+'</select>';
 }else {
   el='<input'+attrs+' type="'+(compact?'number':'text')+'" '+(compact?'step="any" min="'+f.min+'" max="'+f.max+'"':'')+'>';
 }
 return '<div class="field'+(compact?' compact':'')+'"><div class="labelrow"><label for="'+id+'">'+esc(f.label)+'</label>'+attach+'</div>'+el+'</div>';
}
function formValues(){
 return Object.fromEntries(current.fields.map(f=>[f.key,$('#f-'+f.key).value]));
}
const aiLabels={
 'topic-calendar':'撰写开场白','source-digest':'撰写摘要','draft-review':'润色文稿','ad-variants':'创作文案','campaign-audit':'生成复核清单','ab-test':'解释结果',
 'campaign-scheduler':'撰写简报','utm-builder':'生成验收步骤','rfm-segments':'撰写沟通话术','shot-planner':'设计镜头','subtitle-maker':'精简字幕','subtitle-fixer':'辅助断句',
 'harness-check':'完善评测','skill-builder':'生成试用请求','memory-search':'整理记忆','context-packer':'检查资料缺口','agent-planner':'生成验收清单',
 'maze-game':'创作开场旁白','loot-lab':'解释规则','level-curve':'设计访谈','terrain-mesh':'设计配色','vase-lathe':'设计外观','obj-inspect':'解释报告'
};
function workspace(t){
 const v=saved.get(t.id)||initial(t);
 const back=landing==='favorites'?'favorites':t.category;
 const advanced=t.id==='agent-planner'?'<details class="chainBox"><summary>按依赖顺序试跑多个角色</summary><p>用同一个本地模型依次生成各角色的交付草稿，并把上游内容摘要传给下游。最多 10 项，只生成文字，可能需要几分钟。</p><textarea class="control" id="context" rows="3" maxlength="240" placeholder="可选，补充已知事实与原始材料，最多 240 字"></textarea><button type="button" class="btn sm" data-generate data-action="planRun">'+icon('flow',16)+'逐项试跑</button></details>':'';
 main.innerHTML=crumbs(t.title,back)+heading(t.title,t.desc,toolMark(t),favorite(t.id))+
 '<div class="workGrid"><section class="panel inputPanel"><div class="panelhead"><h3>输入与设置</h3><button class="textbtn" data-action="reset">'+icon('reset',15)+'恢复示例</button></div>'+
 '<form novalidate id="toolForm" class="pad"><div class="fields">'+t.fields.map(f=>fieldHTML(f,v[f.key])).join('')+'</div>'+
 '<div role="alert" class="error" id="error" hidden></div><div class="runButtons"><button class="btn ink" type="submit">'+icon('play',16)+'运行工具</button><button class="btn apricot" type="button" data-generate data-action="aiTool">'+icon('spark',16)+'AI '+aiLabels[t.id]+'</button></div>'+
 advanced+'<p class="tip">运行工具会在浏览器内直接计算。AI 功能另行生成草稿，使用部分输入和结果。</p></form></section>'+
 '<div class="results">'+aiBox()+'<section class="panel outputPanel"><div class="panelhead"><h3>运行结果</h3><div class="flex"><span id="changed" class="small"></span><button class="textbtn" data-action="copy">'+icon('copy',16)+'复制</button></div></div><div class="pad" id="out"></div></section></div></div>';
 for(const [k,s] of Object.entries(v))if($('#f-'+k))$('#f-'+k).value=s;
 $('#toolForm').addEventListener('submit',e=>{e.preventDefault();runTool(true);});
 $('#toolForm').addEventListener('input',e=>{
   markDraftChanged();
   if(e.target.id==='context')return;
   saved.set(t.id,formValues());
   $('#changed').textContent='已修改，请重新运行';
   $('#error').hidden=true;
 });
 runTool();
}
function prepareLinks(t,r,v){
 const file=ext=>r.files?.find(f=>f.name.endsWith(ext))?.content;
 const a=[];
 if(file('.obj'))a.push(['obj-inspect',{source:file('.obj')},'送去 OBJ 质检']);
 if(file('.srt')&&t.id!=='subtitle-fixer')a.push(['subtitle-fixer',{srt:file('.srt'),shift:'0',scale:'100'},'继续校对字幕']);
 if(file('matches.jsonl'))a.push(['context-packer',{sources:file('matches.jsonl')},'分配上下文预算']);
 if(t.id==='draft-review')a.push(['shot-planner',{script:v.draft},'用原稿制作分镜']);
 if(t.id==='shot-planner')a.push(['subtitle-maker',{script:v.script,seconds:v.seconds},'调整字幕断句']);
 if(t.id==='source-digest'&&r.csv?.length>1)a.push(['draft-review',{draft:r.csv.slice(1).map(row=>row[1]).join('\n')},'校对摘录']);
 return a;
}
function sendTo(id,fields){
 saved.set(id,{...initial(tools.get(id)),...fields});location.hash=id;
}
function runTool(scroll=false){
 const t=current,v=formValues(),err=$('#error'),out=$('#out');
 saved.set(t.id,v);
 err.hidden=true;$('#changed').textContent='';
 try{
   const r=t.run(v);
   runResult=r;
   const files=(r.files||[]).map((file,i)=>'<button class="btn sm" data-action="file" data-n="'+i+'">'+icon('down',15)+esc(file.name)+'</button>').join('');
   links=prepareLinks(t,r,v);
   const btn=(s,k)=>'<button class="btn sm" data-action="'+k+'">'+icon('down',15)+s+'</button>';
   out.innerHTML='<div class="toolbar downloads">'+files+(r.csv?btn('CSV','csv'):'')+(r.json?btn('JSON','json'):'')+btn('TXT','txt')+'</div>'+
    (r.preview?'<div id="preview"></div>':'')+
    '<pre id="resultText" tabindex="0"></pre>'+
    (links.length?'<div class="handoff toolbar">'+links.map((a,i)=>'<button class="textbtn" data-action="next" data-n="'+i+'">'+a[2]+icon('arrow',15)+'</button>').join('')+'</div>':'');
   $('#resultText').textContent=r.text;
   if(r.preview)r.preview($('#preview'));
   if(scroll){
     toast('结果已更新');
     if(innerWidth<960||$('.outputPanel').getBoundingClientRect().top<0)$('.outputPanel').scrollIntoView({block:'start',behavior:'smooth'});
   }
   return r;
 }catch(e){
    runResult=null;err.textContent=e.message;err.hidden=false;
    out.innerHTML='<p class="placeholder">请检查左侧或上方的输入，再运行工具。</p>';
    if(scroll)err.scrollIntoView({block:'nearest'});
    return null;
 }
}
function importText(key){
 const el=$('#f-'+key),file=document.createElement('input');
 file.type='file';file.accept='.txt,.md,.tsv,.json,.jsonl,.obj,.srt,.csv,.vtt,.log';
 file.onchange=async()=>{
  const f=file.files[0];if(!f||!el.isConnected)return;
  if(f.size>6*1024*1024){toast('请输入小于 6 MB 的 UTF-8 文本文件。');return;}
  try{
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
   if(raw.includes('\0'))throw Error();
   el.value=raw;el.dispatchEvent(new Event('input',{bubbles:true}));
   toast('已导入文本，请检查字段分隔符后运行。');
  }catch{toast('无法读取此文件，请选择 UTF-8 格式的纯文本。');}
 };
 file.click();
}

function studio(){
 main.innerHTML=crumbs('AI 创作室')+heading('AI 创作室','写下目标和素材，直接生成草稿，或交给策划、撰稿、编辑三个角色依次处理。','<span class="toolMark create">'+icon('spark',25)+'</span>')+
 '<div class="workGrid"><section class="panel"><div class="panelhead"><h3>创作要求</h3><button class="textbtn" data-action="status"><span data-health>'+engineLabels[machine]+'</span>'+icon('right',14)+'</button></div><div class="pad">'+
 '<div class="toolbar examples">'+['口播开场','文案润色','游戏设定'].map((s,i)=>'<button class="btn sm" data-action="example" data-n="'+i+'">'+s+'</button>').join('')+'</div>'+
 '<textarea class="control" id="draft" rows="10" maxlength="1000" placeholder="写下要完成的任务、读者、已知事实和输出格式。"></textarea>'+
 '<div class="small counter"><span>只在本机处理</span><span id="length"></span></div>'+
 '<div class="runButtons"><button class="btn ink" data-action="direct" data-generate>'+icon('spark',17)+'直接生成</button><button class="btn apricot" data-action="chain" data-generate>'+icon('flow',17)+'三角色协作</button></div>'+
 '<p class="tip">协作模式由同一个模型分三轮完成，后续角色会参考前一轮的摘要。生成期间请留在当前页面。</p></div></section>'+
 '<div class="results">'+aiBox()+'<section class="panel hints"><div class="panelhead"><h3>试试这些工作流</h3></div>'+
 [['source-digest','把长文整理成导读','摘录原句，生成摘要，再送去校对。'],['shot-planner','把口播稿做成分镜','拆分镜头，补充拍法，导出字幕。'],['agent-planner','按任务安排多个角色','检查前置依赖，逐项生成交付草稿。']].map(([id,title,about])=>'<a href="#'+id+'">'+toolMark(tools.get(id))+'<div><strong>'+title+'</strong><p>'+about+'</p></div>'+icon('right',16)+'</a>').join('')+'</section></div></div>';
 $('#draft').value=studioDraft;
 $('#draft').oninput=()=>{markDraftChanged();studioDraft=$('#draft').value;$('#length').textContent=studioDraft.length+' / 1000';};
 $('#draft').oninput();
}
function repos(){
 main.innerHTML=crumbs('GitHub 选集')+heading('GitHub 选集','2026 年 12 月 27 日（UTC）采集的 '+CATALOG.length+' 个 AI 与配套项目。星标反映关注度，样本不代表全站排名。','<span class="toolMark github">'+icon('github',25)+'</span>','<button class="btn sm" data-action="saveRepos">'+icon('down',15)+'导出 CSV</button>')+
 '<div class="repoBar"><div class="globalSearch">'+icon('search',18)+'<input type="search" id="repoText" placeholder="筛选仓库名或用途" aria-label="筛选仓库"></div><select aria-label="仓库分类" id="repoGroup" class="control"><option value="all">全部方向</option>'+Object.entries(groups).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select><select class="control" id="repoOrder" aria-label="排序"><option value="hot">星标从高到低</option><option value="cat">按方向排列</option></select></div>'+
 '<div class="repoinfo"><span id="found"></span><button class="textbtn" data-action="method">数据来源与范围'+icon('help',15)+'</button></div><section id="repoRows" class="panel"></section>';
 $('#repoGroup').value=repoGroup;$('#repoText').value=repoText;$('#repoOrder').value=repoOrder;
 $('#repoGroup').onchange=()=>{repoGroup=$('#repoGroup').value;reposList();};
 $('#repoOrder').onchange=()=>{repoOrder=$('#repoOrder').value;reposList();};
 $('#repoText').oninput=()=>{repoText=$('#repoText').value;reposList();};
 reposList();
}
function filteredRepos(){
 return CATALOG.filter(x=>(repoGroup==='all'||x.group===repoGroup)&&[x.name,x.note,x.license,groups[x.group]].join(' ').toLowerCase().includes(repoText.toLowerCase().trim())).sort((a,b)=>(repoOrder==='cat'?Object.keys(groups).indexOf(a.group)-Object.keys(groups).indexOf(b.group):0)||b.stars-a.stars);
}
function reposList(){
 const rows=filteredRepos();$('#found').textContent='共 '+rows.length+' 个仓库';
 $('#repoRows').innerHTML=rows.map(x=>'<article class="repo"><div><a rel="noopener noreferrer" href="'+esc(x.url)+'" target="_blank">'+esc(x.name)+icon('out',15)+'</a><p>'+esc(x.note)+'</p><div class="small">'+groups[x.group]+'　·　'+esc(x.license)+(x.archived?'　·　已归档':'')+'</div></div><strong>'+icon('star',15)+x.stars.toLocaleString('en-US')+'</strong></article>').join('')||'<p class="pad">没有匹配的仓库，请更换关键词。</p>';
}
function showInfo(which){
 const instructions='<h4>如何启动 AI</h4><p>在「outputs」文件夹双击「双击启动AI.cmd」，保持命令窗口打开。请在自动打开的本机页面使用 AI。首次加载模型可能需要几分钟。</p><p>如果没有自动打开，可在启动后访问 <a href="http://127.0.0.1:19387/" target="_blank" rel="noopener">127.0.0.1:19387</a>。关闭命令窗口即可停止服务。</p>';
 const text={
 status:[engineLabels[machine],(machine==='ready'?'<p>本地 Qwen3 0.6B 模型已经连接。只需点击工具内的 AI 按钮即可生成文字。</p>':machine==='loading'?'<p>正在加载本机模型，就绪后右上角会变绿。此时可以先使用浏览器内的工具。</p>':'<p>当前页面可以直接使用 23 款工具。本地推理服务需要通过启动器打开。</p>')+instructions+'<h4>关于数据</h4><p>本机使用当前输入或部分摘录。生成内容可能有误，请核对事实。工具不会自动发送消息、投放广告、下载模型或执行生成的代码。</p>'],
 help:['使用指南','<h4>从示例开始</h4><p>选择一款工具，即可查看示例结果。替换表单内容后点击「运行工具」，再选择结果上方的文件格式导出。Ctrl + K 快速搜索工具。</p><p>导入支持 UTF-8 纯文本。表格可直接从 Excel 复制，请按字段提示调整分隔符。跨工具传递会替换目标工具的当前表单。</p>'+instructions+'<h4>存储和隐私</h4><p>收藏和显示方式保存在本浏览器，文件版和服务版各自独立。表单在当前页面内暂存，刷新会清空。切换工具会停止 AI 生成，请先保存结果。</p><p>GitHub 项目仅在点击外链时访问网络。离线工具和文字生成均可在本机完成。</p>'],
 method:['数据来源与范围','<p>2026 年 12 月 27 日 16:32 至 16:40（UTC），通过 GitHub REST API 核对 44 个指定仓库，并从 4 次关键词搜索补充了 22 个不重复的项目。</p><p>检索词为 AI copywriting、social media AI scheduling、AI ads generator 和 AI short video。各取按星标降序排列的前 12 个未归档且非派生仓库，保留至少 1,000 星的项目，另收两个小众样本。</p><p>这里也收录了配套的实验分析、工作流、资源索引及两个已归档仓库。详细方法见随附的《GitHub调研.md》。NOASSERTION 表示接口未识别出明确的标准许可证，商用前请复查各项目条款。</p>']
 }[which];
 $('#popbody').innerHTML='<div class="panelhead"><h3>'+text[0]+'</h3><button class="sq" data-action="close" aria-label="关闭">'+icon('close')+'</button></div><div class="pad">'+text[1]+'</div>';
 $('#popup').showModal();
}
function menu(open){document.body.classList.toggle('menuOpen',open);$('#shade').hidden=!open;}
function navigate(){
 cancelJob();menu(false);search.value='';
 const hash=location.hash.slice(1);
 if(page==='all'||page==='favorites'||Object.hasOwn(groups,page))landing=page;
 page=tools.has(hash)||['studio','repos','favorites'].includes(hash)||Object.hasOwn(groups,hash)?hash:'all';
 current=tools.get(page)||null;runResult=null;
 updateNav();
 if(current)workspace(current);
 else if(page==='studio')studio();
 else if(page==='repos')repos();
 else home();
 window.scrollTo(0,0);
 document.title='造物台 · '+(current?.title||groups[page]||({all:'本地 AI 工具箱',favorites:'我的收藏',studio:'AI 创作室',repos:'GitHub 选集'})[page]);
}
window.addEventListener('hashchange',navigate);
$('#shade').onclick=()=>menu(false);
$('#popup').onclick=e=>{if(e.target===$('#popup'))$('#popup').close();};
document.addEventListener('keydown',e=>{
 if($('#popup').open)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.focus();search.select();}
 if(e.key==='Escape'){menu(false);if(document.activeElement===search){search.value='';search.blur();navigate();}}
 if(e.key==='Enter'&&e.target===search){const a=$('.toolLink');if(a)a.click();}
});
search.oninput=()=>{
 if(current||page==='studio'||page==='repos'){
  cancelJob();history.pushState(null,'','#all');page='all';current=null;updateNav();
 }
 home();window.scrollTo(0,0);
};
document.addEventListener('click',async e=>{
 const nav=e.target.closest('a[href^="#"]');
 if(nav){menu(false);if(nav.hash===location.hash){e.preventDefault();navigate();}}
 const b=e.target.closest('[data-action]'); if(!b)return;
 const a=b.dataset.action,n=Number(b.dataset.n),id=b.dataset.id;
 if(a==='menu')return menu(true);
 if(['help','status','method'].includes(a))return showInfo(a);
 if(a==='close')return $('#popup').close();
 if(a==='favorite'){
   if(likes.has(id))likes.delete(id);else likes.add(id);
   preference('favorites',[...likes]);updateNav();
   if(page==='favorites'&&!search.value)home();else b.outerHTML=favorite(id);return;
 }
 if(a==='clearSearch'){search.value='';home();return;}
 if(a==='grid'||a==='list'){mode=a;preference('layout',mode);home();return;}
 if(a==='groupRepos'){repoGroup=b.dataset.group;repoText='';location.hash='repos';return;}
 if(a==='saveRepos'){
  download('github-20261227.csv',csvFile([['方向','仓库','Star','用途和借鉴','仓库地址','许可证','已归档','时间 UTC'],...filteredRepos().map(x=>[groups[x.group],x.name,x.stars,x.note,x.url,x.license,x.archived?'是':'否',x.at])]),'text/csv;charset=utf-8');return;
 }
 if(a==='example'){
   $('#draft').value=['给第一次在出租屋阳台种菜的人写三条短视频开场白。每条不超过 25 字，语气轻松，用一个具体问题开头。','把这句话改得更简洁自然，只输出改写后的版本。\n在我们购买花盆之前，建议大家首先进行一下阳台可用空间的尺寸测量。','为一款原创的星空迷宫游戏设计一位守门人。写出名字、一个独特习惯和两句给玩家的提示。'][n];
   $('#draft').oninput();return;
 }
 if(a==='stop'){job?.abort();return;}
 if(a==='copyAI')return copyText($('#generated').textContent);
 if(a==='saveAI')return download('AI草稿.txt',$('#generated').textContent);
 if(a==='reviewAI') {
  const draft=$('#generated').textContent;
  if(page==='draft-review'){cancelJob();saved.set(page,{...formValues(),draft});workspace(current);window.scrollTo(0,0);}
  else sendTo('draft-review',{draft});
  return;
 }
 if(a==='direct'||a==='chain'){
  const v=studioDraft.trim().replace(/<\|/g,'〈｜');
  if(!v){toast('请先写下创作要求。');$('#draft').focus();return;}
  if(a==='chain')return writeAI('三角色协作',fixedChain(v),420);
  return writeAI('AI 草稿',[{name:'起草',prompt:()=>v+'\n请用简体中文直接作答，除非要求使用其他语言。'}],550);
 }
 if(!current)return;
 if(a==='upload')return importText(b.dataset.key);
 if(a==='reset'){cancelJob();saved.delete(page);workspace(current);return;}
 if(a==='aiTool'||a==='planRun'){
  const r=runTool();if(!r){$('#error').scrollIntoView({block:'nearest'});return;}
  try{
   if(a==='planRun')return writeAI('多角色交付草稿',taskChain(r.json,$('#context').value));
   const prompt=toolPrompt(current,formValues(),r);
   return writeAI(aiLabels[page],[{name:'起草',prompt:()=>prompt}]);
  }catch(err){toast(err.message);}
  return;
 }
 if(!runResult){toast('请先运行工具。');return;}
 if(a==='next')return sendTo(...links[n].slice(0,2));
 if(a==='copy')return copyText(runResult.text);
 if(a==='txt')return download(page+'.txt',runResult.text);
 if(a==='csv')return download(page+'.csv',csvFile(runResult.csv),'text/csv;charset=utf-8');
 if(a==='json')return download(page+'.json',JSON.stringify(runResult.json,null,2),'application/json');
 if(a==='file'){const f=runResult.files[n];download(f.name,f.content);}
});
for(const i of $$('[data-icon]'))i.outerHTML=icon(i.dataset.icon);
navigate();checkMachine();
