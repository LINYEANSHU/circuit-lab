/* ═════════ workbench.js — 电路工作区: 渲染 + 编辑交互 ═════════
   交互: 拖放放置 / 移动 / 旋转 / 复制 / 删除 / 导线 / 框选 / 缩放平移 /
         引脚吸附 / T 接 / 探针 / 撤销重做 / 小信号与对比视图               */
(function(){
'use strict';
const CL = window.CL;
const { TYPES, pinPos, distToSeg, clamp, fmt, isDiodeType, EPS_G } = CL.util;
const T = CL.I18N.t;
const { drawSymbol, drawLabels, drawSSForm } = CL.symbols;

const COL = {
  wire:'#c6d3e2', elem:'#e6edf5', sel:'#3ddba6', hot:'#ffd166', dim:'#54677a',
  pinConn:'#c6d3e2', pinFree:'#ff7066', junction:'#c6d3e2',
  volt:'#5ab0ff', curr:'#ff9e5e', probe:'#ffd166', in:'#3ddba6', out:'#cf8df0',
  err:'#ff7066', ss:'#ffd166'
};

function create(canvas, app){
  const ctx = canvas.getContext('2d');
  const W = {
    view:{x:400,y:280,zoom:1},
    tool:'select',
    hover:null,           // {type:'elem'|'wire'|'pin'|'vertex', id, idx}
    drag:null,            // 拖拽状态
    wire:null,            // 布线状态 {pts:[], last:{x,y}, snap}
    box:null,             // 框选
    armed:null,           // 待放置元件类型
    selection:[],         // [{kind:'elem'|'wire', id}]
    clipboard:null,
    mouse:{x:0,y:0,wx:0,wy:0},
    panBtn:null,
  };

  /* ── 坐标变换 ── */
  function w2s(wx,wy, c){
    c=c||{x:W.w/2,y:W.h/2};
    return {x:(wx-W.view.x)*W.view.zoom + c.x, y:(wy-W.view.y)*W.view.zoom + c.y};
  }
  function s2w(sx,sy, c){
    c=c||{x:W.w/2,y:W.h/2};
    return {x:(sx-c.x)/W.view.zoom + W.view.x, y:(sy-c.y)/W.view.zoom + W.view.y};
  }

  let surfaceDpr=1;
  function resize(){
    const r = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio||1;
    if (canvas.width!==Math.round(r.width*dpr)||canvas.height!==Math.round(r.height*dpr)){
      canvas.width=Math.round(r.width*dpr); canvas.height=Math.round(r.height*dpr);
    }
    W.w=r.width; W.h=r.height;
    surfaceDpr=dpr;
  }
  window.addEventListener('resize', ()=>{ resize(); invalidate(); });
  if (window.ResizeObserver){
    new ResizeObserver(()=>{ resize(); invalidate(); }).observe(canvas.parentElement);
  }
  // Chromium can change DPR after its last resize event, even on a static canvas.
  // Check the scale without measuring layout or requesting frames while it is stable.
  window.setInterval(()=>{
    if (!document.hidden && (window.devicePixelRatio||1)!==surfaceDpr){
      resize();
      invalidate();
    }
  }, 500);

  let frame=null, animatedDC=null, hasFlow=false;
  function currentOf(el, dc){
    if (CL.analog.isType(el.type)) return 0;
    const i=dc.elemRes.get(el.id)?.i;
    return el.type!=='gnd'&&Number.isFinite(i)&&Math.abs(i)>1e-12? i : 0;
  }
  function invalidate(){
    if (frame===null&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  function tick(time){
    frame=null;
    if (document.hidden||!W.w||!W.h) return;
    render(time);
    const st=app.state;
    if (st.mode==='ss'||!st.settings.animCurrent||!st.dc?.ok) return;
    if (animatedDC!==st.dc){
      animatedDC=st.dc;
      hasFlow=st.circuit.elements.some(el=>currentOf(el,st.dc)!==0);
    }
    if (hasFlow) invalidate();
  }
  document.addEventListener('visibilitychange',invalidate);

  /* ══════════ 渲染 ══════════ */
  function render(time){
    // Use the DPR measured with the backing bitmap. Window metrics and
    // resize notifications can arrive on different frames.
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#080a0d';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(surfaceDpr,0,0,surfaceDpr,0,0);

    const mode = app.state.mode;
    if (mode==='compare'){
      renderGrid(W.w/4, W.h/2, 0,0, W.w/2, W.h);
      renderGrid(W.w*0.75, W.h/2, W.w/2,0, W.w/2, W.h);
      ctx.save(); ctx.beginPath(); ctx.rect(0,0,W.w/2,W.h); ctx.clip();
      renderCircuit({cx:W.w/4, cy:W.h/2, ss:false}, time);
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(W.w/2,0,W.w/2,W.h); ctx.clip();
      renderCircuit({cx:W.w*0.75, cy:W.h/2, ss:true}, time);
      ctx.restore();
      /* 分隔与标题 */
      ctx.strokeStyle='#2a3644'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(W.w/2,0); ctx.lineTo(W.w/2,W.h); ctx.stroke();
      paneTitle(8, T('原电路 · DC 工作点'), '#5ab0ff');
      paneTitle(W.w/2+8, T('小信号等效模型')+' · '+fmt(app.state.settings.f0,'Hz',2), '#ffd166');
    } else {
      renderGrid(W.w/2, W.h/2, 0,0, W.w, W.h);
      renderCircuit({cx:W.w/2, cy:W.h/2, ss:mode==='ss'}, time);
      if (mode==='ss') paneTitle(8, T('小信号等效模型 · 自动生成 (只读, 分析频率 {f})', {f:fmt(app.state.settings.f0,'Hz',2)}), '#ffd166');
    }
  }
  function paneTitle(x, txt, color){
    ctx.font='600 12px Segoe UI,sans-serif'; ctx.fillStyle=color; ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(txt, x, 8);
  }

  function renderGrid(cx, cy, x0, y0, w, h){
    if (!app.state.settings.showGrid) return;
    const z=W.view.zoom;
    const step=10*z;
    const phx=((W.view.x*z)%step+step)%step, phy=((W.view.y*z)%step+step)%step;
    if (step>=7){
      ctx.fillStyle='rgba(72,92,112,.30)';
      let gx = cx - phx + Math.ceil((x0-(cx-phx))/step)*step;
      for (; gx<x0+w; gx+=step){
        let gy = cy - phy + Math.ceil((y0-(cy-phy))/step)*step;
        for (; gy<y0+h; gy+=step) ctx.fillRect(gx-0.5,gy-0.5,1,1);
      }
    }
    if (step*10>=40){
      ctx.strokeStyle='rgba(54,68,86,.42)'; ctx.lineWidth=1;
      const step10=step*10;
      let gx = cx - phx%step10 + Math.ceil((x0-(cx-phx%step10))/step10)*step10;
      for (; gx<x0+w; gx+=step10){
        ctx.beginPath(); ctx.moveTo(gx,y0); ctx.lineTo(gx,y0+h); ctx.stroke();
      }
      let gy = cy - phy%step10 + Math.ceil((y0-(cy-phy%step10))/step10)*step10;
      for (; gy<y0+h; gy+=step10){
        ctx.beginPath(); ctx.moveTo(x0,gy); ctx.lineTo(x0+w,gy); ctx.stroke();
      }
    }
  }

  function renderCircuit(opt, time){
    const st=app.state;
    const c={x:opt.cx, y:opt.cy};
    const z=W.view.zoom;
    const S=st.circuit;
    const ssForms = st.ssDisplay;

    /* ── 导线 ── */
    ctx.lineCap='round'; ctx.lineJoin='round';
    for (const w of S.wires){
      const sel = isSel('wire',w.id);
      ctx.strokeStyle = sel? COL.sel : (opt.ss? '#c9b168' : COL.wire);
      ctx.lineWidth = sel? 2.6 : 2;
      ctx.beginPath();
      for (let i=0;i<w.pts.length;i++){
        const p=w2s(w.pts[i].x,w.pts[i].y,c);
        i? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y);
      }
      if (w.pts.length===1){ const p=w2s(w.pts[0].x,w.pts[0].y,c); ctx.lineTo(p.x+0.01,p.y); }
      ctx.stroke();
    }
    /* T 接与交点 */
    const junc = computeJunctions();
    ctx.fillStyle=opt.ss? '#c9b168' : COL.junction;
    for (const j of junc){
      const p=w2s(j.x,j.y,c);
      ctx.beginPath(); ctx.arc(p.x,p.y,3.2,0,Math.PI*2); ctx.fill();
    }
    /* 悬空线端 */
    for (const w of S.wires){
      const ends=[w.pts[0], w.pts[w.pts.length-1]];
      for (const e of ends){
        if (isConnectedPoint(e.x,e.y)) continue;
        const p=w2s(e.x,e.y,c);
        ctx.strokeStyle=COL.pinFree; ctx.lineWidth=1.4;
        ctx.strokeRect(p.x-3,p.y-3,6,6);
      }
    }

    /* ── 节点电压徽标 ── */
    if (st.settings.showNodeV && st.net && st.dc && st.dc.ok && !opt.ss){
      for (const n of st.net.nodes){
        const rep = n.terms.find(t=>t.kind==='pin') || n.terms[0];
        if (!rep) continue;
        const pos = termPos(rep);
        const v = st.dc.nv[n.idx]||0;
        drawBadge(w2s(pos.x+16,pos.y-16,c), fmt(v,'V',2), COL.volt, 'rgba(8,14,20,.88)');
      }
    }

    /* ── 元件 ── */
    for (const el of S.elements){
      const sel=isSel('elem',el.id);
      const p=w2s(el.x,el.y,c);
      const errEl = st.dc && st.dc.errors && st.dc.errors.find(e=>e.elId===el.id);

      /* LED 导通光晕 (随正向电流实时变化) */
      if (!opt.ss && el.type==='led' && st.dc && st.dc.ok){
        const dcv=st.dc.elemRes.get(el.id);
        if (dcv && dcv.i>1e-4){
          const b=clamp(dcv.i/0.02, 0, 1);
          const phi=el.params.phi0||2.0;
          const rgb = phi>=3.25 ? '235,245,255' : phi>=3.0 ? '80,175,255' : phi>=2.15 ? '65,235,140' : '255,90,75';
          const rad=(18+22*b)*z;
          const gr=ctx.createRadialGradient(p.x,p.y,2*z,p.x,p.y,rad);
          gr.addColorStop(0,`rgba(${rgb},${(0.18+0.48*b).toFixed(2)})`);
          gr.addColorStop(1,`rgba(${rgb},0)`);
          ctx.fillStyle=gr;
          ctx.beginPath(); ctx.arc(p.x,p.y,rad,0,Math.PI*2); ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.rotate((el.rot||0)*Math.PI/2);
      ctx.scale(z,z);
      if (errEl){ ctx.shadowColor=COL.err; ctx.shadowBlur=9; }
      else if (sel){ ctx.shadowColor=COL.sel; ctx.shadowBlur=10; }
      if (opt.ss && ssForms && ssForms.get(el.id)){
        const f=ssForms.get(el.id);
        drawSSForm(ctx, el, f, {selected:sel});
      } else {
        drawSymbol(ctx, el, {selected:sel});
      }
      ctx.restore();

      /* 标签 (屏幕空间, 恒定字号) */
      const la = labelAnchor(el, c);
      ctx.textAlign='center'; ctx.textBaseline='middle';
      if (opt.ss && ssForms && ssForms.get(el.id)){
        const f=ssForms.get(el.id);
        ctx.font='600 10.5px Consolas,monospace';
        ctx.fillStyle=COL.ss;
        if (f.label) ctx.fillText(f.label, la.x, la.y+6);
        ctx.font='600 11px Segoe UI,sans-serif'; ctx.fillStyle='#a8b8ca';
        ctx.fillText(el.name, la.x, la.y-8);
      } else {
        const dcv = st.dc && st.dc.ok ? st.dc.elemRes.get(el.id) : null;
        drawLabels2(ctx, la, el, dcv, {dcBadge: st.settings.showNodeV});
      }

      /* 仪表读数 (始终显示) */
      if (!opt.ss && (el.type==='ammeter'||el.type==='voltmeter') && st.dc && st.dc.ok){
        const dcv = st.dc.elemRes.get(el.id);
        if (dcv){
          const isA = el.type==='ammeter';
          const bp = (el.rot||0)%2===0 ? {x:el.x, y:el.y+30} : {x:el.x-34, y:el.y};
          drawBadge(w2s(bp.x,bp.y,c), isA? fmt(dcv.i,'A',3) : fmt(dcv.v,'V',3),
                    isA? COL.curr : COL.volt, 'rgba(8,14,20,.92)');
        }
      }
      /* 电流动画箭头 */
      if (st.settings.animCurrent && st.dc && st.dc.ok && !opt.ss){
        const i=currentOf(el,st.dc);
        if (i) drawCurrentFlow(el,i,c,time);
      }
    }
    /* 探针 / 输入输出 标记 */
    drawTermFlags(c);

    /* ── 引脚 ── */
    for (const el of S.elements){
      const d=TYPES[el.type];
      for (let i=0;i<d.pins.length;i++){
        const pp=pinPos(el,i);
        const s=w2s(pp.x,pp.y,c);
        const conn=isConnectedPoint(pp.x,pp.y);
        if (el.type==='gnd') continue;
        ctx.beginPath(); ctx.arc(s.x,s.y,3.4,0,Math.PI*2);
        if (conn){ ctx.fillStyle=opt.ss?'#c9b168':COL.pinConn; ctx.fill(); }
        else { ctx.strokeStyle=COL.pinFree; ctx.lineWidth=1.4; ctx.stroke(); }
      }
    }

    /* ── 布线预览 ── */
    if (W.wire){
      const wk=W.wire;
      ctx.strokeStyle=COL.hot; ctx.lineWidth=2; ctx.setLineDash([6,4]);
      ctx.beginPath();
      const pts=[...wk.pts, wk.last];
      for (let i=0;i<pts.length;i++){
        const p=w2s(pts[i].x,pts[i].y,c);
        i? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y);
      }
      ctx.stroke(); ctx.setLineDash([]);
      for (const pt of pts){
        const p=w2s(pt.x,pt.y,c);
        ctx.beginPath(); ctx.arc(p.x,p.y,3,0,Math.PI*2); ctx.fillStyle=COL.hot; ctx.fill();
      }
      /* 吸附目标高亮 */
      if (wk.snap && wk.snap.kind==='term'){
        const p=w2s(wk.snap.x,wk.snap.y,c);
        ctx.beginPath(); ctx.arc(p.x,p.y,7,0,Math.PI*2);
        ctx.strokeStyle=COL.hot; ctx.lineWidth=2; ctx.stroke();
      }
    }

    /* ── 框选 ── */
    if (W.box){
      const a=w2s(W.box.x1,W.box.y1,c), b=w2s(W.box.x2,W.box.y2,c);
      ctx.fillStyle='rgba(76,194,255,.08)'; ctx.strokeStyle='rgba(76,194,255,.6)'; ctx.lineWidth=1;
      ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);
      ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
    }

    /* ── 悬停高亮 ── */
    if (W.hover && !W.drag && !W.wire){
      if (W.hover.type==='elem'){
        const el=S.elements.find(e=>e.id===W.hover.id);
        if (el && !isSel('elem',el.id)){
          const p=w2s(el.x,el.y,c);
          ctx.save(); ctx.translate(p.x,p.y); ctx.rotate((el.rot||0)*Math.PI/2); ctx.scale(z,z);
          ctx.globalAlpha=0.35;
          drawSymbol(ctx, el, {selected:true});
          ctx.restore();
        }
      } else if (W.hover.type==='vertex'){
        const w=S.wires.find(x=>x.id===W.hover.id);
        if (w){ const pt=w.pts[W.hover.idx]; const p=w2s(pt.x,pt.y,c);
          ctx.beginPath(); ctx.arc(p.x,p.y,4.5,0,Math.PI*2); ctx.strokeStyle=COL.hot; ctx.lineWidth=1.6; ctx.stroke(); }
      }
    }
  }

  function labelAnchor(el, c){
    const tall=TYPES[el.type].bh>=60;
    const local = (el.rot||0)%2===0 ? {x:0,y:tall?-42:-24} : {x:tall?40:30,y:0};
    const lx0 = (el.rot===0)?local.x : (el.rot===1)? -local.y : (el.rot===2)? -local.x : local.y;
    const ly0 = (el.rot===0)?local.y : (el.rot===1)? local.x : (el.rot===2)? -local.y : -local.x;
    return w2s(el.x+lx0, el.y+ly0, c);
  }
  function drawLabels2(ctx, la, el, dcv, opts){
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='600 11.5px Segoe UI,sans-serif';
    ctx.fillStyle = (el.type==='gnd')? COL.dim : '#cfdcec';
    ctx.fillText(el.name, la.x, la.y-7);
    const sum = CL.util.paramSummary(el);
    if (sum){
      ctx.font='10.5px Consolas,monospace'; ctx.fillStyle='#8fa1b5';
      ctx.fillText(sum, la.x, la.y+6);
    }
    if (opts.dcBadge && dcv && isFinite(dcv.v) && el.type!=='gnd' && el.type!=='wire'){
      ctx.font='10px Consolas,monospace';
      ctx.fillStyle= COL.volt;
      ctx.fillText(fmt(dcv.v,'V',2), la.x, la.y+18);
    }
  }

  /* 电流流动动画: 元件引线上的 chevron */
  function drawCurrentFlow(el, i, c, time){
    const d=TYPES[el.type];
    const dirSign = el.type==='vdc'||el.type==='vac' ? -1 : 1;
    const dir = (i*dirSign)>0 ? 1 : -1;
    const mag = Math.min(1, Math.max(0.12, Math.log10(1+Math.abs(i)*1e3)/6));
    const speed = 18 + mag*70;      // px/s
    const spacing=16;
    const phase = ((time/1000*speed*dir) % spacing + spacing) % spacing;
    const col = COL.curr;
    ctx.strokeStyle=col; ctx.fillStyle=col; ctx.lineWidth=1.6;
    for (const yy of [-6, 6]){
      for (let x=-26+phase; x<=26; x+=spacing){
        const p0=w2s(el.x,el.y,c);
        const local={x, y:yy};
        const r=(el.rot||0)*Math.PI/2;
        const wx=p0.x + (local.x*Math.cos(r)-local.y*Math.sin(r));
        const wy=p0.y + (local.x*Math.sin(r)+local.y*Math.cos(r));
        drawChevron(wx,wy,dir*r+ (dir>0?0:Math.PI));
      }
    }
  }
  function drawChevron(x,y,rot){
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(-3,-4); ctx.lineTo(2,0); ctx.lineTo(-3,4); ctx.stroke();
    ctx.restore();
  }

  function drawBadge(p, text, color, bg){
    ctx.font='10px Consolas,monospace';
    const w=ctx.measureText(text).width+12;
    ctx.fillStyle=bg||'rgba(20,36,54,.9)';
    ctx.strokeStyle=color; ctx.lineWidth=1;
    ctx.beginPath(); ctx.roundRect(p.x-w/2,p.y-9,w,17,8); ctx.fill(); ctx.stroke();
    ctx.fillStyle=color; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(text,p.x,p.y+0.5);
  }

  function termPos(t){
    if (t.kind==='pin') return pinPos(t.el,t.pin);
    return t.wire.pts[t.vi];
  }
  function drawTermFlags(c){
    const st=app.state;
    const flags=[['probe',COL.probe,'V'],['in',COL.in,'IN'],['out',COL.out,'OUT']];
    for (const [key,col,txt] of flags){
      for (const ref of (st.circuit[key+'s']||[])){
        const term=resolveTerm(ref);
        if (!term) continue;
        const pos=termPos(term);
        const p=w2s(pos.x,pos.y,c);
        if (key==='probe'){
          let val='';
          if (st.dc && st.dc.ok){
            const ni=nodeOfTerm(ref);
            val = ni!=null? fmt(st.dc.nv[ni],'V',2):'';
          }
          const px=p.x-15, py=p.y-17;
          ctx.strokeStyle=col; ctx.lineWidth=1.1;
          ctx.beginPath(); ctx.moveTo(p.x-4,p.y-4); ctx.lineTo(px+5,py+5); ctx.stroke();
          ctx.beginPath(); ctx.arc(px,py,9,0,Math.PI*2);
          ctx.fillStyle='rgba(56,44,10,.94)'; ctx.fill();
          ctx.stroke();
          ctx.fillStyle=col; ctx.font='700 8.5px Segoe UI'; ctx.textAlign='center'; ctx.textBaseline='middle';
          ctx.fillText('V',px,py-1);
          if (val){ ctx.font='9.5px Consolas'; ctx.fillText(val,px,py+15); }
        } else {
          ctx.font='700 9px Segoe UI';
          const w2=ctx.measureText(txt).width+10;
          ctx.fillStyle='rgba(20,40,30,.92)';
          ctx.strokeStyle=col; ctx.lineWidth=1.3;
          ctx.beginPath(); ctx.roundRect(p.x+8,p.y-16,w2,14,4); ctx.fill(); ctx.stroke();
          ctx.fillStyle=col; ctx.textAlign='left'; ctx.textBaseline='middle';
          ctx.fillText(txt, p.x+13, p.y-9);
        }
      }
    }
  }

  function resolveTerm(ref){
    if (!ref) return null;
    if (ref.kind==='pin'){
      const el=app.state.circuit.elements.find(e=>e.id===ref.elemId);
      if (!el) return null;
      return {kind:'pin', el, pin:ref.pinIdx};
    }
    const w=app.state.circuit.wires.find(x=>x.id===ref.wireId);
    if (!w || !w.pts[ref.vi]) return null;
    return {kind:'wv', wire:w, vi:ref.vi};
  }
  function nodeOfTerm(ref){
    const st=app.state;
    if (!st.net) return null;
    const key = ref.kind==='pin' ? `p:${ref.elemId}:${ref.pinIdx}` : `w:${ref.wireId}:${ref.vi}`;
    return st.net.nodeOfTerm.get(key) ?? null;
  }

  /* 交点计算 (缓存) */
  let juncCache=null, juncRev=-1;
  function computeJunctions(){
    const rev=app.state.circuit.rev||0;
    if (juncCache && juncRev===rev) return juncCache;
    juncRev=rev;
    const S=app.state.circuit;
    const pts=[];
    for (const w of S.wires){
      for (let i=0;i<w.pts.length;i++){
        pts.push({x:w.pts[i].x,y:w.pts[i].y});
      }
    }
    const pins=[];
    for (const el of S.elements){
      const d=TYPES[el.type];
      if (el.type==='gnd') continue;
      for (let i=0;i<d.pins.length;i++) pins.push(pinPos(el,i));
    }
    const out=[];
    const seen=new Set();
    const add=(x,y)=>{
      const k=`${Math.round(x)}:${Math.round(y)}`;
      if (seen.has(k)) return; seen.add(k);
      out.push({x,y});
    };
    /* ≥3 条线端汇聚 */
    const cnt=new Map();
    for (const p of pts){
      const k=`${Math.round(p.x)}:${Math.round(p.y)}`;
      cnt.set(k,(cnt.get(k)||0)+1);
    }
    for (const [k,c2] of cnt){
      if (c2>=3){ const [x,y]=k.split(':').map(Number); add(x,y); }
    }
    /* 端点/引脚落在段内部 */
    const all=[...pts.map(p=>({...p})), ...pins];
    for (const w of S.wires){
      for (let i=1;i<w.pts.length;i++){
        const a=w.pts[i-1], b=w.pts[i];
        for (const t of all){
          if (Math.abs(t.x-a.x)<EPS_G&&Math.abs(t.y-a.y)<EPS_G) continue;
          if (Math.abs(t.x-b.x)<EPS_G&&Math.abs(t.y-b.y)<EPS_G) continue;
          const r=distToSeg(t.x,t.y,a.x,a.y,b.x,b.y);
          if (r.d<EPS_G) add(r.x,r.y);
        }
      }
    }
    juncCache=out;
    return out;
  }
  /* 连接检测数据缓存: 引脚坐标 + 线段列表 (渲染热路径, 每帧多次调用) */
  let connCache=null;
  function connData(){
    const S=app.state.circuit;
    const rev=S.rev||0;
    /* circuit 对象身份 + rev + 数量三重校验 (载入/撤销会整体替换 circuit 且 rev 归零) */
    if (connCache && connCache.circ===S && connCache.rev===rev &&
        connCache.nE===S.elements.length && connCache.nW===S.wires.length)
      return connCache;
    const pins=[];
    for (const el of S.elements){
      const d=TYPES[el.type];
      for (let i=0;i<d.pins.length;i++) pins.push(pinPos(el,i));
    }
    const segs=[];
    for (const w of S.wires){
      for (let i=1;i<w.pts.length;i++) segs.push([w.pts[i-1], w.pts[i]]);
    }
    connCache={circ:S, rev, nE:S.elements.length, nW:S.wires.length, pins, segs};
    return connCache;
  }
  function isConnectedPoint(x,y){
    /* 拖拽中几何每帧变化 (rev 不变) → 绕过缓存保持实时 */
    const cd = W.drag ? null : connData();
    const pins = cd? cd.pins : null, segs = cd? cd.segs : null;
    if (cd===null){
      for (const el of app.state.circuit.elements){
        const d=TYPES[el.type];
        for (let i=0;i<d.pins.length;i++){
          const p=pinPos(el,i);
          if (Math.abs(p.x-x)<EPS_G&&Math.abs(p.y-y)<EPS_G) return true;
        }
      }
      for (const w of app.state.circuit.wires){
        for (let i=1;i<w.pts.length;i++){
          const a=w.pts[i-1], b=w.pts[i];
          if (Math.abs(a.x-x)<EPS_G&&Math.abs(a.y-y)<EPS_G) return true;
          if (Math.abs(b.x-x)<EPS_G&&Math.abs(b.y-y)<EPS_G) return true;
          if (distToSeg(x,y,a.x,a.y,b.x,b.y).d<EPS_G) return true;
        }
      }
      return false;
    }
    /* 引脚? */
    for (const p of pins){
      if (Math.abs(p.x-x)<EPS_G&&Math.abs(p.y-y)<EPS_G) return true;
    }
    /* 是否为线段端点或内部交点 */
    for (const [a,b] of segs){
      if (Math.abs(a.x-x)<EPS_G&&Math.abs(a.y-y)<EPS_G) return true;
      if (Math.abs(b.x-x)<EPS_G&&Math.abs(b.y-y)<EPS_G) return true;
      if (distToSeg(x,y,a.x,a.y,b.x,b.y).d<EPS_G) return true;
    }
    return false;
  }

  /* ══════════ 命中测试 ══════════ */
  function hitTest(wx,wy){
    const S=app.state.circuit;
    const r=Math.min(10/W.view.zoom, 16);
    /* 引脚优先 */
    for (let ei=S.elements.length-1; ei>=0; ei--){
      const el=S.elements[ei];
      const d=TYPES[el.type];
      for (let i=0;i<d.pins.length;i++){
        const p=pinPos(el,i);
        if (Math.hypot(p.x-wx,p.y-wy)<r) return {type:'pin', el, pin:i, x:p.x, y:p.y};
      }
    }
    /* 导线顶点 */
    for (let wi=S.wires.length-1; wi>=0; wi--){
      const w=S.wires[wi];
      for (let i=0;i<w.pts.length;i++){
        if (Math.hypot(w.pts[i].x-wx, w.pts[i].y-wy)<Math.min(7/W.view.zoom,12)) return {type:'vertex', id:w.id, idx:i};
      }
    }
    /* 导线体 */
    for (let wi=S.wires.length-1; wi>=0; wi--){
      const w=S.wires[wi];
      for (let i=1;i<w.pts.length;i++){
        const rr=distToSeg(wx,wy,w.pts[i-1].x,w.pts[i-1].y,w.pts[i].x,w.pts[i].y);
        if (rr.d<Math.min(6/W.view.zoom,10)) return {type:'wire', id:w.id, wx:rr.x, wy:rr.y};
      }
    }
    /* 元件 */
    for (let ei=S.elements.length-1; ei>=0; ei--){
      const el=S.elements[ei];
      const d=TYPES[el.type];
      let dx=wx-el.x, dy=wy-el.y;
      const rot=(el.rot||0);
      for (let k2=0;k2<rot;k2++){ const t=dx; dx=dy; dy=-t; }
      const bw=(d.bw||60)/2+4, bh=(d.bh||30)/2+4;
      if (Math.abs(dx)<=bw && Math.abs(dy)<=bh) return {type:'elem', el};
    }
    return null;
  }

  /* ══════════ 吸附 ══════════ */
  function snapPoint(wx,wy, excludeWireId){
    const S=app.state.circuit;
    const r=Math.min(12/W.view.zoom, 18);
    for (const el of S.elements){
      const d=TYPES[el.type];
      for (let i=0;i<d.pins.length;i++){
        const p=pinPos(el,i);
        if (Math.hypot(p.x-wx,p.y-wy)<r) return {x:p.x,y:p.y,kind:'term',desc:`${el.name}·${d.pins[i].n}`};
      }
    }
    for (const w of S.wires){
      if (w.id===excludeWireId) continue;
      for (const pt of w.pts){
        if (Math.hypot(pt.x-wx,pt.y-wy)<r) return {x:pt.x,y:pt.y,kind:'term',desc:T('导线端点')};
      }
    }
    /* 线上点 */
    let best=null;
    for (const w of S.wires){
      if (w.id===excludeWireId) continue;
      for (let i=1;i<w.pts.length;i++){
        const rr=distToSeg(wx,wy,w.pts[i-1].x,w.pts[i-1].y,w.pts[i].x,w.pts[i].y);
        if (rr.d<9/W.view.zoom && (!best||rr.d<best.d)) best={...rr, d:rr.d, kind:'onwire', desc:T('导线 (T 接)')};
      }
    }
    if (best) return {x:best.x,y:best.y,kind:'onwire',desc:best.desc};
    return {x:Math.round(wx/10)*10, y:Math.round(wy/10)*10, kind:'grid', desc:''};
  }

  /* ══════════ 编辑操作 ══════════ */
  function pushUndo(){ app.pushUndo(); }

  function placeAt(type, wx, wy){
    const st=app.state;
    pushUndo();
    const el={ id:CL.util.uid(), type, x:Math.round(wx/10)*10, y:Math.round(wy/10)*10,
      rot:0, params:CL.util.defaultParams(type), name:app.autoName(type) };
    st.circuit.elements.push(el);
    app.touchCircuit();
    app.setSelection([{kind:'elem', id:el.id}]);
    app.recompute();
  }

  function deleteSelection(){
    const S=app.state.circuit;
    if (!W.selection.length) return;
    pushUndo();
    const delEls=new Set(W.selection.filter(s=>s.kind==='elem').map(s=>s.id));
    const delWires=new Set(W.selection.filter(s=>s.kind==='wire').map(s=>s.id));
    S.elements=S.elements.filter(e=>!delEls.has(e.id));
    S.wires=S.wires.filter(w=>!delWires.has(w.id));
    CL.documents.pruneRefs(S);
    W.selection=[];
    app.touchCircuit();
    app.setSelection([]);
    app.recompute();
  }

  function rotateSelection(){
    const S=app.state.circuit;
    const els=S.elements.filter(e=>W.selection.some(s=>s.kind==='elem'&&s.id===e.id));
    if (!els.length) return;
    pushUndo();
    for (const el of els){
      const oldPins=[];
      const d=TYPES[el.type];
      for (let i=0;i<d.pins.length;i++) oldPins.push(pinPos(el,i));
      el.rot=((el.rot||0)+1)%4;
      /* 迁移吸附在引脚上的导线端点 */
      for (let i=0;i<d.pins.length;i++){
        const np=pinPos(el,i);
        migrateWires(oldPins[i], np);
      }
    }
    app.touchCircuit();
    app.recompute();
  }

  function migrateWires(from, to){
    const S=app.state.circuit;
    for (const w of S.wires){
      for (const pt of w.pts){
        if (Math.abs(pt.x-from.x)<EPS_G && Math.abs(pt.y-from.y)<EPS_G){ pt.x=to.x; pt.y=to.y; }
      }
    }
  }

  function copySelection(){
    const S=app.state.circuit;
    const els=S.elements.filter(e=>W.selection.some(s=>s.kind==='elem'&&s.id===e.id));
    if (!els.length) return;
    const elIds=new Set(els.map(e=>e.id));
    const wires=S.wires.filter(w=>{
      /* 两端都连在被复制元件上的导线一并复制 */
      const endKeys=[w.pts[0], w.pts[w.pts.length-1]];
      return endKeys.every(pt=>{
        return S.elements.some(el=>elIds.has(el.id) && TYPES[el.type].pins.some((p,i)=>{
          const pp=pinPos(el,i);
          return Math.abs(pp.x-pt.x)<EPS_G&&Math.abs(pp.y-pt.y)<EPS_G;
        }));
      });
    });
    W.clipboard={els:CL.util.clone(els), wires:CL.util.clone(wires)};
    app.toast(T('已复制 {n} 个元件', {n:els.length}), 'ok');
  }

  function pasteClipboard(){
    if (!W.clipboard||!W.clipboard.els.length) return;
    pushUndo();
    const S=app.state.circuit;
    const idMap=new Map();
    const newEls=[];
    for (const e of W.clipboard.els){
      const ne={...CL.util.clone(e), id:CL.util.uid(), x:e.x+40, y:e.y+40, name:app.autoName(e.type)};
      idMap.set(e.id, ne.id);
      S.elements.push(ne);
      newEls.push(ne);
    }
    for (const w of (W.clipboard.wires||[])){
      const nw=CL.util.clone(w);
      nw.id=CL.util.uid();
      for (const pt of nw.pts){ pt.x+=40; pt.y+=40; }
      S.wires.push(nw);
    }
    app.touchCircuit();
    app.setSelection(newEls.map(e=>({kind:'elem', id:e.id})));
    app.recompute();
  }

  /* ══════════ 指针事件 ══════════ */
  function getPos(e){
    const r=canvas.getBoundingClientRect();
    return {x:e.clientX-r.left, y:e.clientY-r.top};
  }

  canvas.addEventListener('pointerdown', e=>{
    canvas.focus();
    const m=getPos(e);
    W.mouse=m;
    const world=s2w(m.x,m.y);
    if (e.button===1 || (e.button===0 && e.altKey) || app.state.mode!=='circuit'){
      /* 中键/Alt 拖拽平移; 非电路模式仅平移 */
      W.panBtn={sx:m.x, sy:m.y, vx:W.view.x, vy:W.view.y};
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (e.button!==0) return;

    /* 待放置元件 */
    if (W.armed){
      placeAt(W.armed, world.x, world.y);
      W.armed=null;
      app.setLibArmed(null);
      setCursor();
      return;
    }

    const hit=hitTest(world.x,world.y);

    /* 导线工具 */
    if (W.tool==='wire'){
      handleWireClick(world, hit, e);
      return;
    }

    /* 引脚: 拖出导线 */
    if (hit && hit.type==='pin'){
      startWire(hit);
      return;
    }
    /* 元件: 选择 + 拖动 */
    if (hit && hit.type==='elem'){
      if (!isSel('elem',hit.el.id)){
        if (e.shiftKey) app.addSelection([{kind:'elem', id:hit.el.id}]);
        else app.setSelection([{kind:'elem', id:hit.el.id}]);
      } else if (e.shiftKey){
        app.removeSelection(hit.el.id);
        invalidate(); return;
      }
      const els=app.state.circuit.elements.filter(el2=>W.selection.some(s=>s.kind==='elem'&&s.id===el2.id));
      if (hit.el.type==='sw' && els.length===1){
        W.drag={kind:'sw', el:hit.el, start:world, orig:{x:hit.el.x,y:hit.el.y}, pushed:false, moved:false};
      } else {
        W.drag={kind:'elems', els, start:world, orig:els.map(el2=>({el:el2, x:el2.x, y:el2.y})), pushed:false};
      }
      canvas.setPointerCapture(e.pointerId);
      invalidate();
      return;
    }
    /* 导线顶点拖动 */
    if (hit && hit.type==='vertex'){
      const w=app.state.circuit.wires.find(x=>x.id===hit.id);
      W.drag={kind:'vertex', wire:w, idx:hit.idx, pushed:false, start:world, orig:{...w.pts[hit.idx]}};
      app.setSelection([{kind:'wire', id:w.id}]);
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    /* 导线整体拖动 */
    if (hit && hit.type==='wire'){
      const w=app.state.circuit.wires.find(x=>x.id===hit.id);
      if (!isSel('wire',w.id)) app.setSelection([{kind:'wire', id:w.id}]);
      W.drag={kind:'wirebody', wire:w, start:world, orig:w.pts.map(p=>({...p})), pushed:false,
              anchor:[{i:0,p:{...w.pts[0]}},{i:w.pts.length-1,p:{...w.pts[w.pts.length-1]}}]};
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    /* 空白: 框选 (shift 追加) */
    W.box={x1:world.x, y1:world.y, x2:world.x, y2:world.y, shift:e.shiftKey};
    if (!e.shiftKey) app.setSelection([]);
    canvas.setPointerCapture(e.pointerId);
    invalidate();
  });

  canvas.addEventListener('pointermove', e=>{
    const m=getPos(e);
    W.mouse=m;
    const world=s2w(m.x,m.y);
    app.state.cursor=world;

    if (W.panBtn){
      W.view.x = W.panBtn.vx - (m.x-W.panBtn.sx)/W.view.zoom;
      W.view.y = W.panBtn.vy - (m.y-W.panBtn.sy)/W.view.zoom;
      invalidate(); updateZoomLabel();
      return;
    }
    if (W.drag){
      handleDragMove(world, e);
      invalidate();
      return;
    }
    if (W.box){
      W.box.x2=world.x; W.box.y2=world.y;
      invalidate();
      return;
    }
    if (W.wire){
      const s=snapPoint(world.x,world.y, W.wire.wireId);
      let target={x:s.x,y:s.y};
      /* L 形预览 */
      const last=W.wire.pts[W.wire.pts.length-1];
      if (s.kind==='grid' && !e.shiftKey){
        const dx=s.x-last.x, dy=s.y-last.y;
        target = Math.abs(dx)>=Math.abs(dy) ? {x:s.x,y:last.y} : {x:last.x,y:s.y};
      }
      W.wire.last=target;
      W.wire.snap=s;
      setStatusHint(`${T('布线')}: (${target.x},${target.y})` + (s.desc? ' '+T('→ 吸附 {desc}', {desc:s.desc}) : '') + ` · ${T('单击添加点 / 点击引脚结束 · Esc 取消')}`);
      invalidate();
      return;
    }
    /* hover */
    const hit=hitTest(world.x,world.y);
    const h2 = hit ? (hit.type==='elem'? {type:'elem',id:hit.el.id} :
                hit.type==='wire'? {type:'wire',id:hit.id} :
                hit.type==='vertex'? {type:'vertex',id:hit.id,idx:hit.idx} : null) : null;
    const changed=JSON.stringify(h2)!==JSON.stringify(W.hover);
    W.hover=h2;
    if (changed) invalidate();
    setCursor(hit);
    if (app.state.cursor) app.updatePosStatus();
  });

  canvas.addEventListener('pointerup', e=>{
    if (W.panBtn){ W.panBtn=null; return; }
    if (W.drag){
      if (W.drag.kind==='sw'){
        if (W.drag.moved){
          app.touchCircuit();
          app.recompute();
        } else {
          pushUndo();
          W.drag.el.params.closed = W.drag.el.params.closed? 0 : 1;
          app.touchCircuit();
          app.recompute();
          app.toast(W.drag.el.params.closed? T('{name} 已闭合', {name:W.drag.el.name}) : T('{name} 已断开', {name:W.drag.el.name}), 'ok');
        }
      } else if (W.drag.kind==='elems' || W.drag.kind==='vertex' || W.drag.kind==='wirebody'){
        if (W.drag.moved){
          app.touchCircuit();
          app.recompute();
        }
      }
      W.drag=null;
      invalidate();
      return;
    }
    if (W.box){
      const b=W.box;
      const x1=Math.min(b.x1,b.x2), x2=Math.max(b.x1,b.x2);
      const y1=Math.min(b.y1,b.y2), y2=Math.max(b.y1,b.y2);
      const sel=[];
      for (const el of app.state.circuit.elements){
        const d=TYPES[el.type];
        let inside=false;
        for (let i=0;i<d.pins.length;i++){
          const p=pinPos(el,i);
          if (p.x>=x1-2&&p.x<=x2+2&&p.y>=y1-2&&p.y<=y2+2){ inside=true; break; }
        }
        if (inside) sel.push({kind:'elem', id:el.id});
      }
      for (const w of app.state.circuit.wires){
        if (w.pts.some(p=>p.x>=x1-2&&p.x<=x2+2&&p.y>=y1-2&&p.y<=y2+2)) sel.push({kind:'wire', id:w.id});
      }
      app.setSelection(sel);
      W.box=null;
      invalidate();
    }
  });

  function handleDragMove(world){
    const d=W.drag;
    if (d.kind==='elems'){
      const dx=Math.round((world.x-d.start.x)/10)*10;
      const dy=Math.round((world.y-d.start.y)/10)*10;
      if (!dx&&!dy&&!d.moved) return;
      if (!d.pushed){ pushUndo(); d.pushed=true; }
      d.moved=true;
      for (const o of d.orig){
        const nx=o.x+dx, ny=o.y+dy;
        const d2=TYPES[o.el.type];
        /* 先迁移引脚上的导线端点 */
        for (let i=0;i<d2.pins.length;i++){
          const op=pinPos({type:o.el.type,x:o.x,y:o.y,rot:o.el.rot},i);
          const nEl={type:o.el.type,x:nx,y:ny,rot:o.el.rot};
          const np=pinPos(nEl,i);
          if (Math.abs(op.x-np.x)>EPS_G||Math.abs(op.y-np.y)>EPS_G) migrateWires(op,np);
        }
        o.el.x=nx; o.el.y=ny;
      }
    } else if (d.kind==='sw'){
      const dx=Math.round((world.x-d.start.x)/10)*10;
      const dy=Math.round((world.y-d.start.y)/10)*10;
      if (!dx&&!dy&&!d.moved) return;
      if (!d.pushed){ pushUndo(); d.pushed=true; }
      d.moved=true;
      const o={el:d.el, x:d.orig.x, y:d.orig.y};
      const d2=TYPES[o.el.type];
      const nx=o.x+dx, ny=o.y+dy;
      for (let i=0;i<d2.pins.length;i++){
        const op=pinPos({type:o.el.type,x:o.x,y:o.y,rot:o.el.rot},i);
        const np=pinPos({type:o.el.type,x:nx,y:ny,rot:o.el.rot},i);
        if (Math.abs(op.x-np.x)>EPS_G||Math.abs(op.y-np.y)>EPS_G) migrateWires(op,np);
      }
      d.el.x=nx; d.el.y=ny;
    } else if (d.kind==='vertex'){
      if (!d.pushed){ pushUndo(); d.pushed=true; }
      d.moved=true;
      const s=snapPoint(world.x,world.y, d.wire.id);
      d.wire.pts[d.idx]={x:s.x,y:s.y};
    } else if (d.kind==='wirebody'){
      if (!d.pushed){ pushUndo(); d.pushed=true; }
      d.moved=true;
      const dx=world.x-d.start.x, dy=world.y-d.start.y;
      d.wire.pts=d.orig.map(p=>({x:p.x+dx,y:p.y+dy}));
      /* 端点若原本吸附在引脚上则保持不动 */
      for (const a of d.anchor){
        const el=findPinAt(a.p.x,a.p.y);
        if (el){
          const pp=pinPos(el.el,el.pin);
          d.wire.pts[a.i]={x:pp.x,y:pp.y};
        }
      }
    }
  }
  function findPinAt(x,y){
    for (const el of app.state.circuit.elements){
      const d=TYPES[el.type];
      for (let i=0;i<d.pins.length;i++){
        const p=pinPos(el,i);
        if (Math.abs(p.x-x)<EPS_G&&Math.abs(p.y-y)<EPS_G) return {el, pin:i};
      }
    }
    return null;
  }

  /* ══════════ 布线 ══════════ */
  function startWire(hit){
    W.wire={pts:[{x:hit.x,y:hit.y}], last:{x:hit.x,y:hit.y}, snap:{x:hit.x,y:hit.y,kind:'term'}, wireId:null};
    setCursor();
    invalidate();
    setStatusHint(T('布线中… 单击添加转折点, 点击目标引脚或双击结束'));
  }
  function handleWireClick(world, hit, e){
    if (!W.wire){
      if (hit && hit.type==='pin') startWire(hit);
      else {
        const s=snapPoint(world.x,world.y,null);
        startWire({x:s.x,y:s.y});
      }
      return;
    }
    const s = hit&&hit.type==='pin' ? {x:hit.x,y:hit.y,kind:'term'} : W.wire.snap||snapPoint(world.x,world.y,null);
    const target = (s.kind==='grid' && !e.shiftKey) ? W.wire.last : {x:s.x,y:s.y};
    /* 与上一点重合 → 结束 */
    const last=W.wire.pts[W.wire.pts.length-1];
    if (Math.hypot(target.x-last.x,target.y-last.y)<EPS_G){
      finishWire();
      return;
    }
    /* 点击引脚/端点 → 接入并结束 */
    if (s.kind==='term' || s.kind==='onwire'){
      /* L 形: 若需要拐角插入 elbow */
      if (!e.shiftKey && Math.abs(target.x-last.x)>EPS_G && Math.abs(target.y-last.y)>EPS_G){
        const elbow = Math.abs(target.x-last.x)>=Math.abs(target.y-last.y) ? {x:target.x,y:last.y} : {x:last.x,y:target.y};
        W.wire.pts.push(elbow);
      }
      W.wire.pts.push(target);
      finishWire();
      return;
    }
    W.wire.pts.push(target);
    invalidate();
  }
  function finishWire(){
    const wk=W.wire;
    W.wire=null;
    if (!wk || wk.pts.length<2){ setCursor(); setStatusHint(); return; }
    /* 去重共线点 */
    const pts=[wk.pts[0]];
    for (let i=1;i<wk.pts.length;i++){
      const a=pts[pts.length-1], b=wk.pts[i];
      if (Math.abs(a.x-b.x)<EPS_G&&Math.abs(a.y-b.y)<EPS_G) continue;
      pts.push(b);
    }
    if (pts.length<2){ setCursor(); setStatusHint(); return; }
    pushUndo();
    app.state.circuit.wires.push({id:CL.util.uid(), pts:pts.map(p=>({x:p.x,y:p.y}))});
    app.touchCircuit();
    app.recompute();
    setCursor();
    setStatusHint();
    invalidate();
  }
  function cancelWire(){
    W.wire=null;
    setStatusHint();
    setCursor();
    invalidate();
  }

  canvas.addEventListener('dblclick', e=>{
    const m=getPos(e);
    const world=s2w(m.x,m.y);
    const hit=hitTest(world.x,world.y);
    if (W.wire){ finishWire(); return; }
    if (hit && hit.type==='elem'){
      app.setSelection([{kind:'elem', id:hit.el.id}]);
      app.openProps(hit.el.id);
    }
  });

  canvas.addEventListener('wheel', e=>{
    e.preventDefault();
    const m=getPos(e);
    const before=s2w(m.x,m.y);
    const f = e.deltaY<0 ? 1.12 : 1/1.12;
    W.view.zoom=clamp(W.view.zoom*f, 0.15, 6);
    const after=s2w(m.x,m.y);
    W.view.x += before.x-after.x;
    W.view.y += before.y-after.y;
    updateZoomLabel();
    invalidate();
  }, {passive:false});

  canvas.addEventListener('contextmenu', e=>{
    e.preventDefault();
    if (W.wire){ cancelWire(); return; }
    const m=getPos(e);
    const world=s2w(m.x,m.y);
    const hit=hitTest(world.x,world.y);
    app.openContextMenu(e.clientX, e.clientY, hit);
  });

  /* ══════════ 键盘 ══════════ */
  window.addEventListener('keydown', e=>{
    if (e.target && (e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA'||e.target.isContentEditable)) return;
    if (e.altKey) return;
    if (e.ctrlKey||e.metaKey){
      if (e.key==='z'||e.key==='Z'){ e.preventDefault(); app.undo(); return; }
      if (e.key==='y'||e.key==='Y'){ e.preventDefault(); app.redo(); return; }
      if (e.key==='c'||e.key==='C'){ copySelection(); return; }
      if (e.key==='v'||e.key==='V'){ pasteClipboard(); return; }
      return;
    }
    switch(e.key){
      case 'v': case 'V': setTool('select'); break;
      case 'w': case 'W': setTool('wire'); break;
      case 'r': case 'R': rotateSelection(); break;
      case 'Delete': case 'Backspace': deleteSelection(); break;
      case 'Escape':
        if (app.isShortcutsOpen && app.isShortcutsOpen()){ app.toggleShortcuts(false); }
        else if (CL.scope && CL.scope.isOpen()){ CL.scope.close(); }
        else if (W.wire) cancelWire();
        else if (W.armed){ W.armed=null; app.setLibArmed(null); }
        else app.setSelection([]);
        invalidate();
        break;
      case 'Enter': if (W.wire) finishWire(); break;
      case 'f': case 'F': app.fitView(); break;
      case 'g': case 'G': app.toggleGrid(); break;
      case 'n': case 'N': app.toggleNodeV(); break;
      case 'o': case 'O': if (CL.scope) CL.scope.toggle(); break;
      case '1': app.setMode('circuit'); break;
      case '2': app.setMode('ss'); break;
      case '3': app.setMode('compare'); break;
      case '?': e.preventDefault(); app.toggleShortcuts(); break;
      case '+': case '=': zoomBy(1.2); break;
      case '-': zoomBy(1/1.2); break;
    }
  });

  function zoomBy(f, at){
    const c=at||{x:W.w/2,y:W.h/2};
    const before=s2w(c.x,c.y);
    W.view.zoom=clamp(W.view.zoom*f,0.15,6);
    const after=s2w(c.x,c.y);
    W.view.x+=before.x-after.x; W.view.y+=before.y-after.y;
    updateZoomLabel(); invalidate();
  }
  function updateZoomLabel(){
    const el=document.getElementById('zoomPct');
    if (el) el.textContent=Math.round(W.view.zoom*100)+'%';
  }
  function setCursor(hit){
    if (W.armed) { canvas.style.cursor='copy'; return; }
    if (W.tool==='wire'){ canvas.style.cursor='crosshair'; return; }
    if (!hit){ canvas.style.cursor='default'; return; }
    canvas.style.cursor = hit.type==='elem' ? 'grab' : (hit.type==='pin'?'crosshair':'pointer');
  }
  function setTool(t){
    W.tool=t;
    document.querySelectorAll('#canvasTools [data-tool]').forEach(b=>b.classList.toggle('on', b.dataset.tool===t));
    setCursor(null);
    setStatusHint(t==='wire' ? T('导线工具: 从引脚单击开始, 依次单击转折点, 点击另一引脚结束') : null);
    invalidate();
  }
  function setStatusHint(txt){
    const el=document.getElementById('stHint');
    if (el) el.textContent = txt!==undefined? txt : (app.state.mode!=='circuit'? T('该模式为只读视图 — 切回「电路模式」编辑电路 (平移: 拖动/Alt+拖动, 缩放: 滚轮)') : T('拖入元件开始搭建电路 · 拖动引脚可拉出导线'));
  }
  function isSel(kind,id){ return W.selection.some(s=>s.kind===kind&&s.id===id); }
  /* ── 自适应视图 ── */
  function fitView(){
    resize();
    const S=app.state.circuit;
    if (!S.elements.length && !S.wires.length){
      Object.assign(W.view,{x:400,y:280,zoom:1});
      updateZoomLabel();
      invalidate();
      return;
    }
    let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;
    for (const el of S.elements){
      const d=TYPES[el.type];
      x1=Math.min(x1,el.x-(d.bw||60)); x2=Math.max(x2,el.x+(d.bw||60));
      y1=Math.min(y1,el.y-40); y2=Math.max(y2,el.y+50);
    }
    for (const w of S.wires) for (const p of w.pts){
      x1=Math.min(x1,p.x); x2=Math.max(x2,p.x); y1=Math.min(y1,p.y); y2=Math.max(y2,p.y);
    }
    const bw=Math.max(x2-x1,120), bh=Math.max(y2-y1,120);
    const useW = app.state.mode==='compare'? W.w/2 : W.w;
    W.view.zoom=clamp(Math.min((useW-80)/bw, (W.h-100)/bh), 0.15, 2.2);
    W.view.x=(x1+x2)/2; W.view.y=(y1+y2)/2;
    updateZoomLabel();
    invalidate();
  }

  function exportPNG(){
    const S=app.state.circuit;
    if (!S.elements.length){ app.toast(T('电路为空, 无法导出'),'warn'); return; }
    let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;
    for (const el of S.elements){
      const d=TYPES[el.type];
      x1=Math.min(x1,el.x-(d.bw||60)); x2=Math.max(x2,el.x+(d.bw||60));
      y1=Math.min(y1,el.y-58); y2=Math.max(y2,el.y+64);
    }
    for (const w of S.wires) for (const p of w.pts){
      x1=Math.min(x1,p.x-20); x2=Math.max(x2,p.x+20);
      y1=Math.min(y1,p.y-34); y2=Math.max(y2,p.y+34);
    }
    const saved={zoom:W.view.zoom, x:W.view.x, y:W.view.y};
    const bw=Math.max(x2-x1,160), bh=Math.max(y2-y1,160);
    W.view.zoom=clamp(Math.min((W.w-60)/bw,(W.h-60)/bh),0.15,3);
    W.view.x=(x1+x2)/2; W.view.y=(y1+y2)/2;
    render(performance.now());
    const out=document.createElement('canvas');
    out.width=canvas.width; out.height=canvas.height;
    out.getContext('2d').drawImage(canvas,0,0);
    W.view.zoom=saved.zoom; W.view.x=saved.x; W.view.y=saved.y;
    render(performance.now());
    out.toBlob(b=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(b); a.download='circuit.png'; a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    });
    app.toast(T('原理图已导出为 PNG'),'ok');
  }

  resize();
  invalidate();

  return {
    W,
    setTool, zoomBy, fitView, invalidate, exportPNG,
    placeAt, deleteSelection, rotateSelection, copySelection, pasteClipboard,
    get selection(){ return W.selection; },
    set selection(v){ W.selection=v; invalidate(); },
    get armed(){ return W.armed; },
    set armed(v){ W.armed=v; setCursor(null); invalidate(); },
    get tool(){ return W.tool; },
    view: W.view,
  };
}

CL.workbench = { create };
})();
