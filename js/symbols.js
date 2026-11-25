/* ═════════ symbols.js — 标准电路符号绘制 (含小信号等效形式) ═════════
   所有符号在局部坐标系绘制: 引线沿 x 轴, 引脚在 ±30 (gnd 例外)          */
(function(){
'use strict';
const CL = window.CL;
const { TYPES, paramSummary, fmt } = CL.util;

const C_WIRE='#c9d6e4', C_ELEM='#e6edf5', C_FILL='#0d1319', C_SEL='#4cc2ff',
      C_HOT='#ffd166', C_DIM='#5c6e80', C_RED='#ff6b6b';

function ctx2(ctx){ ctx.lineCap='round'; ctx.lineJoin='round'; }

/* ── 基本图形 ── */
function lead(ctx,x1,x2){ ctx.beginPath(); ctx.moveTo(x1,0); ctx.lineTo(x2,0); ctx.stroke(); }

function drawResistor(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-18);
  ctx.beginPath(); ctx.moveTo(-18,0);
  const seg=(18*2)/6;
  for (let i=0;i<6;i++){
    const x0=-18+seg*i, x1=x0+seg;
    ctx.lineTo((x0+x1)/2, i%2===0?-8:8);
  }
  ctx.lineTo(18,0); ctx.stroke();
  lead(ctx,18,30);
}
function drawCapacitor(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-5); lead(ctx,5,30);
  ctx.beginPath(); ctx.moveTo(-5,-13); ctx.lineTo(-5,13);
  ctx.moveTo(5,-13); ctx.lineTo(5,13); ctx.stroke();
}
function drawInductor(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-20);
  ctx.beginPath();
  for (let i=0;i<4;i++){
    const x0=-20+i*10;
    ctx.arc(x0+5,0,5,Math.PI,0,false);
  }
  ctx.stroke();
  lead(ctx,20,30);
}
function drawVSource(ctx, sel, ac){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-16); lead(ctx,16,30);
  ctx.beginPath(); ctx.arc(0,0,16,0,Math.PI*2); ctx.stroke();
  ctx.save();
  ctx.fillStyle=sel?C_SEL:C_ELEM;
  ctx.font='700 12px Consolas,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
  if (ac){
    /* 正弦 */
    ctx.beginPath();
    for (let i=0;i<=24;i++){
      const x=-9+i*0.75, y=-6*Math.sin((x+9)/18*Math.PI*2);
      i? ctx.lineTo(x,y) : ctx.moveTo(x,y);
    }
    ctx.lineWidth=1.6; ctx.stroke();
  } else {
    ctx.fillText('+',8,-7); ctx.fillText('−',-8,-6);
    ctx.fillText('−',8,8); ctx.fillText('+',-8,8);
  }
  ctx.restore();
}
function drawISource(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-16); lead(ctx,16,30);
  ctx.beginPath(); ctx.arc(0,0,16,0,Math.PI*2); ctx.stroke();
  /* 箭头: 电流 a→b (从左到右) */
  ctx.beginPath(); ctx.moveTo(-9,0); ctx.lineTo(9,0); ctx.lineTo(3,-5);
  ctx.moveTo(9,0); ctx.lineTo(3,5); ctx.stroke();
}
function drawSwitch(ctx, sel, closed){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-14); lead(ctx,14,30);
  ctx.beginPath(); ctx.arc(-14,0,2.6,0,Math.PI*2); ctx.arc(14,0,2.6,0,Math.PI*2);
  ctx.fillStyle=sel?C_SEL:C_ELEM; ctx.fill();
  ctx.beginPath();
  if (closed){ ctx.moveTo(-14,0); ctx.lineTo(14,0); }
  else { ctx.moveTo(-14,0); ctx.lineTo(11,-13); }
  ctx.stroke();
  if (closed){
    ctx.beginPath(); ctx.moveTo(-14,0); ctx.lineTo(-11,-5);
    ctx.moveTo(14,0); ctx.lineTo(11,-5); ctx.stroke();
  }
}
function drawMeter(ctx, sel, letter){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-16); lead(ctx,16,30);
  ctx.beginPath(); ctx.arc(0,0,16,0,Math.PI*2); ctx.stroke();
  ctx.save();
  ctx.fillStyle=sel?C_SEL:C_ELEM;
  ctx.font='700 13px Consolas,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(letter,0,1);
  ctx.restore();
}
/* 理想运放: 三角形, 引脚 IN+(−30,−10) IN−(−30,10) OUT(30,0) */
function drawOpamp(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(-30,-10); ctx.lineTo(-18,-10);
  ctx.moveTo(-30,10);  ctx.lineTo(-18,10);
  ctx.moveTo(18,0);    ctx.lineTo(30,0);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-18,-16); ctx.lineTo(-18,16); ctx.lineTo(18,0); ctx.closePath();
  ctx.fillStyle=C_FILL; ctx.fill(); ctx.stroke();
  ctx.fillStyle=sel?C_SEL:C_ELEM;
  ctx.font='700 11px Consolas,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('+',-11,-7); ctx.fillText('−',-11,7);
}
function drawTransistor(ctx,el,sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM;
  ctx.lineWidth=2;
  ctx2(ctx);
  ctx.beginPath();
  ctx.arc(0,0,20,0,Math.PI*2);
  ctx.stroke();
  const bjt=el.type==='bjt', mos=el.type==='mosfet';
  const bar=bjt?-5:5, gate=mos?-5:bar;
  lead(ctx,-30,gate);
  ctx.beginPath();
  ctx.moveTo(20,-30); ctx.lineTo(20,-20); ctx.lineTo(bar,-8);
  ctx.moveTo(20,30); ctx.lineTo(20,20); ctx.lineTo(bar,8);
  ctx.moveTo(bar,-12); ctx.lineTo(bar,12);
  if (mos){ ctx.moveTo(gate,-10); ctx.lineTo(gate,10); }
  ctx.stroke();
  const p=el.params.polarity<0;
  if (bjt) p?arrowSeg(ctx,17,18,7,10):arrowSeg(ctx,7,10,17,18);
  else if (mos) p?arrowSeg(ctx,8,4,-1,4):arrowSeg(ctx,-1,4,8,4);
  else p?arrowSeg(ctx,gate,0,gate-9,0):arrowSeg(ctx,gate-9,0,gate,0);
}

