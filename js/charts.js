/* ═════════ charts.js — 轻量 canvas 图表 (I-V / 波形 / Bode) ═════════ */
(function(){
'use strict';
const CL = window.CL;
const { fmt, clamp } = CL.util;

const AX='#7e8ea0', GRID='#1c242e', GRID2='#141d27', TXT='#8fa1b5', HL='#ffd166';

function niceTicks(min, max, n){
  if (!isFinite(min)||!isFinite(max)||min===max) return [min];
  const span=max-min, step0=span/Math.max(1,n);
  const mag=Math.pow(10,Math.floor(Math.log10(step0)));
  let step=mag;
  for (const m of [1,2,2.5,5,10]) if (step0<=m*mag){ step=m*mag; break; }
  const t=[];
  for (let v=Math.ceil(min/step)*step; v<=max*1.0001; v+=step) t.push(Math.abs(v)<step*1e-6?0:v);
  return t;
}
function logTicks(min,max){
  const t=[];
  const d0=Math.floor(Math.log10(min)), d1=Math.ceil(Math.log10(max));
  for (let d=d0; d<=d1; d++)
    for (const m of [1,2,5]){
      const v=m*Math.pow(10,d);
      if (v>=min*0.999 && v<=max*1.001) t.push(v);
    }
  return t.length? t : [min];
}

class Chart{
  constructor(canvas, opts={}){
    this.cv=canvas; this.o=opts;
    this.series=[]; this.markers=[]; this.hlines=[]; this.vlines=[];
    this.hover=null; this.group=null;
    this.pad={l:56,r:14,t:12,b:30};
    this.xRange=null; this.yRange=null;
    this.onHover=null;
    const cv=this.cv;
    cv.addEventListener('mousemove', e=>{
      const r=cv.getBoundingClientRect();
      this.hover={x:e.clientX-r.left, y:e.clientY-r.top};
      if (this.group) for (const c of this.group) if (c!==this && c.hover===null){ c.hover={x:this.hover.x}; c.draw(); }
      this.draw();
      if (this.onHover) this.onHover(this.readout());
    });
    cv.addEventListener('mouseleave', ()=>{
      this.hover=null;
      if (this.group) for (const c of this.group) if (c!==this && c.hover){ c.hover=null; c.draw(); }
      this.draw();
      if (this.onHover) this.onHover(null);
    });
    if (window.ResizeObserver){
      new ResizeObserver(()=>{ this.fit(); this.draw(); }).observe(cv);
    }
  }
  fit(){
    const dpr=window.devicePixelRatio||1;
    const w=this.cv.clientWidth||300, h=this.cv.clientHeight||180;
    if (this.cv.width!==Math.round(w*dpr) || this.cv.height!==Math.round(h*dpr)){
      this.cv.width=Math.round(w*dpr); this.cv.height=Math.round(h*dpr);
    }
  }
  setData(series, opt={}){
    this.series=series||[];
    this.markers=opt.markers||[];
    this.hlines=opt.hlines||[];
    this.vlines=opt.vlines||[];
    this.xLog=opt.xLog||false;
    this.yLog=opt.yLog||false;
    this.xLabel=opt.xLabel||''; this.yLabel=opt.yLabel||'';
    this.xRange=opt.xRange||null; this.yRange=opt.yRange||null;
    this.draw();
  }
  extents(){
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
    for (const s of this.series){
      if (!s.x) continue;
      for (let i=0;i<s.x.length;i++){
        const x=s.x[i], y=s.y[i];
        if (!isFinite(x)||!isFinite(y)) continue;
        if (s.filter && !s.filter(y)) continue;
        xmin=Math.min(xmin,x); xmax=Math.max(xmax,x);
        ymin=Math.min(ymin,y); ymax=Math.max(ymax,y);
      }
    }
    for (const m of this.markers){
      if (isFinite(m.x)){ xmin=Math.min(xmin,m.x); xmax=Math.max(xmax,m.x); }
      if (isFinite(m.y)){ ymin=Math.min(ymin,m.y); ymax=Math.max(ymax,m.y); }
    }
    for (const h of this.hlines){ if (isFinite(h.y)){ ymin=Math.min(ymin,h.y); ymax=Math.max(ymax,h.y); } }
    for (const v of this.vlines){ if (isFinite(v.x)){ xmin=Math.min(xmin,v.x); xmax=Math.max(xmax,v.x); } }
    if (this.xRange){ xmin=this.xRange[0]; xmax=this.xRange[1]; }
    if (this.yRange){ ymin=this.yRange[0]; ymax=this.yRange[1]; }
    if (!isFinite(xmin)){ xmin=0; xmax=1; }
    if (!isFinite(ymin)){ ymin=0; ymax=1; }
    if (xmax===xmin){ xmax=xmin+1; }
    if (ymax===ymin){ ymax=ymin+ (Math.abs(ymin)>0? Math.abs(ymin)*0.5:1); }
    if (!this.yRange && !(this.o.fixY)){
      const padY=(ymax-ymin)*0.08; ymin-=padY; ymax+=padY;
    }
    if (this.xLog){ if (xmin<=0) xmin=1e-6; if (xmax<=xmin) xmax=xmin*10; }
    if (this.yLog){ if (ymin<=0) ymin=1e-15; if (ymax<=ymin) ymax=ymin*100; }
    return {xmin,xmax,ymin,ymax};
  }
  X(x, E){ return this.xLog
    ? this.pad.l + (Math.log10(clamp(x,E.xmin,E.xmax))-Math.log10(E.xmin))/(Math.log10(E.xmax)-Math.log10(E.xmin))*(this.W-this.pad.l-this.pad.r)
    : this.pad.l + (x-E.xmin)/(E.xmax-E.xmin)*(this.W-this.pad.l-this.pad.r); }
  Y(y, E){ return this.yLog
    ? this.H-this.pad.b - (Math.log10(clamp(y,E.ymin,E.ymax))-Math.log10(E.ymin))/(Math.log10(E.ymax)-Math.log10(E.ymin))*(this.H-this.pad.t-this.pad.b)
    : this.H-this.pad.b - (y-E.ymin)/(E.ymax-E.ymin)*(this.H-this.pad.t-this.pad.b); }
  invX(px, E){ return this.xLog
    ? Math.pow(10, Math.log10(E.xmin) + (px-this.pad.l)/(this.W-this.pad.l-this.pad.r)*(Math.log10(E.xmax)-Math.log10(E.xmin)))
    : E.xmin + (px-this.pad.l)/(this.W-this.pad.l-this.pad.r)*(E.xmax-E.xmin); }

  draw(){
    this.fit();
    const dpr=window.devicePixelRatio||1;
    const ctx=this.cv.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const w=this.cv.clientWidth||300, h=this.cv.clientHeight||180;
    this.W=w; this.H=h;
    ctx.clearRect(0,0,w,h);
    ctx.font='10px Consolas,monospace';
    const E=this.extents();

    /* plot frame */
    ctx.strokeStyle='#232d3a'; ctx.lineWidth=1;
    ctx.strokeRect(this.pad.l, this.pad.t, w-this.pad.l-this.pad.r, h-this.pad.t-this.pad.b);
    ctx.save();
    ctx.beginPath(); ctx.rect(this.pad.l, this.pad.t, w-this.pad.l-this.pad.r, h-this.pad.t-this.pad.b);
    ctx.clip();

    /* grid */
    const xt = this.xLog? logTicks(E.xmin,E.xmax) : niceTicks(E.xmin,E.xmax,6);
    const yt = this.yLog? logTicks(E.ymin,E.ymax) : niceTicks(E.ymin,E.ymax,5);
    ctx.strokeStyle=GRID; ctx.lineWidth=1;
    for (const x of xt){ const px=this.X(x,E); ctx.beginPath(); ctx.moveTo(px,this.pad.t); ctx.lineTo(px,h-this.pad.b); ctx.stroke(); }
    for (const y of yt){ const py=this.Y(y,E); ctx.beginPath(); ctx.moveTo(this.pad.l,py); ctx.lineTo(w-this.pad.r,py); ctx.stroke(); }

    /* hlines / vlines */
    for (const hl of this.hlines){
      const py=this.Y(hl.y,E);
      ctx.strokeStyle=hl.color||'#3a4a5c'; ctx.setLineDash(hl.dash||[5,4]); ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.moveTo(this.pad.l,py); ctx.lineTo(w-this.pad.r,py); ctx.stroke();
      ctx.setLineDash([]);
      if (hl.label){ ctx.fillStyle=hl.color||TXT; ctx.textAlign='right'; ctx.fillText(hl.label, w-this.pad.r-4, py-4); }
    }
    for (const vl of this.vlines){
      const px=this.X(vl.x,E);
      ctx.strokeStyle=vl.color||'#3a4a5c'; ctx.setLineDash(vl.dash||[5,4]); ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.moveTo(px,this.pad.t); ctx.lineTo(px,h-this.pad.b); ctx.stroke();
      ctx.setLineDash([]);
      if (vl.label){ ctx.fillStyle=vl.color||TXT; ctx.textAlign='left'; ctx.fillText(vl.label, px+4, this.pad.t+10); }
    }

    /* series */
    for (const s of this.series){
      if (!s.x || s.x.length<1) continue;
      ctx.strokeStyle=s.color||'#4cc2ff'; ctx.lineWidth=s.width||1.6;
      ctx.setLineDash(s.dash||[]);
      ctx.globalAlpha=s.alpha??1;
      if (s.fill){
        ctx.beginPath();
        let started=false;
        for (let i=0;i<s.x.length;i++){
          if (!isFinite(s.y[i])) continue;
          const px=this.X(s.x[i],E), py=this.Y(s.y[i],E);
          started? ctx.lineTo(px,py) : (ctx.moveTo(px,py), started=true);
        }
        ctx.lineTo(this.X(s.x[s.x.length-1],E), this.Y(0,E) ?? h-this.pad.b);
        ctx.closePath(); ctx.fillStyle=s.fill; ctx.fill();
      }
      ctx.beginPath();
      let started=false;
      for (let i=0;i<s.x.length;i++){
        if (!isFinite(s.x[i])||!isFinite(s.y[i])||(s.filter&&!s.filter(s.y[i]))){ started=false; continue; }
        const px=this.X(s.x[i],E), py=this.Y(s.y[i],E);
        if (Math.abs(px-this.pad.l)<0.01) started=false;
        started? ctx.lineTo(px,py) : (ctx.moveTo(px,py), started=true);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha=1;
      /* 端点标记 */
      if (s.endDot){
        for (let i=s.x.length-1;i>=0;i--){
          if (isFinite(s.y[i])){
            const px=this.X(s.x[i],E), py=this.Y(s.y[i],E);
            ctx.beginPath(); ctx.arc(px,py,3,0,Math.PI*2); ctx.fillStyle=s.color||'#4cc2ff'; ctx.fill();
            ctx.fillStyle=TXT; ctx.textAlign='left';
            ctx.fillText(s.endLabel || fmt(s.y[i],this.o.yUnit||'',2), px+6, py-4);
            break;
          }
        }
      }
    }

    /* markers (Q 点等) */
    for (const m of this.markers){
      if (!isFinite(m.x)||!isFinite(m.y)) continue;
      const px=this.X(m.x,E), py=this.Y(m.y,E);
      ctx.beginPath(); ctx.arc(px,py,4.5,0,Math.PI*2);
      ctx.fillStyle=m.color||HL; ctx.fill();
      ctx.strokeStyle='#0a0e13'; ctx.lineWidth=1.5; ctx.stroke();
      if (m.label){
        ctx.fillStyle=m.color||HL; ctx.font='10.5px Consolas,monospace';
        ctx.textAlign= m.align||'left'; ctx.textBaseline='bottom';
        ctx.fillText(m.label, px+(m.dx??7), py+(m.dy??-6));
      }
    }
    ctx.restore();

    /* 轴刻度文字 */
    ctx.fillStyle=TXT; ctx.font='9.5px Consolas,monospace';
    ctx.textAlign='center'; ctx.textBaseline='top';
    let lastPx=-1e9;
    for (const x of xt){
      const px=this.X(x,E); if (px<this.pad.l-1||px>w-this.pad.r+1) continue;
      if (px-lastPx<30) continue;
      lastPx=px;
      ctx.fillText(fmtTick(x,this.xLog), px, h-this.pad.b+5);
    }
    ctx.textAlign='right'; ctx.textBaseline='middle';
    lastPx=-1e9;
    for (const y of yt){
      const py=this.Y(y,E); if (py<this.pad.t-1||py>h-this.pad.b+1) continue;
      if (Math.abs(py-lastPx)<11) continue;
      lastPx=py;
      ctx.fillText(fmtTick(y,this.yLog&&yt.length>8), this.pad.l-5, py);
    }
    /* 轴标题 */
    if (this.xLabel){ ctx.textAlign='right'; ctx.fillStyle=AX; ctx.fillText(this.xLabel, w-this.pad.r, h-6); }
    if (this.yLabel){ ctx.textAlign='left'; ctx.fillStyle=AX; ctx.fillText(this.yLabel, 4, this.pad.t-2+6); }

    /* hover crosshair + tooltip */
    if (this.hover){
      const hx=clamp(this.hover.x, this.pad.l, w-this.pad.r);
      const xv=this.invX(hx,E);
      ctx.strokeStyle='rgba(255,209,102,.45)'; ctx.setLineDash([3,3]);
      ctx.beginPath(); ctx.moveTo(hx,this.pad.t); ctx.lineTo(hx,h-this.pad.b); ctx.stroke();
      ctx.setLineDash([]);
      /* 最近数据点 */
      let best=null;
      for (const s of this.series){
        if (!s.x) continue;
        for (let i=0;i<s.x.length;i++){
          if (!isFinite(s.x[i])||!isFinite(s.y[i])) continue;
          const px=this.X(s.x[i],E);
          const dx=Math.abs(px-hx);
          if (!best || dx<best.dx) best={s,i,dx,px,py:this.Y(s.y[i],E),x:s.x[i],y:s.y[i]};
        }
      }
      if (best && best.dx<30){
        ctx.beginPath(); ctx.arc(best.px,best.py,3.5,0,Math.PI*2);
        ctx.strokeStyle=best.s.color||HL; ctx.lineWidth=1.5; ctx.stroke();
      }
      this.hoverPt=best;
    }
  }
  readout(){
    if (!this.hover || !this.hoverPt) return null;
    const p=this.hoverPt;
    const realY = p.s.realY && p.s.realY[p.i]!==undefined ? p.s.realY[p.i] : p.y;
    return {x:p.x, y:realY, label:(p.s.label?p.s.label+' ':'')};
  }
}

function fmtTick(v, log){
  if (log){
    const a=Math.abs(v);
    if (a===0) return '0';
    if (a>=1e5||a<1e-2) return v.toExponential(0).replace('e+','e');
    return (+v.toPrecision(2)).toString();
  }
  const a=Math.abs(v);
  if (a===0) return '0';
  if (a>=1e5||a<1e-3) return v.toExponential(0);
  if (a>=1) return (+v.toPrecision(3)).toString();
  return (+v.toPrecision(2)).toString();
}

/* 同步 hover 组 */
function group(...charts){ for (const c of charts) c.group=charts; }

CL.charts = { Chart, niceTicks, logTicks, group };
})();
