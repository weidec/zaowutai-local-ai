(() => {
  'use strict';
  const number = (key,label,value,min,max) => ({key,label,value:String(value),min,max,type:'number'});
  const select = (key,label,options) => ({key,label,type:'select',options,value:options[0]});
  const fail = message => { throw new Error(message); };
  const numberText = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/;
  function read(v, name, min, max, integer = false) {
    const raw = String(v ?? '').trim(), n = Number(raw);
    if (!numberText.test(raw) || !Number.isFinite(n) || n < min || n > max || integer && !Number.isInteger(n)) {
      fail(name + '请输入 ' + min + ' 至 ' + max + ' 之间的' + (integer ? '整数。' : '数值。'));
    }
    return n;
  }
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm = v => Math.hypot(v[0],v[1],v[2]);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit = v => {const n = norm(v) || 1; return v.map(c=>c/n);};
  const round = n => +n.toFixed(7);
  const fmt = n => Number(n.toPrecision(6)).toString();
  const clamp = (v,low,high) => Math.max(low, Math.min(high,v));
  const mix = (a,b,f) => a.map((x,i)=>x+(b[i]-x)*f);
  function bounds(V) {
    const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity];
    for (const p of V) for (let i=0;i<3;i++) {
      lo[i] = Math.min(lo[i],p[i]); hi[i] = Math.max(hi[i],p[i]);
    }
    return { min:lo, max:hi, center:mix(lo,hi,.5), size:sub(hi,lo) };
  }
  function metrics(V,F) {
    const box = bounds(V), origin = box.center;
    let area = 0, signedVolume = 0;
    for (const [i,j,k] of F) {
      const n = cross(sub(V[j],V[i]),sub(V[k],V[i]));
      area += norm(n)*.5;
      signedVolume += dot(sub(V[i],origin),n)/6;
    }
    return { vertices:V.length, triangles:F.length, box, area, signedVolume };
  }
  function modelFiles(V,F,name) {
    const obj = ['# Y up, right-handed', 'o '+name];
    V.forEach(p=>obj.push('v '+p.join(' ')));
    const stl = ['solid '+name];
    // Rotate by 90 degrees around X. STL is Z-up and winding is preserved.
    const writePoint = ([x,y,z]) => [x,-z,y].join(' ');
    const positions = V.map(p=>'   vertex '+writePoint(p));
    for (const [i,j,k] of F) {
      obj.push('f '+(i+1)+' '+(j+1)+' '+(k+1));
      const normal = unit(cross(sub(V[j],V[i]),sub(V[k],V[i]))).map(round);
      stl.push(' facet normal '+writePoint(normal),'  outer loop',positions[i],positions[j],positions[k],'  endloop',' endfacet');
    }
    stl.push('endsolid '+name);
    return [{name:name+'.obj',content:obj.join('\n')+'\n'}, {name:name+'.stl',content:stl.join('\n')+'\n'}];
  }
  // Static renders are event-driven. No background timers or listeners on window.
  function preview(V,F,paint,mode) {
    return container => {
      const make = (tag,parent,css,label) => {
        const el = document.createElement(tag);
        el.style.cssText = css;
        if (label) el.textContent = label;
        parent.appendChild(el);
        return el;
      };
      const wrapper = make('div',container,'width:100%;min-width:0;overflow:hidden;border-radius:14px;background:#13232a;color:#edf7f4;font:13px/1.55 system-ui,sans-serif');
      const canvas = make('canvas',wrapper,'display:block;width:100%;height:auto;max-height:460px;aspect-ratio:1.65;object-fit:contain;cursor:grab;touch-action:none;outline-offset:-3px;');
      canvas.width=1188; canvas.height=720; canvas.tabIndex=0;
      canvas.setAttribute('aria-label','模型预览。拖动或使用方向键旋转，按加减号缩放，按 0 复位。');
      const ctx = canvas.getContext('2d');
      if (!ctx) {make('p',wrapper,'padding:8px','当前浏览器未启用画布，仍可查看数据报告。'); return;}
      const bar = make('div',wrapper,'display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 12px;background:#1c3239');
      make('span',bar,'margin-right:auto;font-size:12px;color:#c7dcdf','拖动旋转 · 滚轮缩放');
      const B = bounds(V), W = canvas.width, H = canvas.height;
      const radius = V.reduce((r,p)=>Math.max(r,norm(sub(p,B.center))),0) || 1;
      const points = V.map(p=>sub(p,B.center).map(x=>x/radius));
      const geo = F.map(([a,b,c],i)=>({
        a,b,c,depth:0,base:paint(i),
        n:unit(cross(sub(points[b],points[a]),sub(points[c],points[a])))
      }));
      let yaw, pitch, zoom, wire = mode === 'inspect', pointer=null, frame=null;
      const reset = () => { yaw = -.67; pitch = mode === 'terrain' ? .64 : .34; zoom = mode==='terrain' ? 1.22 : 1.0; };
      reset();
      function draw() {
        frame=null;
        const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
        const transform = ([x,y,z]) => {
          const rz = x*sy + z*cy;
          return [x*cy-z*sy, y*cp-rz*sp, y*sp+rz*cp];
        };
        const scale=H*.435*zoom, midX=W/2, midY=H*.49;
        const project = p => {
          const [x,y,z] = transform(p);
          return [midX+x*scale,midY-y*scale,z];
        };
        const gradient = ctx.createLinearGradient(0,0,0,H);
        gradient.addColorStop(0,'#172b33'); gradient.addColorStop(1,'#0c1a22');
        ctx.fillStyle=gradient; ctx.fillRect(0,0,W,H);
        function line(a,b,color,width) {
          ctx.strokeStyle=color; ctx.lineWidth=width;
          ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
        }
        if (pitch > 0) {
          const y = (B.min[1]-B.center[1])/radius;
          for (let i=-10;i<=10;i++) {
            const d = i*.16;
            line(project([d,y,-1.6]),project([d,y,1.6]),'#24414a',1);
            line(project([-1.6,y,d]),project([1.6,y,d]),'#24414a',1);
          }
        }
        const screen = points.map(project);
        for (const f of geo) f.depth = screen[f.a][2]+screen[f.b][2]+screen[f.c][2];
        geo.sort((a,b)=>a.depth-b.depth);
        ctx.lineJoin='round';
        for (const f of geo) {
          const a = screen[f.a], b = screen[f.b], c = screen[f.c];
          const [nx,ny,nz] = transform(f.n);
          // Generated solids have outward normals; inspectors may contain open surfaces.
          if (mode!=='inspect' && nz<=0) continue;
          const shade = .55+.47*Math.max(0,(-.46*nx+.76*ny+.46*nz)*(nz<0?-1:1));
          ctx.fillStyle = 'rgb('+f.base.map(x=>Math.min(255,Math.round(x*shade))).join(',')+')';
          ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = wire ? 'rgba(7,25,32,.64)' : ctx.fillStyle;
          ctx.lineWidth = wire ? 1.7 : .8;
          ctx.stroke();
        }
        if (!F.length) {
          ctx.fillStyle='#8df0dc';
          screen.forEach(([x,y])=>ctx.fillRect(x-3,y-3,6,6));
        }
        ctx.font='bold 24px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
        const origin=[93,H-85];
        [[1,0,0],[0,1,0],[0,0,1]].forEach((p,i)=>{
          const [x,y]=transform(p),color=['#f2a08f','#a1e79a','#80cbfb'][i];
          line(origin,[origin[0]+47*x,origin[1]-47*y],color,4);
          ctx.fillStyle=color;ctx.fillText('XYZ'[i],origin[0]+66*x,origin[1]-66*y);
        });
        ctx.font='23px system-ui';ctx.fillStyle='#d3e8ea';ctx.textAlign='right';
        ctx.fillText(F.length+' 个三角面',W-28,34);
      }
      const repaint = () => {if (frame===null) frame = requestAnimationFrame(draw);};
      const adjust = (dx,dy,factor=1) => {
        yaw+=dx; pitch=clamp(pitch+dy,-1.54,1.54); zoom=clamp(zoom*factor,.25,4.5); repaint();
      };
      canvas.addEventListener('pointerdown',e=>{
        if (pointer || e.button !== 0) return;
        pointer={id:e.pointerId,x:e.clientX,y:e.clientY};
        canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
      });
      canvas.addEventListener('pointermove',e=>{
        if (!pointer || e.pointerId!==pointer.id) return;
        adjust((pointer.x-e.clientX)*.011,(e.clientY-pointer.y)*.011);
        pointer.x=e.clientX;pointer.y=e.clientY;
      });
      for (const event of ['lostpointercapture','pointerup','pointercancel']) canvas.addEventListener(event,e=>{
        if (pointer?.id===e.pointerId) {pointer=null;canvas.style.cursor='grab';}
      });
      canvas.addEventListener('wheel',e=>{e.preventDefault();adjust(0,0,Math.exp(-Math.sign(e.deltaY)*.12));},{passive:false});
      canvas.addEventListener('keydown',e=>{
        const actions = {ArrowLeft:[.14,0],ArrowRight:[-.14,0],ArrowUp:[0,-.14],ArrowDown:[0,.14],'+':[0,0,1.12],'-':[0,0,1/1.12],'=':[0,0,1.12]};
        if (Object.prototype.hasOwnProperty.call(actions,e.key)) {e.preventDefault();adjust(...actions[e.key]);}
        if (e.key==='0') {reset();repaint();}
      });
      function button(label,action) {
        const control=make('button',bar,'border:1px solid #45616a;border-radius:8px;color:#e8fff9;background:#253f49;padding:5px 10px;font:inherit;cursor:pointer;min-width:34px',label);
        control.type='button';control.addEventListener('click',action);
        return control;
      }
      button('−',()=>adjust(0,0,1/1.22)).setAttribute('aria-label','缩小');
      button('＋',()=>adjust(0,0,1.22)).setAttribute('aria-label','放大');
      const edgeButton=button('网格',()=>{wire=!wire;edgeButton.setAttribute('aria-pressed',String(wire));repaint();});
      edgeButton.setAttribute('aria-pressed',String(wire));
      button('复位',()=>{reset();repaint();});
      draw();
    };
  }
  const exportNote = 'OBJ 采用 Y 轴向上，STL 已转为 Z 轴向上。两种格式只导出几何体，预览配色不随文件导出。';
  function seeded(seed) {
    let state=seed>>>0;
    const table = Array.from({length:256},()=>{
      state = (Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    });
    const val=(x,y)=>table[(x*31+y*73)&255];
    const smooth=u=>u*u*(3-2*u);
    return (x,y)=>{
      const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
      const t=val(i,j)*(1-a)+val(i+1,j)*a;
      const u=val(i,j+1)*(1-a)+val(i+1,j+1)*a;
      return (1-b)*t+b*u;
    };
  }
  const landscapes=['海岛','丘陵','梯田'];
  registerTool({
    id:'terrain-mesh',category:'three',title:'低多边形地形',
    desc:'用种子生成海岛、丘陵或梯田。模型自带封闭底座，可导出 OBJ 和 STL。',
    fields:[
      select('style','地貌',landscapes),
      number('seed','随机种子',78,0,2147483647),
      number('width','地块宽度（X）',120,1,10000),
      number('depth','地块纵深（Z）',100,1,10000),
      number('height','最大起伏',32,.1,10000),
      number('resolution','每边网格数',26,4,56)
    ],
    run(v) {
      const seed = read(v.seed,'随机种子',0,2147483647,true);
      const width=read(v.width,'宽度',1,10000),depth=read(v.depth,'纵深',1,10000),height=read(v.height,'起伏',.1,10000);
      const n=read(v.resolution,'网格数',4,56,true);
      if (!landscapes.includes(v.style)) fail('请选择一种地貌。');
      const noise=seeded(seed),base=Math.min(width,depth)*.043;
      const V=[],F=[],grid=(i,j)=>j*(n+1)+i;
      for (let j=0;j<=n;j++) for (let i=0;i<=n;i++) {
        const u=i/n,w=j/n, x=2*u-1,z=2*w-1;
        let h=0;
        for (let octave=0;octave<5;octave++) {
          const freq=2.4*2**octave;
          h+=noise(freq*u+octave*5.7,freq*w+octave*9.1)*.5**(octave+1);
        }
        if (v.style===landscapes[0]) h=Math.max(0,1-Math.hypot(x,z))**.75*(.1+.9*h);
        V.push([x*width/2,h,z*depth/2]);
      }
      const {min,max}=bounds(V);
      for (let i=0;i<V.length;i++) {
        const [x,y,z]=V[i];
        const raw=(y-min[1])/(max[1]-min[1]||1);
        const t=v.style===landscapes[2]?Math.round(7*raw)/7:raw;
        V[i]=[x,base+height*t,z].map(round);
      }
      for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
        const a=grid(i,j),b=a+1,c=a+n+1,d=c+1;
        if ((i+j)%2) F.push([a,c,b],[b,c,d]);
        else F.push([a,c,d],[a,d,b]);
      }
      const topCount=F.length,rim=[];
      for (let j=0;j<n;j++) rim.push(grid(0,j));
      for (let i=0;i<n;i++) rim.push(grid(i,n));
      for (let j=n;j>0;j--) rim.push(grid(n,j));
      for (let i=n;i>0;i--) rim.push(grid(i,0));
      const foot=rim.map(i=>V.push([V[i][0],0,V[i][2]])-1);
      const center=V.push([0,0,0])-1;
      for (let i=0;i<rim.length;i++) {
        const j=(i+1)%rim.length;
        F.push([rim[j],rim[i],foot[i]],[rim[j],foot[i],foot[j]],[center,foot[j],foot[i]]);
      }
      const stats=metrics(V,F);
      function paint(i) {
        if (i>=topCount) return [115,102,88];
        const t=(F[i].reduce((sum,k)=>sum+V[k][1],0)/3-base)/height;
        if (v.style===landscapes[0] && t<.02) return [74,173,190];
        if (t<.10) return [223,197,139];
        if (t<.6) return mix([103,185,125],[59,132,111],(t-.1)/.5);
        return mix([101,144,133],[226,240,218],(t-.6)/.4);
      }
      return {
        text:v.style+' · 种子 '+seed+'\n'+V.length+' 个顶点，'+F.length+' 个三角面，其中地表占 '+topCount+' 个。\n\n地块宽 '+width+'，纵深 '+depth+'，地表高差 '+height+'，底座厚 '+fmt(base)+'。网格间距约 '+fmt(width/n)+' × '+fmt(depth/n)+'。\n尺寸为自定义单位，导入后请按场景设置比例。\n\n'+exportNote,
        json:{style:v.style,seed,width,depth,height,resolution:n,baseHeight:base,...stats},
        files:modelFiles(V,F,'terrain-'+seed),preview:preview(V,F,paint,'terrain')
      };
    }
  });

  function parseProfile(text,wall) {
    const raw=String(text??'').trim();
    if (!raw || raw.length>3500) fail('请填写 2 到 32 行轮廓数据。');
    const rows=raw.split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
    if (rows.length<2 || rows.length>32) fail('轮廓需要 2 到 32 个高度点。');
    let prev=-1;
    return rows.map((row,i)=>{
      const pair=row.split(/\s*[,，|｜]\s*|\s+/);
      if (pair.length!==2) fail('轮廓第 '+(i+1)+' 行请填写高度和外半径。');
      const y=read(pair[0],'第 '+(i+1)+' 行高度',0,3000),r=read(pair[1],'第 '+(i+1)+' 行外半径',1,1000);
      if (i===0 && y!==0) fail('首行高度请从 0 开始。');
      if (i>0 && y-prev<.01-1e-10) fail('请从下往上填写轮廓，相邻高度至少相差 0.01 毫米。');
      if (r-wall<.1-1e-10) fail('每一行的外半径都要比壁厚至少大 0.1 毫米。');
      prev=y;
      return [round(y),round(r)];
    });
  }
  registerTool({
    id:'vase-lathe',category:'three',title:'旋转花器建模',
    desc:'用高度和半径勾勒轮廓，自动生成内壁、口沿和底板，可添加贯通排水孔。',
    fields:[
      {key:'profile',label:'每行填写高度，外半径（毫米）',type:'textarea',value:'0, 38\n8, 41\n46, 54\n82, 47\n123, 30\n140, 36\n144, 36'},
      number('sides','圆周分段数',32,6,96),
      number('wall','水平壁厚（毫米）',3,.2,100),
      number('floor','底板厚度（毫米）',5,.2,200),
      number('hole','排水孔直径（毫米，0 表示无孔）',0,0,500)
    ],
    run(v) {
      const wall=round(read(v.wall,'水平壁厚',.2,100)),floor=round(read(v.floor,'底板厚度',.2,200)),sides=read(v.sides,'分段数',6,96,true),hole=round(read(v.hole,'排水孔直径',0,500));
      if (hole>0 && hole<.2) fail('排水孔直径请设为 0 或至少 0.2 毫米。');
      const profile=parseProfile(v.profile,wall), h=profile[profile.length-1][0];
      if (floor>h-.1) fail('底板厚度至少要比总高度小 0.1 毫米。');
      const upper=profile.findIndex(([y])=>y>floor);
      const [y0,r0]=profile[upper-1],[y1,r1]=profile[upper];
      const innerAtFloor=round(r0+(r1-r0)*(floor-y0)/(y1-y0)-wall);
      const minBase = Math.min(innerAtFloor,...profile.slice(0,upper).map(p=>p[1]));
      if (hole && hole*.5>minBase-.1) fail('排水孔太大，底板或底壁将断开。请减小直径。');
      const rings=profile.concat(profile.slice(upper).reverse().map(([y,r])=>[y,r-wall]),[[floor,innerAtFloor]]);
      if (hole) rings.push([floor,hole*.5],[0,hole*.5]);
      const V=[],F=[],shades=[];
      for (const [y,r] of rings) for (let k=0;k<sides;k++) {
        const a=k*2*Math.PI/sides;
        V.push([Math.cos(a)*r,y,Math.sin(a)*r].map(round));
      }
      for (let r=0;r<rings.length-(hole?0:1);r++) {
        const next=(r+1)%rings.length, shade=r<profile.length-1?[238,157,105]:r===profile.length-1?[255,213,152]:[173,103,78];
        for (let k=0;k<sides;k++) {
          const l=(k+1)%sides,a=r*sides+k,b=r*sides+l,c=next*sides+k,d=next*sides+l;
          F.push([a,c,b],[b,c,d]);shades.push(shade,shade);
        }
      }
      if (!hole) {
        const baseHub=V.push([0,0,0])-1, floorHub=V.push([0,floor,0])-1,last=(rings.length-1)*sides;
        for (let k=0;k<sides;k++) {
          const l=(k+1)%sides;
          F.push([baseHub,k,l],[floorHub,last+l,last+k]);shades.push([222,147,96],[161,97,69]);
        }
      }
      const maxWidth=Math.max(...profile.map(p=>p[1]))*2, opening=round((profile[profile.length-1][1]-wall)*2);
      const stats=metrics(V,F);
      return {
        text:'高 '+h+' mm，最大外径 '+fmt(maxWidth)+' mm，口部内径 '+fmt(opening)+' mm。\n'+
          '水平壁厚 '+wall+' mm，底板厚 '+floor+' mm，'+(hole?'底部开孔直径 '+hole+' mm。':'底部无孔。')+
          '\n\n网格由 '+V.length+' 个顶点和 '+F.length+' 个三角面组成。模型实体体积约 '+fmt(stats.signedVolume/1000)+' cm³，不包含花器内腔。'+
          '\n外径与内径按设计轮廓计算。斜面处的垂直于表面的厚度可能小于水平壁厚，打印前请检查切片结果和导入单位。\n\n'+exportNote,
        json:{unit:'mm',profile,sides,wall,floor,hole,height:h,maximumDiameter:maxWidth,openingDiameter:opening,...stats},
        files:modelFiles(V,F,'vase'),preview:preview(V,F,i=>shades[i],'vase')
      };
    }
  });

  const cube = [
    '# Unit cube, Y up','o Cube',
    'v -0.5 -0.5 -0.5','v 0.5 -0.5 -0.5','v 0.5 0.5 -0.5','v -0.5 0.5 -0.5',
    'v -0.5 -0.5 0.5','v 0.5 -0.5 0.5','v 0.5 0.5 0.5','v -0.5 0.5 0.5',
    'f 1 4 3 2','f 5 6 7 8','f 1 2 6 5','f 4 8 7 3','f 2 3 7 6','f 1 5 8 4'
  ].join('\n');
  function inspectObj(source) {
    const raw=String(source??'');
    if (!raw.trim() || raw.length>1600000) fail('请提供非空的 OBJ 文本，最多 160 万字符。');
    const V=[],F=[],faceLines=[],marked=[],issues=[],polys=new Set(),edgeMap=new Map(),used=new Set(),coordMap=new Map();
    const counts={invalidVertices:0,invalidFaces:0,repeatedVertices:0,degenerateFaces:0,duplicateFaces:0,unusedVertices:0,boundaryEdges:0,nonManifoldEdges:0,windingConflicts:0};
    let faceCount=0,pointsCount=0,nonTriangles=0,ignored=0;
    const issue=(line,reason)=>{if(issues.length<30)issues.push({line,reason});};
    const input=raw.split(/\r\n?|\n/);
    if (input.length>50000) fail('最多支持 50,000 行 OBJ 数据。');
    const vertexIndex=[];
    for (let idx=0;idx<input.length;idx++) {
      const line=idx+1, row=input[idx].split('#',1)[0].trim();
      if (!row) continue;
      const [op,...parts]=row.split(/\s+/);
      if (op==='v') {
        if (vertexIndex.length>=15000) fail('最多支持 15,000 个 OBJ 顶点。');
        const xyz=parts.slice(0,3);
        if (xyz.length<3 || !xyz.every(n=>numberText.test(n) && Math.abs(+n)<=1e9)) {
          vertexIndex.push(-1);counts.invalidVertices++;issue(line,'顶点坐标缺失、格式错误或超出 ±10⁹。');continue;
        }
        const p=xyz.map(Number),key=p.join('/');
        if (coordMap.has(key)) counts.repeatedVertices++;
        else coordMap.set(key,V.length);
        vertexIndex.push(V.length);V.push(p);
      } else if (op==='f') {
        faceCount++;
        if (faceCount>15000) fail('最多支持 15,000 个 OBJ 面。');
        if (parts.length>256) fail('第 '+line+' 行的多边形超过 256 个顶点，请先三角化。');
        const indices=parts.map(token=>{
          if (!/^[+-]?\d+(?:\/(?:[+-]?\d+|(?:[+-]?\d+)?\/[+-]?\d+))?$/.test(token)) return -1;
          const n=Number(token.split('/')[0]);
          return vertexIndex[n>0?n-1:vertexIndex.length+n]??-1;
        });
        if (indices.length<3 || indices.includes(-1)) {
          counts.invalidFaces++;issue(line,'面少于三个角点，或引用了不存在、无效的顶点。');continue;
        }
        if (new Set(indices).size!==indices.length) {
          counts.degenerateFaces++;issue(line,'同一个面反复使用同一顶点。');continue;
        }
        const triangles=[];
        let degenerate=false;
        for (let j=2;j<indices.length;j++) {
          const a=indices[0],b=indices[j-1],c=indices[j];
          const u=sub(V[b],V[a]),w=sub(V[c],V[a]);
          if (norm(cross(u,w))<=1e-12*norm(u)*norm(w)) {degenerate=true;continue;}
          triangles.push([a,b,c]);
        }
        if (degenerate) {
          counts.degenerateFaces++;issue(line,'三角化后包含面积接近零的面。');
          if (!triangles.length) continue;
        }
        if (F.length + triangles.length > 15000) fail('三角化后面数超过 15,000，请先减面。');
        if (indices.length>3) nonTriangles++;
        // Canonical cycle, invariant under winding reversal and rotation.
        const start=indices.indexOf(Math.min(...indices));
        const ring=indices.slice(start).concat(indices.slice(0,start));
        const sig=(ring[1]<ring[ring.length-1]?ring:[ring[0],...ring.slice(1).reverse()]).join(',');
        const duplicate=polys.has(sig);
        if (duplicate) {counts.duplicateFaces++;issue(line,'与前面的面共用同一轮顶点。');}
        polys.add(sig);
        const polyId=faceLines.length;
        faceLines.push(line);
        if (duplicate || degenerate) marked[polyId]=true;
        for (let i=0;i<indices.length;i++) {
          const a=indices[i], b=indices[(i+1)%indices.length], key=a<b?a+'-'+b:b+'-'+a;
          used.add(a);
          if (!edgeMap.has(key)) edgeMap.set(key,[]);
          edgeMap.get(key).push({polyId,forward:a<b});
        }
        for (const t of triangles) F.push([...t,polyId]);
        pointsCount+=indices.length;
      } else if (!['vt','vn','g','o','s','mtllib','usemtl','vp'].includes(op)) ignored++;
    }
    if (!V.length) fail('未找到有效顶点。请粘贴含 v 和 f 行的 OBJ 文件内容。');
    counts.unusedVertices=V.length-used.size;
    for (const [key,faces] of edgeMap) {
      let reason='';
      if (faces.length===1) {counts.boundaryEdges++;reason='边只有一个相邻面';}
      else if (faces.length>2) {counts.nonManifoldEdges++;reason='一条边被三个或更多面共用';}
      else if (faces[0].forward===faces[1].forward) {counts.windingConflicts++;reason='相邻面沿共享边方向相同';}
      if (reason) {
        for (const f of faces) marked[f.polyId]=true;
        issue(faceLines[faces[0].polyId],reason+'（内部顶点编号 '+key+'，从 0 开始）。');
      }
    }
    const stats=metrics(V,F);
    const closed=F.length>0 && ['invalidVertices','invalidFaces','degenerateFaces','duplicateFaces','boundaryEdges','nonManifoldEdges','windingConflicts'].every(k=>counts[k]===0);
    const volumeNote=closed
      ? '有向体积约 '+fmt(stats.signedVolume)+' 立方单位。'+(stats.signedVolume<0?'结果为负，整体面朝向可能反转。':'')
      : '拓扑条件不足，暂不报告体积。';
    const summary=!F.length?'未找到可显示的面，预览仅显示顶点。':closed?'共享边检查通过，每条边都连接两个方向相反的面。':'请复核面和共享边。橙色标示有问题的可显示面。';
    const list=issues.slice(0,6).map(({line,reason})=>'第 '+line+' 行  '+reason).join('\n');
    const text=[
      summary,
      '有效顶点 '+V.length+'，原始面 '+faceCount+'，可显示面 '+faceLines.length+'，三角化后 '+F.length+' 个面。',
      '包围盒 X × Y × Z  '+stats.box.size.map(fmt).join(' × '),
      '表面积约 '+fmt(stats.area)+' 平方单位。'+volumeNote,
      '',
      '边界边 '+counts.boundaryEdges+'  ·  非流形边 '+counts.nonManifoldEdges+'  ·  朝向冲突 '+counts.windingConflicts,
      '无效顶点 '+counts.invalidVertices+'  ·  无效面 '+counts.invalidFaces+'  ·  退化面 '+counts.degenerateFaces+'  ·  重复面 '+counts.duplicateFaces,
      '未引用顶点 '+counts.unusedVertices+'  ·  重合顶点 '+counts.repeatedVertices+'  ·  忽略的其他记录 '+ignored,
      ...(list?['',list,...(issues.length>6?['更多问题见 JSON 报告，最多列出 30 项。']:[])]:[]),
      '',
      '按原始顶点索引检查边。开放曲面可能有意保留边界，重合顶点也可能用于纹理接缝。'+
      (nonTriangles?'多边形按扇形三角化，凹面或非平面会影响面积与预览。':'')+
      '不检查自相交、纹理、法线索引或材质，包围盒包含未引用的顶点。'
    ].join('\n');
    const report={...stats,signedVolume:closed?stats.signedVolume:null,closedEdges:closed,faceCount,validFaces:faceLines.length,pointsCount,nonTriangles,ignored,counts,issues};
    return {
      text,json:report,files:[{name:'obj-inspection.txt',content:text+'\n'}],
      preview:preview(V,F,i=>marked[F[i][3]]?[255,146,79]:[109,209,212],'inspect')
    };
  }
  registerTool({
    id:'obj-inspect',category:'three',title:'OBJ 模型质检',
    desc:'检查边界、朝向、重复面和无效索引，在预览中标出可疑面并定位源文件行号。',
    fields:[{key:'source',type:'textarea',label:'OBJ 源文本（最多 15,000 个顶点和 15,000 个三角面）',value:cube}],
    run(v) {return inspectObj(v.source);}
  });
})();