function drawAnalogEquivalent(ctx,el,sel,r){
  ctx.strokeStyle=sel?C_SEL:C_HOT;
  ctx.fillStyle=C_FILL;
  ctx.lineWidth=1.6;
  ctx2(ctx);
  ctx.beginPath();
  if (el.type==='opampFinite'){
    ctx.moveTo(-30,-10); ctx.lineTo(-15,-10);
    ctx.moveTo(-30,10); ctx.lineTo(-15,10);
    ctx.moveTo(-24,-10); ctx.lineTo(-24,-6); ctx.lineTo(-27,-4); ctx.lineTo(-21,-2);
    ctx.lineTo(-27,0); ctx.lineTo(-21,2); ctx.lineTo(-27,4); ctx.lineTo(-24,6); ctx.lineTo(-24,10);
    ctx.moveTo(8,0); ctx.lineTo(12,0); ctx.lineTo(14,-4); ctx.lineTo(17,4); ctx.lineTo(20,-4);
    ctx.lineTo(23,4); ctx.lineTo(25,0); ctx.lineTo(30,0);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15,0); ctx.lineTo(-3,-14); ctx.lineTo(9,0); ctx.lineTo(-3,14); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle=sel?C_SEL:C_HOT;
    ctx.font='700 8px Consolas,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('A(s)',-3,0);
    return;
  }
  const gds=1/r.ro, driven=r.gm!==0;
  ctx.moveTo(-30,0); ctx.lineTo(-15,0);
  ctx.moveTo(20,-30); ctx.lineTo(20,-19); ctx.lineTo(-11,-19);
  ctx.moveTo(20,30); ctx.lineTo(20,19); ctx.lineTo(-11,19);
  if (gds>0){
    ctx.moveTo(20,-19); ctx.lineTo(20,-12); ctx.lineTo(16,-9); ctx.lineTo(24,-5);
    ctx.lineTo(16,-1); ctx.lineTo(24,3); ctx.lineTo(16,7);
    ctx.lineTo(20,11); ctx.lineTo(20,19);
  }
  if (driven){
    ctx.moveTo(2,-19); ctx.lineTo(2,-10);
    ctx.moveTo(2,10); ctx.lineTo(2,19);
  }
  const upperCap=r.caps.some(cap=>cap.a===0&&cap.b===1);
  const lowerCap=r.caps.some(cap=>cap.a===0&&cap.b===2);
  if (upperCap||lowerCap||el.type==='bjt'){
    ctx.moveTo(-15,0); ctx.lineTo(-11,0);
  }
  if (upperCap){
    ctx.moveTo(-11,0); ctx.lineTo(-11,-8); ctx.moveTo(-17,-8); ctx.lineTo(-5,-8);
    ctx.moveTo(-17,-12); ctx.lineTo(-5,-12); ctx.moveTo(-11,-12); ctx.lineTo(-11,-19);
  }
  if (lowerCap){
    ctx.moveTo(-11,0); ctx.lineTo(-11,7);
    ctx.moveTo(-17,7); ctx.lineTo(-5,7); ctx.moveTo(-17,11); ctx.lineTo(-5,11);
    ctx.moveTo(-11,11); ctx.lineTo(-11,19);
  }
  if (el.type==='bjt'&&Number.isFinite(r.rpi)){
    ctx.moveTo(-24,0); ctx.lineTo(-24,5); ctx.lineTo(-27,7); ctx.lineTo(-21,9);
    ctx.lineTo(-27,11); ctx.lineTo(-21,13); ctx.lineTo(-24,15);
    ctx.lineTo(-24,19); ctx.lineTo(-11,19);
  }
  ctx.stroke();
  if (driven){
    ctx.beginPath(); ctx.moveTo(2,-10); ctx.lineTo(9,0); ctx.lineTo(2,10); ctx.lineTo(-5,0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    r.gm<0?arrowSeg(ctx,2,5,2,-5):arrowSeg(ctx,2,-5,2,5);
  }
}
/* 压控电流源 VCCS: 菱形, 引脚 IN+(−30,−12) IN−(−30,12) OUT+(30,−12) OUT−(30,12)
   约定: Iout = gm·(V_IN+ − V_IN−), 电流从 OUT+ 流出进入外部电路 */
