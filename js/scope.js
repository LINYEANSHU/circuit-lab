/* ═════════ scope.js — 示波器浮窗: 标尺格 + 多通道 + 自动 V/div + 测量读数 ═════════ */
(function(){
'use strict';
const CL = window.CL;
const { fmt } = CL.util;
const T = CL.I18N.t;

const CH_COLORS = ['#ffd166','#4dd0e1','#cf8df0','#3ddba6'];
const CH_NAMES  = ['CH1','CH2','CH3','CH4'];
let root=null, cv=null, ctx=null;
let open=false, built=false, frozen=false;
let chs=[null,null,null,null];
let periods=8, data=null, lastTraces=[];
let debT=null;
/* 双游标测量: curA/curB = 时间(秒) 或 null; curTool=待放置游标; dragCur=拖拽中 */
let curA=null, curB=null, curTool=null, dragCur=null;

function build(){
  root=document.createElement('div');
  root.id='scopeOverlay';
  root.innerHTML=`
    <div class="scope-panel">
      <div class="scope-head">
        <span class="scope-title">${T('Oscilloscope <span>示波器</span>')}</span>
        <span class="chip info" id="scFreq">—</span>
        <div class="rrow" style="margin:0;width:210px"><label style="width:auto">${T('周期数')}</label>
          <input type="range" id="scPeriods" min="4" max="16" step="1" value="${periods}">
          <span class="rval" id="scPeriodsV">${periods}</span></div>
        <button class="btn" id="scHold" aria-pressed="false" title="${T('冻结当前波形，便于游标精确测量')}">${T('⏸ 冻结')}</button>
        <button class="btn" id="scClose" style="min-width:56px">${T('关闭')}</button>
      </div>
      <div class="scope-body">
        <div class="scope-cv"><canvas id="scopeCv"></canvas></div>
        <div class="scope-side" id="scSide"></div>
      </div>
    </div>`;
  document.body.appendChild(root);
  cv=root.querySelector('#scopeCv');
  ctx=cv.getContext('2d');
  root.querySelector('#scHold').addEventListener('click', ()=>setHold(!frozen));
  root.querySelector('#scClose').addEventListener('click', close);
  root.addEventListener('pointerdown', e=>{ if (e.target===root) close(); });
  const slider=root.querySelector('#scPeriods');
  slider.addEventListener('input', e=>{
    root.querySelector('#scPeriodsV').textContent=e.target.value;
  });
  /* 拖动时只预览周期数，松手后再求解 4000 步。 */
  slider.addEventListener('change', e=>{
    periods=+e.target.value;
    if (!frozen) refresh();
  });
  /* 游标: 画布单击放置 / 拖拽微调 */
  cv.addEventListener('pointerdown', e=>{
    if (!data || !data.tr.t.length) return;
    const r=cv.getBoundingClientRect();
    const px=e.clientX-r.left;
    if (curTool){
      const t=pxToT(px);
      if (t!=null){ if (curTool==='A') curA=t; else curB=t; }
      curTool=null; updateCurButtons(); draw(); updateCursorReadout();
      return;
    }
    const hit=nearCursor(px);
    if (hit){ dragCur=hit; try{ cv.setPointerCapture(e.pointerId); }catch(err){} }
  });
  cv.addEventListener('pointermove', e=>{
    if (!dragCur || !data || !data.tr.t.length) return;
    const r=cv.getBoundingClientRect();
    const t=pxToT(e.clientX-r.left);
    if (t!=null){ if (dragCur==='A') curA=t; else curB=t; draw(); updateCursorReadout(); }
  });
  cv.addEventListener('pointerup', ()=>{ dragCur=null; });
  cv.addEventListener('pointerleave', ()=>{ dragCur=null; });
  buildSide();
  window.addEventListener('resize', ()=>{ if (open) draw(); });
  built=true;
}
function buildSide(){
  const side=root.querySelector('#scSide');
  const app=window.__app;
  const opts=app? CL.panels.traceOptions():[];
  side.innerHTML=CH_NAMES.map((nm,i)=>`
    <div class="scope-ch" style="--chc:${CH_COLORS[i]}">
      <div class="scope-ch-head">
        <span class="ch-dot"></span><b>${nm}</b>
        <select data-ch="${i}"><option value="">${T('关闭通道')}</option>${optsHtml(opts)}</select>
      </div>
      <div class="scope-ch-read" id="scRead${i}">—</div>
    </div>`).join('')+
    `<div style="display:flex;gap:6px;margin:10px 0 6px;flex-wrap:wrap">
      <button class="btn" id="scCurA" style="min-width:64px">${T('游标 A')}</button>
      <button class="btn" id="scCurB" style="min-width:64px">${T('游标 B')}</button>
      <button class="btn" id="scCurClr" style="min-width:52px">${T('清除')}</button>
      <button class="btn" id="scCycle" disabled>${T('标出周期')}</button>
      <button class="btn" id="scCsv" style="min-width:70px">${T('导出 CSV')}</button>
    </div>
    <div id="scCurRead" style="font-size:11px;line-height:1.8;min-height:20px"></div>
    <div class="note">${T('每通道独立量程 (V/div 或 A/div)。时基按最高信号源频率设置，修改电路后自动刷新。')}</div>`;
  side.querySelectorAll('[data-ch]').forEach(sel=>{
    sel.value = chs[+sel.dataset.ch]||'';
    sel.addEventListener('change', ()=>{
      chs[+sel.dataset.ch]=sel.value||null;
      if (!frozen) refresh();
    });
  });
  side.querySelector('#scCurA').addEventListener('click', ()=>{ curTool = curTool==='A'? null:'A'; updateCurButtons(); });
  side.querySelector('#scCurB').addEventListener('click', ()=>{ curTool = curTool==='B'? null:'B'; updateCurButtons(); });
  side.querySelector('#scCurClr').addEventListener('click', ()=>{ curA=curB=null; curTool=null; updateCurButtons(); draw(); updateCursorReadout(); });
  side.querySelector('#scCycle').addEventListener('click', ()=>{
    if (!data?.cycle) return;
    [curA,curB]=data.cycle;
    curTool=null; updateCurButtons(); draw(); updateCursorReadout();
  });
  side.querySelector('#scCsv').addEventListener('click', exportCsv);
  updateCursorReadout();
}
function updateCurButtons(){
  if (!root) return;
  const a=root.querySelector('#scCurA'), b=root.querySelector('#scCurB');
  if (a) a.classList.toggle('primary', curTool==='A');
  if (b) b.classList.toggle('primary', curTool==='B');
}
function optsHtml(opts){
  return opts.map(o=>{
    const g=o.type==='node'?'V':(o.sub==='i'?'I':(o.sub==='v'?'vD':'vC'));
    return `<option value="${o.key}">[${g}] ${o.label.replace(/<[^>]+>/g,'')}</option>`;
  }).join('');
}
function rebuildSide(){
  /* 信号列表随电路变化 — 保留已选 */
  const side=root.querySelector('#scSide');
  const keep=chs.slice();
  buildSide();
  const sels=side.querySelectorAll('[data-ch]');
  sels.forEach((sel,i)=>{ sel.value=keep[i]||''; });
  updateCursorReadout();
}

function setHold(flag){
  frozen=!!flag;
  if (root) root.querySelectorAll('#scPeriods, [data-ch]').forEach(el=>{ el.disabled=frozen; });
  const btn=root && root.querySelector('#scHold');
  if (btn){
    btn.classList.toggle('frozen', frozen);
    btn.setAttribute('aria-pressed', String(frozen));
    btn.textContent = frozen ? T('▶ 继续') : T('⏸ 冻结');
  }
  if (!frozen && open){ rebuildSide(); refresh(); }
  else if (open) draw();
}
function isOpen(){ return open; }
function toggle(){ open? close() : show(); }
function show(){
  if (!built) build();
  root.classList.remove('hidden');
  open=true;
  const app=window.__app;
  if (!chs.some(c=>c)){
    const opts=CL.panels.traceOptions();
    const nodes=opts.filter(o=>o.type==='node');
    const iTr=opts.find(o=>o.sub==='i');
    chs[0]=nodes[0]?nodes[0].key:null;
    chs[1]=nodes[1]?nodes[1].key:null;
    chs[2]=iTr?iTr.key:null;
  }
  if (!frozen){
    rebuildSide();
    refresh();
  } else {
    draw();
  }
}
function close(){ open=false; root.classList.add('hidden'); }

function scheduleRefresh(){
  if (frozen) return;
  clearTimeout(debT);
  debT=setTimeout(()=>{ if (open && !frozen) { rebuildSide(); refresh(); } }, 260);
}

function refresh(){
  const app=window.__app, st=app?app.state:null;
  if (!st || !st.net || !st.dc || !st.dc.ok){
    data=null; draw(); setFreq(null); updateReadouts(); updateCursorReadout(); return;
  }
  let fmax=0;
  for (const e of st.circuit.elements){
    if ((CL.util.isVSourceType(e.type)||e.type==='idc') && (e.params.ac||0)>0 && (e.params.freq||0)>fmax)
      fmax=e.params.freq;
  }
  setFreq(fmax||null);
  if (!fmax) fmax=1000;
  const tstop=periods/fmax;
  const opts=CL.panels.traceOptions();
  const seen=new Set();
  const traces=chs.map(k=>k?opts.find(o=>o.key===k):null)
    .filter(t=>{ if(!t||seen.has(t.key)) return false; seen.add(t.key); return true; });
  const tr=CL.solver.runTransient(st.circuit, st.net, st.dc, st.settings.T,
    {tstop, steps:4000, traces:traces.map(t=>({key:t.key,type:t.type,ref:t.ref,sub:t.sub}))});
  data={tr, traces, tstop, f:fmax};
  draw();
  updateReadouts();
  updateCursorReadout();
}

function setFreq(f){
  const el=root.querySelector('#scFreq');
  if (el) el.textContent = f? T('信号源 {f}', {f:fmt(f,'Hz',2)}) : T('无 AC 信号源');
}

function fitCanvas(){
  const box=cv.parentElement.getBoundingClientRect();
  const dpr=window.devicePixelRatio||1;
  const w=Math.max(200,box.width), h=Math.max(160,box.height);
  if (cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){
    cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr);
  }
  cv.style.width=w+'px'; cv.style.height=h+'px';
  return {w,h,dpr};
}

function niceStep(x){
  if (!(x>0)) return 1;
  const mag=Math.pow(10,Math.floor(Math.log10(x)));
  for (const m of [1,2,5]) if (x<=m*mag) return m*mag;
  return 10*mag;
}

function draw(){
  if (!root) return;
  const {w,h,dpr}=fitCanvas();
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle='#070b0d'; ctx.fillRect(0,0,w,h);
  /* 标尺格 10×8 */
  const DIVX=10, DIVY=8, dw=w/DIVX, dh=h/DIVY;
  ctx.strokeStyle='rgba(61,219,166,.09)'; ctx.lineWidth=1;
  for (let i=1;i<DIVX;i++){ ctx.beginPath(); ctx.moveTo(i*dw,0); ctx.lineTo(i*dw,h); ctx.stroke(); }
  for (let i=1;i<DIVY;i++){ ctx.beginPath(); ctx.moveTo(0,i*dh); ctx.lineTo(w,i*dh); ctx.stroke(); }
  ctx.strokeStyle='rgba(61,219,166,.22)';
  ctx.beginPath(); ctx.moveTo(w/2,0); ctx.lineTo(w/2,h); ctx.moveTo(0,h/2); ctx.lineTo(w,h/2); ctx.stroke();
  /* 中轴刻度 */
  ctx.strokeStyle='rgba(61,219,166,.35)';
  for (let i=0;i<=DIVX;i+=1){
    for (let k=-2;k<=2;k++){
      if (k===0) continue;
      const x=i*dw, y=h/2+k*dh/10;
      ctx.beginPath(); ctx.moveTo(x-2,y); ctx.lineTo(x+2,y); ctx.stroke();
    }
  }
  if (!data){ msg(T('加载电路并求解 DC 后显示波形')); return; }
  const {tr, traces}=data;
  /* 波形: 每通道独立 V/div, 共享中线 */
  ctx.save();
  for (let ci=0; ci<traces.length; ci++){
    const t=traces[ci];
    const yArr=data.tr.traces.get(t.key)||[];
    if (!yArr.length) continue;
    let mx=1e-12;
    for (const v of yArr) mx=Math.max(mx,Math.abs(v));
    const vdiv=niceStep(mx/3.6);          // 峰值约占 3.6 格
    const pxPerV=(dh)/vdiv;               // 每格 dh 像素
    const tArr=data.tr.t, t0=tArr[0]||0, t1=tArr[tArr.length-1]||1;
    const chIdx=chs.indexOf(t.key);
    ctx.strokeStyle=CH_COLORS[chIdx>=0? chIdx:ci];
    ctx.lineWidth=1.8;
    ctx.shadowColor=ctx.strokeStyle; ctx.shadowBlur=6;
    ctx.beginPath();
    for (let i=0;i<tArr.length;i++){
      const x=(tArr[i]-t0)/(t1-t0)*w;
      const y=h/2 - yArr[i]*pxPerV;
      i? ctx.lineTo(x,y) : ctx.moveTo(x,y);
    }
    ctx.stroke();
    ctx.shadowBlur=0;
    /* V/div 标注 (左上角, 随通道色) */
    ctx.font='10px Consolas,monospace'; ctx.fillStyle=ctx.strokeStyle; ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(`${CH_NAMES[chIdx]}  ${fmt(vdiv,chUnit(t),2)}/div`, 8+ci*118, 6);
  }
  ctx.restore();
  /* 双游标线 */
  for (const [cur,col,nm] of [[curA,'#ff7066','A'],[curB,'#4dd0e1','B']]){
    if (cur==null) continue;
    const tArr=data.tr.t;
    if (!tArr.length) continue;
    const t0=tArr[0], t1=tArr[tArr.length-1];
    if (cur<t0||cur>t1) continue;
    const x=(cur-t0)/(t1-t0)*w;
    ctx.strokeStyle=col; ctx.lineWidth=1.2; ctx.setLineDash([4,3]);
    ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,h); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle=col; ctx.font='10px Consolas,monospace'; ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(nm, x+3, 6);
  }
  /* 时基 */
  ctx.font='10px Consolas,monospace'; ctx.fillStyle='#5c6e60'; ctx.textAlign='right'; ctx.textBaseline='bottom';
  ctx.fillText(fmt(data.tstop/DIVX,'s',2)+'/div', w-6, h-4);
  if (frozen){
    ctx.save();
    const tag=T('HOLD · 已冻结');
    ctx.font='600 10.5px Consolas,monospace';
    const tw=ctx.measureText(tag).width+16;
    ctx.fillStyle='rgba(255,209,102,.16)';
    ctx.strokeStyle='#ffd166';
    ctx.lineWidth=1;
    ctx.beginPath(); ctx.roundRect(w-tw-8,6,tw,20,5); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#ffd166'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(tag, w-tw/2-8, 16.5);
    ctx.restore();
  }
}
function msg(t){
  const {w,h}=fitCanvas();
  ctx.fillStyle='#4a5a52'; ctx.font='13px Segoe UI,sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(t, w/2, h/2);
}

