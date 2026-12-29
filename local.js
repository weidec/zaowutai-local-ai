'use strict';
const isLocal = location.protocol==='http:' && location.hostname==='127.0.0.1' && location.port==='19387';
const engineLabels={file:'离线工具版',ready:'本地 AI 就绪',loading:'AI 加载中',off:'AI 未连接'};
let machine=isLocal?'loading':'file', retry, job;
function updateMachine(state) {
  machine=state;
  $('#health').textContent=engineLabels[state];
  $('#engine').dataset.state=state;
  for(const el of $$('[data-health]')) el.textContent=engineLabels[state];
}
async function checkMachine(){
  clearTimeout(retry);
  if(!isLocal) { updateMachine('file');return; }
  try {
    const r=await fetch('/health',{cache:'no-store',signal:AbortSignal.timeout(4500)});
    if(r.ok&&(await r.json()).status==='ok') updateMachine('ready');
    else updateMachine(r.status===503?'loading':'off');
  } catch {if(!job)updateMachine('off');}
  retry=setTimeout(checkMachine,machine==='ready'?45000:machine==='loading'?1700:5500);
}
function shortText(value,n){
 const a=Array.from(String(value??'').replace(/<\|/g,'〈｜').trim().slice(0,2*n+5));
 return a.length>n?a.slice(0,n-1).join('')+'…':a.join('');
}
// Stream only assistant text. Generated text is never interpreted as HTML, script or a tool call.
async function complete(input,signal,onText,budget){
 const response=await fetch('/v1/chat/completions',{
    method:'POST',headers:{'Content-Type':'application/json'},signal,
    body:JSON.stringify({model:'qwen-local',stream:true,messages:[{role:'user',content:input}],
     max_tokens:budget,temperature:0.58,top_p:0.88,repeat_penalty:1.09})
 });
 if(!response.ok)throw new Error(response.status===503?'模型仍在加载，稍后再试。':response.status===400?'输入可能超过上下文容量，请缩短资料后重试。':'本地推理服务暂时不可用，请检查启动窗口。');
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let partial='',out='',finished=false,limit=false;
 while(!finished){
   const buf=await reader.read();
   partial+=decoder.decode(buf.value,{stream:!buf.done});
   const lines=partial.split(/\r?\n/);
   partial=buf.done?'':lines.pop();
   for(const line of lines){
     if(!line.startsWith('data:'))continue;
     const data=line.slice(5).trim();
     if(!data)continue;
     if(data==='[DONE]'){finished=true; break;}
     const parsed=JSON.parse(data);
     if(parsed.error) throw Error('推理服务返回错误，请缩短输入后重试。');
     const piece=parsed.choices?.[0];
     if(piece?.delta?.content){out+=piece.delta.content;onText(out.trimStart());}
     if(piece?.finish_reason==='length')limit=true;
   }
   if(buf.done)break;
 }
 if(!out.trim())throw Error('未收到文本，试试简短具体的要求。');
 return out.trim()+(limit?'\n\n（已达到本次生成长度上限）':'');
}
function cancelJob(){
 if(job){job.abort();job=null;}
}
function markDraftChanged(){
 const box=$('#writer');
 if(!box||box.hidden||box.querySelector('.changedInput'))return;
 const warning=document.createElement('p');
 warning.className='tip changedInput';
 warning.textContent='输入已修改。下方草稿基于修改前的内容，请重新生成以更新。';
 $('#generated').before(warning);
}
function aiBox(){
 return '<section class="panel writer" id="writer" hidden><div class="panelhead"><h3>'+icon('spark')+'<span id="aiTitle">AI 草稿</span></h3><button class="textbtn" data-action="stop">'+icon('stop',15)+'停止</button></div><div class="pad"><div class="small" id="progress" role="status"></div><pre id="generated"></pre><div class="toolbar" id="aiActions" hidden><button class="btn sm" data-action="copyAI">'+icon('copy',16)+'复制</button><button class="btn sm" data-action="saveAI">'+icon('down',16)+'保存 TXT</button><button class="btn sm" data-action="reviewAI">送去校对'+icon('arrow',15)+'</button></div><p class="tip">由本机 Qwen3 0.6B 生成。请对照原始资料核实内容与数字。</p></div></section>';
}
function fixedChain(request){
 return [
  {name:'策划',prompt:()=> '请为下面的写作要求整理两个具体的切入点，每点不超过 35 字。用中文直接回答。\n写作要求：'+request},
  {name:'撰稿',prompt:parts=>'按照写作要求，参考策划建议完成中文初稿。只写成稿，控制在 200 字以内，避免捏造事实。\n要求：'+request+'\n建议：'+shortText(parts.get('策划'),130)},
  {name:'编辑',prompt:parts=>'你是中文编辑，按照最初要求把初稿改得清楚、自然，删除缺乏依据的承诺。直接给出可用的终稿，限 220 字。\n要求：'+request+'\n初稿：'+shortText(parts.get('撰稿'),330)}
 ];
}
function taskChain(plan,brief){
 if(plan.tasks.length>10)throw Error('本机逐项试跑支持最多 10 个任务。请精简任务后再试，完整排程仍可导出。');
 const steps=plan.tasks.map(t=>({
  name:t.name,title:t.role+' · '+t.name,
  prompt:parts=>{
   const upstream=t.needs.map(n=>shortText(n,20)+' → '+shortText(parts.get(n),Math.max(40,Math.floor(330/t.needs.length))));
   return '你是'+shortText(t.role,32)+'。本次只写「'+shortText(t.name,42)+'」的交付草稿。\n共同目标：'+shortText(plan.goal,85)+'\n已知资料：'+(shortText(brief,240)||'未提供')+'\n前序草稿：'+(upstream.join('\n')||'无')+'\n要求：'+shortText(t.output,135)+'\n用中文，限 150 字。缺少事实、原话或出处时标为待补充。不要编造数据或声称已执行外部操作。';
  }
 }));
 return steps;
}
async function writeAI(title,steps,budget=330){
 if(machine!=='ready'){showInfo('status');return;}
 if(job){toast('请等待当前生成完成，或先停止生成。');return;}
 const controller=job=new AbortController();
 const box=$('#writer'),output=$('#generated'), status=$('#progress'),actions=$('#aiActions'),stop=box.querySelector('[data-action="stop"]');
 box.querySelector('.changedInput')?.remove();
 box.hidden=false;
 $('#aiTitle').textContent=title;
 output.textContent='';actions.hidden=true;stop.hidden=false;
 const parts=new Map();
 let full='',clock=0;
 if(box.getBoundingClientRect().bottom>innerHeight||box.getBoundingClientRect().top<65)box.scrollIntoView({behavior:'smooth',block:'start'});
 const buttons=$$('[data-generate]');
 buttons.forEach(b=>b.disabled=true);
 try{
  for(const [i,step] of steps.entries()){
   const prompt=step.prompt(parts);
   const header=steps.length===1?'':'【'+(i+1)+' / '+steps.length+'】'+(step.title||step.name)+'\n';
   const prefix=full+header;
   output.textContent=prefix;
   const start=Date.now();
   const tick=()=>{status.textContent='本机正在生成'+(steps.length===1?'':' · '+step.name+' ('+(i+1)+'/'+steps.length+')')+'　'+Math.floor((Date.now()-start)/1000)+' 秒';};
   tick();clock=setInterval(tick,1000);
   const text=await complete(prompt,controller.signal,s=>{output.textContent=prefix+s;},budget);
   clearInterval(clock);parts.set(step.name,text);
   full=prefix+text+'\n\n';output.textContent=full.trimEnd();
  }
  status.textContent=steps.length>1?'已按顺序生成 '+steps.length+' 份草稿。':'草稿已生成';
 }catch(err){
  status.textContent=controller.signal.aborted?'已停止生成，已收到的文字保留在下方。':(err instanceof TypeError?'与本地模型的连接中断，请检查启动窗口。':err.message);
  if(!controller.signal.aborted)checkMachine();
 }finally{
  clearInterval(clock); if(job===controller) job=null;
  buttons.forEach(b=>b.disabled=false);
  stop.hidden=true;actions.hidden=!output.textContent.trim();
 }
}