function drawVCCS(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx.fillStyle=C_FILL; ctx2(ctx); ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(-30,-12); ctx.lineTo(-2,-12);
  ctx.moveTo(-30,12);  ctx.lineTo(-2,12);
  ctx.moveTo(2,-12);   ctx.lineTo(30,-12);
  ctx.moveTo(2,12);    ctx.lineTo(30,12);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0,-14); ctx.lineTo(14,0); ctx.lineTo(0,14); ctx.lineTo(-14,0); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle=sel?C_SEL:C_ELEM;
  ctx.font='700 9px Consolas,monospace'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('+',-21,-17); ctx.fillText('−',-21,17);
  ctx.beginPath(); ctx.moveTo(0,5); ctx.lineTo(0,-5);
  ctx.moveTo(0,-5); ctx.lineTo(-3,-1); ctx.moveTo(0,-5); ctx.lineTo(3,-1); ctx.stroke();
}
function drawGnd(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(0,-14); ctx.lineTo(0,0);
  ctx.moveTo(-11,0); ctx.lineTo(11,0);
  ctx.moveTo(-7,5); ctx.lineTo(7,5);
  ctx.moveTo(-3,10); ctx.lineTo(3,10); ctx.stroke();
}
function diodeBody(ctx, sel, opts={}){
  ctx.strokeStyle=sel?C_SEL:C_ELEM; ctx.fillStyle=sel?C_SEL:C_ELEM; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-12); lead(ctx,12,30);
  if (opts.hollow){ ctx.fillStyle=C_FILL; }
  ctx.beginPath();
  ctx.moveTo(-12,-10); ctx.lineTo(-12,10); ctx.lineTo(12,0); ctx.closePath();
  if (!opts.hollow) ctx.fill(); else { ctx.fill(); ctx.stroke(); }
  /* 阴极 bar */
  ctx.beginPath(); ctx.moveTo(12,-10);
  if (opts.zener){ ctx.lineTo(12,10); ctx.moveTo(12,-10); ctx.lineTo(7,-6); ctx.moveTo(12,10); ctx.lineTo(17,6); }
  else if (opts.schottky){ ctx.lineTo(12,10); ctx.moveTo(12,-10); ctx.lineTo(17,-6); ctx.moveTo(12,10); ctx.lineTo(7,6); }
  else if (opts.varactor){ ctx.lineTo(12,10); ctx.moveTo(17,-10); ctx.lineTo(17,10); }
  else ctx.lineTo(12,10);
  ctx.stroke();
  /* LED / 光电二极管 箭头: dir=+1 发光向外(右上), dir=-1 光照向内(左下) */
  if (opts.arrows){
    ctx.lineWidth=1.5;
    for (const ax of [-3, 6]) arrowSeg(ctx, ax, -13, ax+8*opts.arrows, -20);
  }
}