function stats(y){
  if (!y||!y.length) return null;
  let mn=Infinity,mx=-Infinity,sum=0,sq=0;
  for (const v of y){ mn=Math.min(mn,v); mx=Math.max(mx,v); sum+=v; sq+=v*v; }
  const n=y.length;
  /* 在线性插值后的上穿点读周期；忽略直流信号的浮点抖动。 */
  const avg=sum/n, t=data.tr.t;
  let first,prev,last,count=0;
  if (mx-mn>1e-12*Math.max(1,Math.abs(avg))){
    for (let i=1;i<n;i++) if (y[i-1]<avg && y[i]>=avg){
      prev=last;
      last=t[i-1]+(t[i]-t[i-1])*(avg-y[i-1])/(y[i]-y[i-1]);
      if (count===0) first=last;
      count++;
    }
  }
  const f=count>=2 && last>first ? (count-1)/(last-first) : 0;
  return {vpp:mx-mn, avg, rms:Math.sqrt(sq/n), f, cycle:count>=2&&last>prev?[prev,last]:null};
}

/* ── 游标测量 ── */
function tRange(){
  const t = data? data.tr.t : null;
  return (t && t.length)? [t[0], t[t.length-1]] : null;
}
function tToPx(tc){
  const r=tRange(); if (!r || r[1]===r[0]) return null;
  return (tc-r[0])/(r[1]-r[0])*(cv.clientWidth||600);
}
function pxToT(px){
  const r=tRange(); if (!r || r[1]===r[0]) return null;
  const w=cv.clientWidth||600;
  const f=px/w;
  if (f<-0.02||f>1.02) return null;
  return r[0]+Math.min(1,Math.max(0,f))*(r[1]-r[0]);
}
function nearCursor(px){
  for (const [cur,nm] of [[curA,'A'],[curB,'B']]){
    if (cur==null) continue;
    const x=tToPx(cur);
    if (x!=null && Math.abs(x-px)<8) return nm;
  }
  return null;
}
/* 时间 tc 处的通道值 (波形均匀采样 + 线性插值); 超范围返回 null */
function sampleAt(key, tc){
  if (!data || tc==null) return null;
  const t=data.tr.t, y=data.tr.traces.get(key);
  if (!y||!y.length) return null;
  const t0=t[0], t1=t[t.length-1];
  if (tc<t0||tc>t1) return null;
  const n=t.length;
  if (n===1) return y[0];
  const f=(tc-t0)/(t1-t0)*(n-1);
  const i=Math.min(n-2, Math.max(0, Math.floor(f)));
  const r=f-i;
  return y[i]*(1-r)+y[i+1]*r;
}
function chUnit(t){ return t.type==='node'? 'V' : (t.sub==='i'? 'A':'V'); }
function updateCursorReadout(){
  if (!root) return;
  const el=root.querySelector('#scCurRead');
  if (!el) return;
  if (!data){ el.innerHTML=`<span class="dim">${T('加载电路并求解后可用游标测量')}</span>`; return; }
  if (curA==null && curB==null){
    el.innerHTML=`<span class="dim">${T('点「游标 A/B」→ 在波形上单击放置; 拖动虚线可微调。')}</span>`;
    return;
  }
  const lineFor=(nm,tc,col)=>{
    if (tc==null) return `<b style="color:${col}">${nm}</b> <span class="dim">${T('未放置')}</span>`;
    let vs='';
    for (const t of data.traces){
      const v=sampleAt(t.key,tc);
      vs+=` <span style="color:${t.color||'#ccc'}">${v==null?'—':fmt(v,chUnit(t),3)}</span>`;
    }
    return `<b style="color:${col}">${nm}</b> @${fmt(tc,'s',3)} ${vs}`;
  };
  const rows=[lineFor('A',curA,'#ff7066'), lineFor('B',curB,'#4dd0e1')];
  if (curA!=null && curB!=null){
    const dt=curB-curA;
    let dvs='';
    for (const t of data.traces){
      const va=sampleAt(t.key,curA), vb=sampleAt(t.key,curB);
      if (va==null||vb==null) continue;
      dvs+=` <span style="color:${t.color||'#ccc'}">Δ${fmt(vb-va,chUnit(t),3)}</span>`;
    }
    rows.push(`<b>Δt</b> ${fmt(dt,'s',3)} · <b>1/Δt</b> ${dt!==0? fmt(1/dt,'Hz',3):'—'}${dvs?' · '+dvs:''}`);
  }
  el.innerHTML=rows.join('<br>');
}
/* 波形数据导出 CSV (t + 全部已选通道) */
function exportCsv(){
  if (!data || !data.tr.t.length) return;
  const t=data.tr.t;
  const keys=data.traces.map(x=>x.key);
  const head=['t_s'].concat(data.traces.map(x=>x.label.replace(/<[^>]+>/g,'').replace(/[",]/g,'')));
  let s=head.join(',')+'\n';
  for (let i=0;i<t.length;i++){
    s+=t[i].toPrecision(9);
    for (const k of keys){
      const y=data.tr.traces.get(k);
      s+=','+(y&&y[i]!==undefined? y[i].toPrecision(9):'');
    }
    s+='\n';
  }
  const blob=new Blob([s],{type:'text/csv'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='scope.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function updateReadouts(){
  const traces=data?.traces||[];
  const cycleBtn=root.querySelector('#scCycle');
  cycleBtn.disabled=true;
  cycleBtn.textContent=T('标出周期');
  cycleBtn.title=T('需要至少两次上穿平均值的波形');
  root.querySelector('#scCsv').disabled=!data?.tr.t.length;
  for (let i=0;i<4;i++){
    const el=root.querySelector('#scRead'+i);
    if (!el) continue;
    const key=chs[i];
    const t=key? traces.find(x=>x.key===key):null;
    if (!t){ el.textContent=key?'—':T('关闭通道'); continue; }
    const s=stats(data.tr.traces.get(t.key));
    if (s?.cycle && !data.cycle){
      data.cycle=s.cycle;
      cycleBtn.disabled=false;
      cycleBtn.textContent=CH_NAMES[i]+' · '+T('标出周期');
      cycleBtn.title=T('将游标 A 和 B 放在最后两次上穿平均值的位置');
    }
    const unit=chUnit(t);
    const fmean = v => Math.abs(v)<1e-9? '≈0' : fmt(v,unit,3);
    el.innerHTML = s? `
      <span>${unit==='A'?'Ipp':'Vpp'} <b>${fmt(s.vpp,unit,3)}</b></span>
      <span>${T('平均值')} <b>${fmean(s.avg)}</b></span>
      <span>${T('有效值')} <b>${fmt(s.rms,unit,3)}</b></span>
      <span>${T('频率')} <b>${s.f? fmt(s.f,'Hz',3):'—'}</b></span>` : '—';
  }
}

CL.scope = { isOpen, toggle, show, close, refresh, scheduleRefresh, setHold, isFrozen:()=>frozen };
})();
