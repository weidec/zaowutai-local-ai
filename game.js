(() => {
  'use strict';
  const add = t => registerTool({...t, category:'game'});
  const num = (key,label,value,min,max) => ({key,label,value:String(value),min,max,type:'number'});
  const seedField = {key:'seed',label:'随机种子（相同设置与种子可复现）',type:'text',value:'木星花园-17'};
  function seedInput(value) {
    const seed = String(value ?? '').trim();
    if (!seed || seed.length > 160) throw new Error('请填写不超过 160 个字符的随机种子。');
    return seed;
  }
  function int(raw,label,min,max) {
    const s = String(raw ?? '').trim();
    if (!/^\d+$/.test(s) || !Number.isSafeInteger(+s) || +s < min || +s > max) {
      throw new Error(label + '请填写 ' + min + ' 至 ' + max + ' 的整数。');
    }
    return +s;
  }
  function randomFrom(seed) {
    let a = 2166136261;
    for (const c of String(seed)) a = Math.imul(a ^ c.codePointAt(0), 16777619);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let x = Math.imul(a ^ a >>> 15, 1 | a);
      x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }
  const safeObject = data => JSON.stringify(data).replace(/</g,'\\u003c');

  // Each cell stores the open edges as a four-bit mask (north, east, south, west).
  function carve(width,height,count,seed) {
    const rnd = randomFrom(seed);
    const size = width * height, edges = Array(size).fill(0);
    const offsets = [-width,1,width,-1];
    const stack = [0], depth = [0];
    let goal = 0;
    while (stack.length) {
      const i = stack[stack.length - 1], x = i % width, y = Math.floor(i / width);
      const options = [y > 0,x < width - 1,y < height - 1,x > 0];
      const valid = [];
      for (let d=0; d<4; d++) {
        if (options[d] && depth[i + offsets[d]] === undefined) valid.push(d);
      }
      if (!valid.length) { stack.pop(); continue; }
      const d = valid[Math.floor(rnd() * valid.length)];
      const j = i + offsets[d];
      edges[i] |= (1 << d);
      edges[j] |= (1 << ((d + 2) % 4));
      stack.push(j);
      depth[j] = depth[i] + 1;
      if (depth[j] > depth[goal]) goal = j;
    }
    // Keep collectibles separated. Prefer a branch when it is far from the other lights.
    const lights = [], nearest = [...depth];
    let from = goal;
    while (lights.length < count) {
      const dist = Array(size).fill(-1), q = [from];
      dist[from] = 0;
      for (const i of q) {
        for (let d=0; d<4; d++) {
          const j = i + offsets[d];
          if ((edges[i] & (1 << d)) && dist[j] < 0) {
            q.push(j); dist[j] = dist[i] + 1;
          }
        }
      }
      for (let i=0; i<size; i++) nearest[i] = Math.min(nearest[i],dist[i]);
      from = nearest.indexOf(Math.max(...nearest));
      lights.push(from);
    }
    return {width,height,seed,edges,start:0,goal,lights};
  }

  // Breadth-first search over both position and collected lights gives the true shortest trip.
  function solveMaze(level,origin,remaining) {
    const {edges,width,goal} = level, size = edges.length;
    const offsets = [-width,1,width,-1];
    const bit = new Uint8Array(size);
    remaining.forEach((cell,i) => { bit[cell] = 1 << i; });
    const states = size * (1 << remaining.length);
    const end = states - size + goal;
    const prev = new Int32Array(states).fill(-1), queue = [origin];
    prev[origin] = origin;
    for (const id of queue) {
      if (id === end) break;
      const cell = id % size, mask = Math.floor(id / size);
      for (let d=0; d<4; d++) {
        if (!(edges[cell] & (1 << d))) continue;
        const next = cell + offsets[d];
        const key = (mask | bit[next]) * size + next;
        if (prev[key] === -1) { prev[key] = id; queue.push(key); }
      }
    }
    if (prev[end] === -1) throw new Error('关卡无法通关，请尝试其他种子。');
    const path = [];
    for (let i=end; i !== origin; i = prev[i]) path.push(i % size);
    return path.reverse();
  }

  // Self contained: this function is also included in the portable offline game.
  function mountMaze(host,level,standalone) {
    const {width:w,height:h,start,goal,lights,edges,optimum} = level;
    function make(tag,parent,txt) {
      const el = document.createElement(tag);
      if (txt !== undefined) el.textContent = txt;
      parent.appendChild(el);
      return el;
    }
    host.replaceChildren();
    const shell = make('section',host);
    shell.className = 'firefly-maze';
    shell.tabIndex = 0;
    shell.setAttribute('aria-label','萤光归途迷宫。使用方向键移动，收集星光后抵达拱门。');
    make('style',shell,[
      '.firefly-maze{box-sizing:border-box;display:block;margin:0 auto;max-width:760px;width:100%;padding:clamp(10px,3%,22px);background:#0c2230;color:#d9f6e7;font:14px/1.45 system-ui,sans-serif;border-radius:18px;outline-offset:3px}',
      '.firefly-maze:focus-visible{outline:3px solid #6bb5ac}',
      '.firefly-maze .fg-head,.firefly-maze .fg-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.firefly-maze .fg-head{padding:0 0 10px}.firefly-maze .fg-head strong{font-size:18px;color:#fff0ae;letter-spacing:2px}',
      '.firefly-maze .fg-head span{color:#c6ede6;font-size:13px;white-space:pre;font-variant-numeric:tabular-nums}',
      '.firefly-maze canvas{display:block;box-sizing:border-box;max-width:100%;margin:0 auto;touch-action:none;border:0;border-radius:10px;background:#102f39;height:auto}',
      '.firefly-maze .fg-status{margin:9px 0 12px;color:#b2dbd7;font-size:13px}',
      '.firefly-maze .fg-bar{flex-wrap:nowrap;justify-content:center;gap:10px}',
      '.firefly-maze .fg-pad{display:grid;grid-template-columns:repeat(3,42px);gap:4px}',
      '.firefly-maze button{display:block;min-width:0;border:1px solid #437075;background:#1a4650;color:#e9fff8;cursor:pointer;font:600 14px/1.2 system-ui,sans-serif;border-radius:9px;touch-action:manipulation;padding:8px;min-height:36px;box-shadow:none;margin:0;white-space:nowrap}',
      '.firefly-maze .fg-pad button{font-size:19px;padding:6px;width:42px;height:38px}',
      '.firefly-maze button:hover,.firefly-maze button:focus-visible{background:#376763;color:white;outline-color:#ffe293}',
      '.firefly-maze button:disabled{opacity:.45;cursor:default}',
      '@media(max-width:430px){.firefly-maze .fg-bar{gap:6px}.firefly-maze .fg-pad{grid-template-columns:repeat(3,34px)}.firefly-maze .fg-pad button{width:34px}.firefly-maze button{padding:6px}}'
    ].join('\n'));
    const head = make('div',shell); head.className = 'fg-head';
    make('strong',head,'萤光归途');
    const score = make('span',head);
    const canvas = make('canvas',shell);
    const unit = 42, pad = 12;
    const bw = w * unit + pad * 2, bh = h * unit + pad * 2;
    canvas.width = bw * 2; canvas.height = bh * 2;
    canvas.style.width = 'min(100%, ' + Math.round(bw / bh * (standalone ? 59 : 49)) + 'vh)';
    canvas.setAttribute('aria-label','白色萤火虫是玩家，金色星光可收集，拱门为出口。');
    const ctx = canvas.getContext('2d');
    ctx.scale(2,2);
    const status = make('div',shell); status.className = 'fg-status'; status.setAttribute('aria-live','polite');
    const bar = make('div',shell); bar.className = 'fg-bar';
    function button(parent,text,action) {
      const el = make('button',parent,text); el.type = 'button';
      el.addEventListener('click',action);
      return el;
    }
    let at, left, steps, trail, hint, won;
    const hintBtn = button(bar,'提示',() => {
      if (won) return;
      hint = solveMaze(level,at,[...left]).slice(0,5);
      draw();
      status.textContent = '沿虚线前进，最短路线的前 ' + hint.length + ' 步已标出。';
    });
    const padEl = make('div',bar); padEl.className = 'fg-pad';
    const arrows = ['↑','→','↓','←'].map((icon,d) => {
      const el = button(padEl,icon,() => move(d));
      el.setAttribute('aria-label','向' + ['上','右','下','左'][d] + '移动');
      el.style.gridArea = ['1/2','2/3','2/2','2/1'][d];
      return el;
    });
    button(bar,'重玩',reset);
    const xy = i => [pad + (i % w + .5) * unit,pad + (Math.floor(i/w) + .5) * unit];
    function disc(x,y,r,color) {
      ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fill();
    }
    function draw() {
      const gradient = ctx.createLinearGradient(0,0,bw,bh);
      gradient.addColorStop(0,'#143c45'); gradient.addColorStop(1,'#101d32');
      ctx.fillStyle=gradient; ctx.fillRect(0,0,bw,bh);
      ctx.beginPath();
      for (let i=0; i<edges.length; i++) {
        const [cx,cy] = xy(i), x = cx-unit/2, y = cy-unit/2;
        if (!(edges[i]&1)) {ctx.moveTo(x,y);ctx.lineTo(x+unit,y);}
        if (!(edges[i]&8)) {ctx.moveTo(x,y);ctx.lineTo(x,y+unit);}
        if (i%w===w-1) {ctx.moveTo(x+unit,y);ctx.lineTo(x+unit,y+unit);}
        if (i>=edges.length-w) {ctx.moveTo(x,y+unit);ctx.lineTo(x+unit,y+unit);}
      }
      ctx.lineCap='round';
      ctx.lineWidth=7;ctx.strokeStyle='#0c202a';ctx.stroke();
      ctx.lineWidth=4;ctx.strokeStyle='#568f92';ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#82b3aa';ctx.stroke();
      for (const i of trail) disc(...xy(i),3,'#70b2b0');
      if (hint.length) {
        ctx.beginPath();ctx.moveTo(...xy(at));
        for (const i of hint) ctx.lineTo(...xy(i));
        ctx.setLineDash([5,7]);ctx.strokeStyle='#fff2bd';ctx.lineWidth=3;ctx.stroke();ctx.setLineDash([]);
      }
      const [gx,gy] = xy(goal);
      ctx.beginPath();ctx.moveTo(gx-11,gy+13);ctx.arc(gx,gy,11,Math.PI,2*Math.PI);ctx.lineTo(gx+11,gy+13);
      ctx.closePath(); ctx.fillStyle=left.size ? '#75473a' : '#38b895';ctx.fill();
      ctx.lineWidth=3;ctx.strokeStyle=left.size ? '#ffa96f' : '#97ffcd';ctx.stroke();
      if (left.size) disc(gx,gy+2,3,'#ffd2a3');
      for (const light of left) {
        const [x,y] = xy(light);
        ctx.save();ctx.translate(x,y);ctx.shadowBlur=19;ctx.shadowColor='#ffd064';
        ctx.beginPath();
        for (let k=0; k<8; k++) {
          const a=k*Math.PI/4, r=k%2 ? 5:14;
          ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
        }
        ctx.fillStyle='#ffcf58';ctx.fill();disc(0,0,3,'#fffde8');ctx.restore();
      }
      const [x,y] = xy(at);
      ctx.save();ctx.shadowColor='#62ffe4';ctx.shadowBlur=22;
      disc(x-8,y-5,6,'#b5eddb');disc(x+8,y-5,6,'#b5eddb');disc(x,y,10,'#f9ffdd');
      ctx.restore();disc(x-3,y-2,1.8,'#13434a');disc(x+3,y-2,1.8,'#13434a');
      score.textContent = '星光 ' + (lights.length-left.size) + '/' + lights.length + '   步数 ' + steps;
      status.textContent = won
        ? '已归巢！用了 ' + steps + ' 步，' + (steps===optimum ? '达成最短路线。' : '比最短路线多 ' + (steps-optimum) + ' 步。')
        : left.size ? (at === goal ? '还有 ' + left.size + ' 颗星光，拱门暂未开启。' : '收集金色星光后抵达拱门。点击方向键、滑动或用键盘移动。')
        : '拱门已开启！走到绿色拱门即可归巢。';
      hintBtn.disabled = won;
      arrows.forEach(b => {b.disabled=won;});
    }
    function reset() {
      at=start;left=new Set(lights);steps=0;hint=[];trail=new Set();won=false;draw();
    }
    function move(d) {
      if (won || !(edges[at] & (1<<d))) return;
      trail.add(at);
      at += [-w,1,w,-1][d]; steps++;
      left.delete(at);
      hint = at===hint[0] ? hint.slice(1) : [];
      won = at===goal && left.size===0;
      draw();
    }
    const keys = ['arrowup','arrowright','arrowdown','arrowleft','w','d','s','a'];
    shell.addEventListener('keydown',event => {
      if(event.ctrlKey || event.metaKey || event.altKey) return;
      const pos=keys.indexOf(event.key.toLowerCase());
      if(pos<0) return;
      event.preventDefault();event.stopPropagation();move(pos%4);
    });
    let touch;
    canvas.addEventListener('pointerdown',event => {
      shell.focus({preventScroll:true});
      touch=[event.clientX,event.clientY];
      if(canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointercancel',() => {touch=null;});
    canvas.addEventListener('pointerup',event => {
      if(!touch) return;
      const dx=event.clientX-touch[0],dy=event.clientY-touch[1]; touch=null;
      if(Math.max(Math.abs(dx),Math.abs(dy))<12) return;
      move(Math.abs(dx)>Math.abs(dy) ? (dx>0 ? 1:3) : (dy>0 ? 2:0));
    });
    reset();
    if (standalone) shell.focus({preventScroll:true});
  }

  add({
    id:'maze-game', title:'萤光归途 · 迷宫生成器',
    desc:'生成能直接试玩的寻路关卡，收集星光开启拱门。可导出独立 HTML 小游戏。',
    fields:[
      {...seedField},num('width','迷宫列数',13,5,28),num('height','迷宫行数',9,5,22),
      num('lights','需要收集的星光数',3,0,6)
    ],
    run(v) {
      const w = int(v.width,'列数',5,28), h = int(v.height,'行数',5,22);
      const n = int(v.lights,'星光数量',0,6);
      const level = carve(w,h,n,seedInput(v.seed));
      level.optimum = solveMaze(level,level.start,level.lights).length;
      const html = [
        '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1">',
        '<title>萤光归途</title>',
        '<style>body{margin:0;background:#071720;min-height:100vh;display:grid;place-items:center}main{width:min(94vw,730px);margin:20px auto}</style>',
        '</head><body><main id="game"></main><script>',
        "'use strict';", solveMaze.toString(), mountMaze.toString(),
        "mountMaze(document.getElementById('game')," + safeObject(level) + ',true);',
        '<' + '/script></body></html>'
      ].join('\n');
      return {
        text: [
          '萤光归途  /  ' + w + ' × ' + h + ' 格  /  ' + n + ' 颗星光',
          '已验证可通关，最少需要 ' + level.optimum + ' 步。种子为「' + level.seed + '」。',
          '白色萤火虫从左上角出发。' + (n ? '拾取全部金色星光后，走入变绿的拱门。' : '直接走进绿色拱门即可过关。') +
            '点击迷宫后可用方向键、WASD 或滑动操作。提示会标出接下来最多 5 步的最短路线。',
          '下载 firefly.html 后用浏览器打开即可离线玩。关卡 JSON 用从 0 开始的行优先编号，edges 中的 1、2、4、8 分别表示向上、右、下、左的通路，可相加。'
        ].join('\n\n'),
        json:level,files:[{name:'firefly.html',content:html}],
        preview(host) { mountMaze(host,level,false); }
      };
    }
  });
  function svgNode(parent, tag, attrs, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
    if (text !== undefined) node.textContent = String(text);
    parent.appendChild(node);
    return node;
  }
  function plot(host,height,label) {
    host.replaceChildren();
    const svg = svgNode(host,'svg',{viewBox:'0 0 540 '+height,role:'img','aria-label':label});
    Object.assign(svg.style,{display:'block',width:'100%',height:'auto',maxWidth:'740px',margin:'0 auto',fontFamily:'system-ui,sans-serif'});
    svgNode(svg,'rect',{x:0,y:0,width:540,height,rx:16,fill:'#102932'});
    return svg;
  }
  const caption = (svg,x,y,s,color='#c4dfde',size=14,anchor='start') =>
    svgNode(svg,'text',{x,y,fill:color,'font-size':size,'text-anchor':anchor},s);
  const fmt = value => Number(value.toFixed(2)).toLocaleString('zh-CN');
  const percent = p => (p && p < .000001 ? '<0.0001' : Number((p*100).toFixed(4))) + '%';
  function tableRows(source) {
    const input = String(source ?? '').trim();
    if (input.length > 10000) throw new Error('掉落表过长，请控制在 1 万个字符以内。');
    const rows = input.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (rows.length < 2 || rows.length > 40) throw new Error('请填写 2 至 40 种物品，每行一项。');
    const names = new Set();
    return rows.map((line,i) => {
      const parts = line.split(/[|｜]/).map(s => s.trim());
      if (parts.length !== 2 || !parts[0] || parts[0].length > 60) throw new Error('第 ' + (i+1) + ' 项应为「物品 | 权重」，名称最长 60 个字符。');
      if (names.has(parts[0])) throw new Error('物品名称重复「' + parts[0] + '」。');
      names.add(parts[0]);
      return {item:parts[0],weight:int(parts[1],'第 ' + (i+1) + ' 项权重',1,1000000)};
    });
  }
  add({
    id:'loot-lab',title:'掉落概率模拟',
    desc:'给掉落表加上保底规则，对照理论期望和实际模拟次数，检查稀有物品的产出。',
    fields:[
      {key:'items',label:'掉落表，每行 物品 | 正整数权重，第一项为目标物品',type:'textarea',
        value:'星辉图纸 | 2\n月光碎片 | 18\n墨晶 | 30\n木材 | 50'},
      num('pity','第几次必得首项（0 表示无保底）',50,0,1000000),
      num('draws','连续掉落次数',10000,1,1000000),
      {...seedField}
    ],
    run(v) {
      const table = tableRows(v.items), seed=seedInput(v.seed);
      const draws = int(v.draws,'掉落次数',1,1000000), pity=int(v.pity,'保底次数',0,1000000);
      const total=table.reduce((sum,r)=>sum+r.weight,0), target = table[0].item;
      const p = table[0].weight / total;
      const qLog = Math.log1p(-p);
      const firstHitChance = pity && draws >= pity ? 1 : -Math.expm1(draws * qLog);
      const wait = pity ? -Math.expm1(pity * qLog) / p : 1 / p;
      // A force at t requires an initial state (or a hit at t-N), then N-1 misses.
      // The marginal hit rate u[t] = p + (1-p)^N * u[t-N]. The ring stores u[t-N].
      let expectedTarget = draws * p;
      if (pity && pity <= draws) {
        if (pity === 1) expectedTarget = draws;
        else {
          const history = new Float64Array(pity).fill(p);
          history[0] = 1;
          const factor = Math.exp(pity*qLog);
          for (let t=pity; t<=draws; t++) {
            const i = t % pity, extra = factor * history[i];
            expectedTarget += extra;
            history[i] = p + extra;
          }
        }
      }
      const rng=randomFrom(seed);
      let streak=0, forced=0, longest=0, first=null;
      const counts = Array(table.length).fill(0);
      for (let i=1; i<=draws; i++) {
        let index=0;
        if (pity && streak === pity-1) forced++;
        else {
          let draw=rng()*total;
          while (index<table.length-1 && draw>=table[index].weight) {
            draw -= table[index].weight; index++;
          }
        }
        counts[index]++;
        if (index===0) {
          if (first===null) first=i;
          streak=0;
        } else {streak++;longest=Math.max(longest,streak);}
      }
      const results=table.map(({item,weight},i) => ({
        item,weight,baseProbability:weight/total,
        expectedCount:i===0 ? expectedTarget : (draws-expectedTarget)*weight/(total-table[0].weight),
        observedCount:counts[i],observedShare:counts[i]/draws
      }));
      return {
        text:[
          '目标物品「' + target + '」 · 连续掉落 ' + fmt(draws) + ' 次',
          '初始概率 ' + percent(p) + '，从零计数到首次获得平均需要 ' + fmt(wait) + ' 次。\n本轮至少获得一次的概率为 ' + percent(firstHitChance) + '。' +
            (first===null ? '模拟中未获得。' : '本次模拟在第 ' + first + ' 次首次获得。'),
          '模拟共获得 ' + counts[0] + ' 次目标物品，触发保底 ' + forced + ' 次，最长连续未获得 ' + longest + ' 次。',
          results.map(r=>r.item+' · 期望 '+fmt(r.expectedCount)+' 次，模拟 '+fmt(r.observedCount)+' 次（'+percent(r.observedShare)+'）').join('\n'),
          '每次只掉落一种物品，正常掉落概率按权重归一。' +
            (pity ? '计数从零开始，每次掉落后若仍未获得目标物品，则计数加一。第 ' + pity + ' 次强制掉落目标，任何命中都会重置计数。' : '未启用保底。') +
            '期望值按本轮总次数计算，模拟结果会随种子变化。'
        ].join('\n\n'),
        json:{seed,draws,pity,target,results,meanDrawsToFirst:wait,firstHitChance,first,forced,longest},
        csv:[['物品','权重','初始概率','期望次数','模拟次数','模拟占比'],...results.map(r=>[r.item,r.weight,r.baseProbability,r.expectedCount,r.observedCount,r.observedShare])],
        files:[{name:'drops.json',content:JSON.stringify({items:table,guaranteedItem:target,guaranteeAt:pity,resetOnHit:true},null,2)}],
        preview(host) {
          const svg = plot(host,64+results.length*51,'掉落次数对比。浅绿为理论值，金色为模拟值。');
          caption(svg,20,30,'期望次数','#8fe2c6',15);caption(svg,115,30,'模拟次数','#ffd27b',15);
          caption(svg,520,30,'共 '+fmt(draws)+' 次','#dcefeb',14,'end');
          const max=Math.max(...results.map(r=>Math.max(r.expectedCount,r.observedCount)));
          results.forEach((r,i)=>{
            const y=49+51*i, letters=Array.from(r.item);
            const label=caption(svg,20,y+18,letters.length>7 ? letters.slice(0,6).join('')+'…' : r.item);
            svgNode(label,'title',{},r.item);
            [r.expectedCount,r.observedCount].forEach((value,k)=>{
              const color=k?'#ffd27b':'#8fe2c6';
              svgNode(svg,'rect',{x:134,y:y+16*k,width:290*value/max,height:9,rx:3,fill:color});
              caption(svg,520,y+10+16*k,fmt(value),color,13,'end');
            });
          });
        }
      };
    }
  });

  function timeLabel(minutes) {
    const rounded = Math.round(minutes);
    return rounded>=60 ? Math.floor(rounded/60)+' 小时'+(rounded%60 ? ' '+(rounded%60)+' 分钟' : '') : fmt(minutes)+' 分钟';
  }
  add({
    id:'level-curve',title:'角色升级曲线',
    desc:'设定首尾两次升级的耗时和经验获取速度，生成每级经验表与可复用的查询函数。',
    fields:[
      num('cap','最高等级',30,3,500),
      num('first','1 级升到 2 级的分钟数',3,1,10000),
      num('last','最后一次升级的分钟数',42,1,10000),
      num('rate','每分钟平均获得经验',120,1,1000000),
      {key:'shape',label:'每级所需时间的变化方式',type:'select',options:['线性增长','前缓后快（二次）','固定比例（指数）','前快后缓（平方根）'],value:'前缓后快（二次）'}
    ],
    run(v) {
      const cap=int(v.cap,'等级上限',3,500), first=int(v.first,'首次升级耗时',1,10000),
        last=int(v.last,'最后升级耗时',1,10000), rate=int(v.rate,'经验获取速度',1,1000000);
      if(last<first) throw new Error('最后一次升级的分钟数应大于或等于第一次。');
      const shapes = new Map([
        ['线性增长',x=>first+(last-first)*x],
        ['前缓后快（二次）',x=>first+(last-first)*x*x],
        ['固定比例（指数）',x=>first*Math.pow(last/first,x)],
        ['前快后缓（平方根）',x=>first+(last-first)*Math.sqrt(x)]
      ]);
      const shape=shapes.get(v.shape);
      if (!shape) throw new Error('请选择有效的曲线类型。');
      let total=0;
      const levels=[];
      for (let level=1;level<=cap;level++) {
        const nextXP=level===cap ? 0 : Math.round(rate*shape((level-1)/(cap-2)));
        levels.push({level,totalXP:total,nextXP,minutesToNext:nextXP/rate,elapsedMinutes:total/rate});
        total+=nextXP;
      }
      const half=levels.find(r=>r.totalXP >= total/2);
      const milestones=levels.filter(r => cap<=12 || r.level===1 || r.level===cap || r.level===half.level || r.level%Math.ceil(cap/8)===0);
      const script=[
        '// Zero-based array of minimum XP thresholds. Index 0 corresponds to level 1.',
        'export const thresholds = Object.freeze('+JSON.stringify(levels.map(r=>r.totalXP))+');',
        'export function levelAt(xp) {',
        "  if (!Number.isFinite(xp) || xp < 0) throw new RangeError('xp must be non-negative and finite');",
        '  let lo=0, hi=thresholds.length;',
        '  while (lo<hi) {',
        '    const mid=Math.floor((lo+hi)/2);',
        '    if (xp>=thresholds[mid]) lo=mid+1; else hi=mid;',
        '  }',
        '  return lo;',
        '}'
      ].join('\n');
      return {
        text:[
          '1 级 → ' + cap + ' 级 · ' + v.shape,
          '满级共需 ' + fmt(total) + ' 经验，按每分钟 ' + fmt(rate) + ' 经验估算，耗时约 ' + timeLabel(total/rate) + '。升到 ' + half.level + ' 级时，累计经验首次达到满级需求的一半以上。',
          milestones.map(r=>'Lv.'+r.level+' ｜ 累计 '+fmt(r.totalXP)+' 经验 ｜ '+(r.nextXP ? '下一级需 '+fmt(r.nextXP)+' 经验' : '满级')).join('\n'),
          '以 1 级、0 经验为起点。每次升级的经验需求四舍五入到整数，累计耗时按固定经验获取速度推算。完整数值见 CSV 或 JSON。下载 levels.mjs 后，可在 JavaScript 项目里调用 levelAt(累计经验) 查询当前等级。'
        ].join('\n\n'),
        json:{cap,shape:v.shape,rate,totalXP:total,totalMinutes:total/rate,levels},
        csv:[['等级','到达本级累计经验','升下一级所需经验','升下一级分钟','到达本级累计分钟'],...levels.map(r=>[r.level,r.totalXP,r.nextXP,r.minutesToNext,r.elapsedMinutes])],
        files:[{name:'levels.mjs',content:script}],
        preview(host) {
          const svg=plot(host,260,'角色升级耗时曲线，横轴为当前等级，纵轴为升下一级的分钟数。');
          caption(svg,22,30,'每次升级耗时（分钟）','#defff6',15);
          caption(svg,519,30,'满级约 '+timeLabel(total/rate),'#ffd27b',14,'end');
          const x=i=>68+i/(cap-2)*440,y=t=>210-150*t/last;
          for(let k=0;k<=3;k++) {
            const minutes=last*k/3;
            svgNode(svg,'line',{x1:68,x2:508,y1:y(minutes),y2:y(minutes),stroke:'#365056','stroke-width':1});
            caption(svg,58,y(minutes)+4,fmt(minutes),'#acc9c7',12,'end');
          }
          const points=levels.slice(0,-1).map((r,i)=>x(i)+','+y(r.minutesToNext)).join(' ');
          svgNode(svg,'polygon',{points:'68,210 '+points+' 508,210',fill:'#8fe2c6',opacity:.12});
          svgNode(svg,'polyline',{points,stroke:'#8fe2c6',fill:'none','stroke-linejoin':'round','stroke-width':3});
          for(const i of new Set([0,Math.round((cap-2)/2),cap-2])) {
            const r=levels[i];
            const dot=svgNode(svg,'circle',{cx:x(i),cy:y(r.minutesToNext),r:5,fill:'#ffd27b'});
            svgNode(dot,'title',{},'Lv.'+r.level+' → '+(r.level+1)+' 需 '+fmt(r.minutesToNext)+' 分钟');
            caption(svg,x(i),238,'Lv.'+r.level,'#dcefeb',13,'middle');
          }
        }
      };
    }
  });
})();