/* 带箭头的线段 */
function arrowSeg(ctx, x0,y0, x1,y1){
  const a = Math.atan2(y1-y0, x1-x0), L=5;
  ctx.beginPath();
  ctx.moveTo(x0,y0); ctx.lineTo(x1,y1);
  ctx.moveTo(x1,y1); ctx.lineTo(x1-L*Math.cos(a-0.5), y1-L*Math.sin(a-0.5));
  ctx.moveTo(x1,y1); ctx.lineTo(x1-L*Math.cos(a+0.5), y1-L*Math.sin(a+0.5));
  ctx.stroke();
}

/* ── 小信号等效形式 ── */
function drawSSRes(ctx, sel, label){
  drawResistor(ctx, sel);
  /* 标注用金色区别 */
}
function drawSSBlock(ctx, sel, info){
  /* 两端子等效块 (引脚仍为 ±30): r_d (∥ Cj) 画在盒内, 拓扑不变 */
  const w=58, h = info.cj? 42 : 22;
  ctx.strokeStyle=sel?C_SEL:'#7fa8cc'; ctx2(ctx); ctx.lineWidth=1.4;
  ctx.fillStyle='rgba(16,28,44,.9)';
  ctx.beginPath(); ctx.roundRect(-w/2,-h/2,w,h,5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle=C_ELEM; ctx.lineWidth=1.6;
  if (info.cj){
    /* 上支路: 电阻 zigzag; 下支路: 电容两板 */
    const yU=-9, yL=9;
    ctx.beginPath();
    ctx.moveTo(-w/2,yU); ctx.lineTo(-19,yU);
    const seg=38/5;
    for (let i=0;i<5;i++){
      const a=-19+seg*i;
      ctx.lineTo(a+seg/2, i%2===0? yU-5 : yU+5);
    }
    ctx.lineTo(w/2,yU);
    /* 电容支路 */
    ctx.moveTo(-w/2,yL); ctx.lineTo(-5,yL);
    ctx.moveTo(-5,yL-6); ctx.lineTo(-5,yL+6);
    ctx.moveTo(3,yL-6); ctx.lineTo(3,yL+6);
    ctx.lineTo(w/2,yL);
    ctx.stroke();
    /* 并联连接线 */
    ctx.beginPath();
    ctx.moveTo(-w/2,yU); ctx.lineTo(-w/2,yL);
    ctx.moveTo(w/2,yU); ctx.lineTo(w/2,yL);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-w/2,0); ctx.lineTo(-19,0);
    const seg=38/5;
    for (let i=0;i<5;i++){
      const a=-19+seg*i;
      ctx.lineTo(a+seg/2, i%2===0? -7 : 7);
    }
    ctx.lineTo(w/2,0);
    ctx.stroke();
  }
}
function drawSSShort(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_HOT; ctx2(ctx); ctx.lineWidth=2.4;
  lead(ctx,-30,30);
  ctx.lineWidth=1.2;
  ctx.beginPath(); ctx.arc(0,0,7,0,Math.PI*2); ctx.stroke();
}
function drawSSOpen(ctx, sel){
  ctx.strokeStyle=sel?C_SEL:C_RED; ctx2(ctx); ctx.lineWidth=2;
  lead(ctx,-30,-6); lead(ctx,6,30);
  ctx.beginPath(); ctx.arc(-6,0,2,0,Math.PI*2); ctx.arc(6,0,2,0,Math.PI*2); ctx.fillStyle=sel?C_SEL:C_RED; ctx.fill();
}

/* ── 符号分发 ── */
function drawSymbol(ctx, el, opts){
  const sel = opts.selected, t=el.type;
  switch(t){
    case 'res': drawResistor(ctx,sel); break;
    case 'cap': drawCapacitor(ctx,sel); break;
    case 'ind': drawInductor(ctx,sel); break;
    case 'vdc': drawVSource(ctx,sel,false); break;
    case 'vac': drawVSource(ctx,sel,true); break;
    case 'idc': drawISource(ctx,sel); break;
    case 'gnd': drawGnd(ctx,sel); break;
    case 'sw': drawSwitch(ctx,sel, el.params.closed); break;
    case 'voltmeter': drawMeter(ctx,sel,'V'); break;
    case 'ammeter': drawMeter(ctx,sel,'A'); break;
    case 'opamp': case 'opampFinite': drawOpamp(ctx,sel); break;
    case 'bjt': case 'mosfet': case 'jfet': drawTransistor(ctx,el,sel); break;
    case 'vccs': drawVCCS(ctx,sel); break;
    case 'diode': diodeBody(ctx,sel); break;
    case 'ideal': diodeBody(ctx,sel,{hollow:true}); break;
    case 'zener': diodeBody(ctx,sel,{zener:true}); break;
    case 'schottky': diodeBody(ctx,sel,{schottky:true}); break;
    case 'led': diodeBody(ctx,sel,{arrows:1}); break;
    case 'photo': diodeBody(ctx,sel,{arrows:-1}); break;
    case 'varactor': diodeBody(ctx,sel,{varactor:true}); break;
  }
}

/* ── 元件标签 (名称 + 参数) ── */
function drawLabels(ctx, el, dcVal, opts){
  const p = opts;
  ctx.textAlign='center'; ctx.textBaseline='middle';
  const above = (el.rot===0||el.rot===2) ? -22 : 0;
  const right = (el.rot===1||el.rot===3) ? 26 : 0;
  ctx.font='600 11.5px Segoe UI,sans-serif';
  ctx.fillStyle= el.type==='gnd'||el.type==='wire' ? C_DIM : '#cfdcec';
  ctx.fillText(el.name, right, above-6);
  const sum = paramSummary(el);
  if (sum){
    ctx.font='10.5px Consolas,monospace';
    ctx.fillStyle='#8fa1b5';
    ctx.fillText(sum, right, above+7);
  }
  /* DC 值徽标 */
  if (p.dcBadge && dcVal && isFinite(dcVal.v)){
    ctx.font='10px Consolas,monospace';
    const s = `${fmt(dcVal.v,'V',2)}`;
    ctx.fillStyle='rgba(109,179,242,.9)';
    ctx.fillText(s, right, above+19);
  }
}

/* ── 小信号模式的符号形式 ── */
function drawSSForm(ctx, el, form, opts){
  const sel = opts.selected;
  switch(form.form){
    case 'short': drawSSShort(ctx,sel); break;
    case 'open': drawSSOpen(ctx,sel); break;
    case 'rd': drawResistor(ctx,sel); break;
    case 'block': drawSSBlock(ctx,sel,form); break;
    case 'src': drawVSource(ctx,sel, el.type!=='idc'); break;
    case 'same': drawSymbol(ctx,el,opts); break;
    case 'cj': drawCapacitor(ctx,sel); break;
    case 'analog': drawAnalogEquivalent(ctx,el,sel,form.info); break;
  }
}

/* ── 元件库缩略图 ── */
function drawThumb(cv, type){
  const dpr = window.devicePixelRatio||1;
  const w=cv.clientWidth||64, h=cv.clientHeight||32;
  cv.width=w*dpr; cv.height=h*dpr;
  const ctx=cv.getContext('2d');
  ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,w,h);
  const s = Math.min(w/76, h/(TYPES[type].bh>=60?66:40));
  ctx.translate(w/2,h/2); ctx.scale(s,s);
  const fake={id:'t',type,name:'',x:0,y:0,rot:0,params:CL.util.defaultParams(type)};
  ctx.strokeStyle=C_WIRE; ctx.fillStyle=C_WIRE;
  if (type==='gnd') ctx.translate(0,4);
  drawSymbol(ctx,fake,{selected:false});
}

CL.symbols = { drawSymbol, drawLabels, drawSSForm, drawThumb, drawResistor, drawOpamp, drawVCCS,
  COLORS:{C_WIRE,C_ELEM,C_SEL,C_HOT,C_DIM,C_RED} };
})();
