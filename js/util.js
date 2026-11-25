/* ═════════ util.js — 常量 / 数学工具 / SI 格式化 / 器件物理模型 / 参数定义 ═════════ */
(function(){
'use strict';
const CL = window.CL = window.CL || {};

/* ── 物理常数 ── */
const Q = 1.602176634e-19;      // elementary charge [C]
const KB = 1.380649e-23;        // Boltzmann [J/K]
const T0 = 300.15;              // 参考温度 27 °C

const vt = T => KB*T/Q;                              // thermal voltage kT/q
const isTemp = (Is0, T, eg, xti) =>                  // SPICE 温度模型 Is(T)
  Is0 * Math.pow(T/T0, xti) * Math.exp(-Q*eg/KB * (1/T - 1/T0));

/* ── 小工具 ── */
const clamp = (x,a,b) => x<a?a:(x>b?b:x);
const lerp = (a,b,t) => a+(b-a)*t;
let _uid = 1;
const uid = () => 'e' + (_uid++).toString(36) + Math.random().toString(36).slice(2,6);
const clone = o => JSON.parse(JSON.stringify(o));
const deg = r => r*180/Math.PI;
const esc = s => String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* SI 前缀 */
const PREFIX = [
  [1e-12,'p'],[1e-9,'n'],[1e-6,'µ'],[1e-3,'m'],[1,''],[1e3,'k'],[1e6,'M'],[1e9,'G']
];
const UNIT_MULT = {'':1,'k':1e3,'M':1e6,'G':1e9,'m':1e-3,'µ':1e-6,'u':1e-6,'n':1e-9,'p':1e-12};

function fmt(v, unit='', sig=3){
  if (!isFinite(v)) return '—';
  if (v===0) return '0'+(unit?' '+unit:'');
  const a = Math.abs(v);
  let m=1, p='';
  if (a < 1e-12){ m=1e-15; p='f'; }
  else {
    for (let i=PREFIX.length-1;i>=0;i--){
      const [mm,pp]=PREFIX[i];
      if (a>=mm){ m=mm; p=pp; break; }
    }
  }
  let x = v/m;
  let s;
  const d = Math.max(0, sig - Math.max(1,Math.floor(Math.log10(Math.abs(x)))+1));
  s = x.toFixed(Math.min(d,6));
  if (parseFloat(s)===0 && v!==0) s = x.toExponential(1);
  if (s.includes('.')) s = s.replace(/0+$/,'').replace(/\.$/,'');
  return s + ' ' + p + unit;
}
/* 解析用户输入: "4.7", "4.7k", "10µ" (单位由下拉给出) */
function parseVal(str){
  if (typeof str === 'number') return str;
  str = String(str).trim().replace(/,/g,'.');
  if (!str) return NaN;
  const m = str.match(/^([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s*([GMkmuµnpgK]?)(?:eg|EG)?$/);
  if (!m) return NaN;
  let v = parseFloat(m[1]);
  let suf = m[2];
  if (suf==='K') suf='k';
  if (suf==='M' && /eg/i.test(str)) suf='M'; else if (suf==='M' && !/eg/i.test(str)) { /* M 当作兆 */ }
  const mult = UNIT_MULT[suf] ?? 1;
  return v*mult;
}

/* ────────────────────────────────────────────────────────────────
   二极管结模型 (junction only, 不含 Rs —— Rs 由求解器内部节点实现)
   约定: v = 结电压 (阳极−阴极), i(v) = 阳极→阴极电流
──────────────────────────────────────────────────────────────── */
const EG_XTI = { pn:[1.11,3], zener:[1.11,3], schottky:[0.69,2], led:[2.4,2], photo:[1.11,3], varactor:[1.11,3], ideal:[1.11,3] };

/* softplus: 平滑的 max(x,0) */
const sp = (x,eps) => 0.5*(x + Math.sqrt(x*x + eps*eps));
/* 带溢出保护的 exp */
const _exp = x => Math.exp(Math.min(x, 300));

function diodeJunction(type, p, T){
  const [eg,xti] = EG_XTI[type] || [1.11,3];
  const Is = isTemp(p.Is, T, eg, xti);
  const n = p.n || 1;
  const vtn = n * vt(T);
  const vcrit = vtn * Math.log(vtn/(Math.SQRT2*Is));
  const gmin = 1e-12;
  let iv, dv;
  if (type==='ideal'){
    const G = 1e3, eps=1e-6;                 // 理想开关二极管: 导通电阻≈1mΩ
    iv = v => G*sp(v,eps);
    dv = v => G/(1+Math.exp(-v/eps*2)) ;    // sigmoid 导数
    return { Is, vtn, vcrit:1e6, iv, dv, cj:()=>0, hasCj:false, brk:false, type };
  }
  if (type==='zener'){
    const BV=p.BV, Zz=p.Zz||10, eps=1e-5;
    iv = v => Is*(_exp(v/vtn)-1) - sp(-v-BV,eps)/Zz;
    dv = v => Is/vtn*_exp(v/vtn) + (1/Zz)*(0.5+0.5*(-v-BV)/Math.sqrt((-v-BV)*(-v-BV)+eps*eps));
  } else if (type==='photo'){
    const Iph = p.Iph||0;
    iv = v => Is*(_exp(v/vtn)-1) - Iph;
    dv = v => Is/vtn*_exp(v/vtn);
  } else { // pn / schottky / led / varactor
    iv = v => Is*(_exp(v/vtn)-1);
    dv = v => Is/vtn*_exp(v/vtn);
  }
  const cj0 = p.cj0||0, phi = p.phi0||0.75, m = p.m??0.5;
  const hasCj = cj0>0;
  const cj = hasCj ? v => {
    const d = Math.max(phi - v, 1e-3*phi);       // 正偏过大时钳制, 避免发散
    return cj0 * Math.pow(d/phi, -m);
  } : ()=>0;
  /* 电荷 (用于瞬态非线性电容): Q(0)=0 */
  const q = hasCj && Math.abs(m-1)>1e-9 ? v => {
    const d = Math.max(phi - v, 1e-3*phi);
    return cj0*phi/(1-m) * (1 - Math.pow(d/phi, 1-m));
  } : (hasCj ? v => -cj0*Math.log(Math.max(phi-v,1e-3*phi)/phi) : ()=>0);
  return { Is, vtn, vcrit, iv, dv, cj, q, hasCj, brk: type==='zener', type };
}

/* 结模型 → 端口 I–V (含 Rs): 采样结电压映射到端电压 (单调) */
function terminalIV(model, Rs, vArr){
  if (!Rs) return vArr.map(v=>[v, model.iv(v)]);
  return vArr.map(vj=>{
    const i = model.iv(vj);
    return [vj + Rs*i, i];
  });
}
/* 端口反解: 给定端电压求结电压 (牛顿) */
function solveJunctionV(model, Rs, vTerm){
  if (!Rs) return vTerm;
  let vj = Math.min(vTerm, 1.0);
  for (let k=0;k<60;k++){
    const i = model.iv(vj), d = model.dv(vj);
    const f = vj + Rs*i - vTerm;
    const fp = 1 + Rs*d;
    const step = f/fp;
    vj -= clamp(step, -2, 2);
    if (Math.abs(step)<1e-12) break;
  }
  return vj;
}

/* ── 各类二极管的行为判据 (用于显示状态) ── */
function diodeState(type, p, vj, i){
  const T = CL.I18N.t;
  const fwd = 0.35, br = p.BV||0;
  if (type==='zener'){
    if (vj > fwd) return {tag:T('正向导通'), cls:'ok'};
    if (vj < -br + 0.05) return {tag:T('反向击穿 (稳压)'), cls:'info'};
    if (i < -1e-9) return {tag:T('反向'), cls:'warn'};
    return {tag:T('截止'), cls:'warn'};
  }
  if (type==='photo'){
    if (i < -1e-12) return {tag:T('光电流 (反偏)'), cls:'info'};
    if (vj > fwd) return {tag:T('正向导通'), cls:'ok'};
    return {tag:T('截止'), cls:'warn'};
  }
  if (i > 1e-9) return {tag:T('正向导通'), cls:'ok'};
  return {tag:T('截止'), cls:'warn'};
}

/* ────────────────────────────────────────────────────────────────
   元件类型定义: 引脚 / 符号框 / 参数 / 默认值
──────────────────────────────────────────────────────────────── */
const TYPES = {
  res:     {cat:'basic', name:'Resistor', zh:'电阻器', prefix:'R', pins:[{n:'1',x:-30,y:0},{n:'2',x:30,y:0}], bw:68,bh:24},
  cap:     {cat:'basic', name:'Capacitor', zh:'电容器', prefix:'C', pins:[{n:'1',x:-30,y:0},{n:'2',x:30,y:0}], bw:40,bh:28},
  ind:     {cat:'basic', name:'Inductor', zh:'电感器', prefix:'L', pins:[{n:'1',x:-30,y:0},{n:'2',x:30,y:0}], bw:68,bh:24},
  vdc:     {cat:'basic', name:'DC Voltage Source', zh:'直流电压源', prefix:'V', pins:[{n:'+',x:30,y:0},{n:'−',x:-30,y:0}], bw:44,bh:36},
  vac:     {cat:'basic', name:'AC Voltage Source', zh:'交流电压源', prefix:'V', pins:[{n:'+',x:30,y:0},{n:'−',x:-30,y:0}], bw:44,bh:36},
  idc:     {cat:'basic', name:'DC Current Source', zh:'直流电流源', prefix:'I', pins:[{n:'a',x:-30,y:0},{n:'b',x:30,y:0}], bw:44,bh:36},
  gnd:     {cat:'basic', name:'Ground', zh:'接地', prefix:'GND', pins:[{n:'G',x:0,y:-14}], bw:28,bh:26},
  sw:      {cat:'basic', name:'Switch', zh:'开关', prefix:'S', pins:[{n:'1',x:-30,y:0},{n:'2',x:30,y:0}], bw:64,bh:30},
  voltmeter:{cat:'basic', name:'Voltmeter', zh:'电压表', prefix:'VM', pins:[{n:'+',x:-30,y:0},{n:'−',x:30,y:0}], bw:44,bh:36},
  ammeter: {cat:'basic', name:'Ammeter', zh:'电流表', prefix:'AM', pins:[{n:'+',x:-30,y:0},{n:'−',x:30,y:0}], bw:44,bh:36},
  opamp:   {cat:'active', name:'Ideal Op-Amp', zh:'理想运放', prefix:'U', pins:[{n:'＋',x:-30,y:-10},{n:'−',x:-30,y:10},{n:'OUT',x:30,y:0}], bw:64,bh:40},
  vccs:    {cat:'active', name:'VCCS · gm Source', zh:'压控电流源', prefix:'G', pins:[{n:'IN+',x:-30,y:-12},{n:'IN−',x:-30,y:12},{n:'OUT+',x:30,y:-12},{n:'OUT−',x:30,y:12}], bw:68,bh:44},
  diode:   {cat:'semi', name:'PN Junction Diode', zh:'PN 结二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:28},
  ideal:   {cat:'semi', name:'Ideal Diode', zh:'理想二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:28},
  zener:   {cat:'semi', name:'Zener Diode', zh:'齐纳(稳压)二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:28},
  schottky:{cat:'semi', name:'Schottky Diode', zh:'肖特基二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:28},
  led:     {cat:'semi', name:'LED', zh:'发光二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:34},
  photo:   {cat:'semi', name:'Photodiode', zh:'光电二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:34},
  varactor:{cat:'semi', name:'Varactor Diode', zh:'变容二极管', prefix:'D', pins:[{n:'A',x:-30,y:0},{n:'K',x:30,y:0}], bw:52,bh:30},
};
const isDiodeType = t => ['diode','ideal','zener','schottky','led','photo','varactor'].includes(t);
const isVSourceType = t => t==='vdc'||t==='vac';

/* 参数定义: key/label/unit/def/min/max/log/adv */
const PARAM_DEFS = {
  res:[ {k:'R',label:'电阻 Resistance',u:'Ω',def:1000,min:1e-3,max:1e9,log:1} ],
  cap:[ {k:'C',label:'电容 Capacitance',u:'F',def:1e-6,min:1e-15,max:1e-2,log:1} ],
  ind:[ {k:'L',label:'电感 Inductance',u:'H',def:1e-3,min:1e-9,max:1e3,log:1} ],
  vdc:[ {k:'dc',label:'直流电压 DC',u:'V',def:5,min:-1000,max:1000},
        {k:'ac',label:'AC 扰动幅度',u:'V',def:0,min:0,max:100,adv:1},
        {k:'freq',label:'AC 频率',u:'Hz',def:1000,min:0.01,max:1e9,log:1,adv:1},
        {k:'phase',label:'AC 相位',u:'°',def:0,min:-360,max:360,adv:1} ],
  vac:[ {k:'ac',label:'幅度 Amplitude',u:'V',def:1,min:0,max:1000},
        {k:'freq',label:'频率 Frequency',u:'Hz',def:1000,min:0.01,max:1e9,log:1},
        {k:'phase',label:'相位 Phase',u:'°',def:0,min:-360,max:360},
        {k:'dc',label:'直流偏置 DC offset',u:'V',def:0,min:-1000,max:1000} ],
  idc:[ {k:'dc',label:'直流电流 DC',u:'A',def:1e-3,min:-100,max:100},
        {k:'ac',label:'AC 扰动幅度',u:'A',def:0,min:0,max:10,adv:1},
        {k:'freq',label:'AC 频率',u:'Hz',def:1000,min:0.01,max:1e9,log:1,adv:1},
        {k:'phase',label:'AC 相位',u:'°',def:0,min:-360,max:360,adv:1} ],
  gnd:[],
  sw:[ {k:'closed',label:'状态 State',u:'',def:0,min:0,max:1,step:1} ],
  voltmeter:[ {k:'R',label:'内阻 Impedance',u:'Ω',def:1e9,min:1e6,max:1e12,log:1,adv:1} ],
  ammeter:[ {k:'R',label:'内阻 Impedance',u:'Ω',def:0,min:0,max:1,adv:1} ],
  opamp:[ ],
  vccs:[ {k:'g',label:'跨导 gm Transconductance',u:'S',def:1e-3,min:1e-12,max:1e3,log:1} ],
  diode:[
    {k:'Is',label:'饱和电流 Is',u:'A',def:1e-12,min:1e-18,max:1e-3,log:1},
    {k:'n',label:'发射系数 n (ideality)',u:'',def:1,min:0.5,max:3,step:0.01},
    {k:'Rs',label:'串联电阻 Rs',u:'Ω',def:0,min:0,max:1e4,log:1,adv:1},
    {k:'cj0',label:'结电容 Cj0',u:'F',def:0,min:0,max:1e-6,log:1,adv:1},
    {k:'phi0',label:'内建电势 φ0',u:'V',def:0.75,min:0.2,max:2,adv:1},
    {k:'m',label:'梯度系数 m',u:'',def:0.5,min:0.2,max:1,step:0.01,adv:1} ],
  zener:[
    {k:'Is',label:'饱和电流 Is',u:'A',def:1e-14,min:1e-18,max:1e-9,log:1},
    {k:'n',label:'发射系数 n',u:'',def:1,min:0.5,max:3,step:0.01},
    {k:'BV',label:'击穿电压 BV',u:'V',def:5.1,min:0.5,max:500},
    {k:'Zz',label:'击穿动态电阻 Zz',u:'Ω',def:10,min:0.05,max:500,log:1},
    {k:'Rs',label:'串联电阻 Rs',u:'Ω',def:0,min:0,max:1e4,log:1,adv:1},
    {k:'cj0',label:'结电容 Cj0',u:'F',def:0,min:0,max:1e-6,log:1,adv:1},
    {k:'phi0',label:'内建电势 φ0',u:'V',def:0.75,min:0.2,max:2,adv:1},
    {k:'m',label:'梯度系数 m',u:'',def:0.5,min:0.2,max:1,step:0.01,adv:1} ],
  schottky:[
    {k:'Is',label:'饱和电流 Is',u:'A',def:2e-6,min:1e-12,max:1e-3,log:1},
    {k:'n',label:'发射系数 n',u:'',def:1.05,min:0.5,max:3,step:0.01},
    {k:'Rs',label:'串联电阻 Rs',u:'Ω',def:0.1,min:0,max:1e4,log:1,adv:1},
    {k:'cj0',label:'结电容 Cj0',u:'F',def:0,min:0,max:1e-6,log:1,adv:1},
    {k:'phi0',label:'内建电势 φ0',u:'V',def:0.6,min:0.2,max:2,adv:1},
    {k:'m',label:'梯度系数 m',u:'',def:0.5,min:0.2,max:1,step:0.01,adv:1} ],
  led:[
    {k:'Is',label:'饱和电流 Is',u:'A',def:3e-19,min:1e-30,max:1e-12,log:1},
    {k:'n',label:'发射系数 n',u:'',def:2,min:0.5,max:4,step:0.01},
    {k:'Rs',label:'串联电阻 Rs',u:'Ω',def:1,min:0,max:1e4,log:1,adv:1},
    {k:'cj0',label:'结电容 Cj0',u:'F',def:0,min:0,max:1e-6,log:1,adv:1},
    {k:'phi0',label:'内建电势 φ0',u:'V',def:2.0,min:0.2,max:4,adv:1},
    {k:'m',label:'梯度系数 m',u:'',def:0.5,min:0.2,max:1,step:0.01,adv:1} ],
  photo:[
    {k:'Is',label:'暗电流 Is',u:'A',def:1e-8,min:1e-14,max:1e-5,log:1},
    {k:'n',label:'发射系数 n',u:'',def:1,min:0.5,max:3,step:0.01},
    {k:'Iph',label:'光生电流 Iph',u:'A',def:1e-5,min:0,max:1e-3,log:1},
    {k:'Rs',label:'串联电阻 Rs',u:'Ω',def:0,min:0,max:1e4,log:1,adv:1},
    {k:'cj0',label:'结电容 Cj0',u:'F',def:0,min:0,max:1e-6,log:1,adv:1},
    {k:'phi0',label:'内建电势 φ0',u:'V',def:0.75,min:0.2,max:2,adv:1},
    {k:'m',label:'梯度系数 m',u:'',def:0.5,min:0.2,max:1,step:0.01,adv:1} ],
  varactor:[
    {k:'cj0',label:'零偏结电容 Cj0',u:'F',def:5e-11,min:1e-14,max:1e-7,log:1},
    {k:'phi0',label:'内建电势 φ0',u:'V',def:0.8,min:0.2,max:5},
    {k:'m',label:'梯度系数 m',u:'',def:0.5,min:0.2,max:1,step:0.01},
    {k:'Is',label:'饱和电流 Is',u:'A',def:1e-14,min:1e-18,max:1e-9,log:1},
    {k:'n',label:'发射系数 n',u:'',def:1,min:0.5,max:3,step:0.01} ],
  ideal:[],
};
/* 二极管预设 (name=中文, en=英文名) */
const DIODE_PRESETS = {
  diode:[
    {name:'教科书 Si (0.6V)', en:'Textbook Si (0.6V)', p:{Is:1e-12,n:1}},
    {name:'1N4148 类', en:'1N4148-type', p:{Is:2.52e-9,n:1.75,Rs:0.57,cj0:4e-12,phi0:0.75,m:0.333}},
    {name:'1N4007 类(整流)', en:'1N4007-type (rectifier)', p:{Is:7.02e-9,n:1.8,Rs:0.03,cj0:2e-11}},
    {name:'Ge 锗管 (0.2V)', en:'Germanium Ge (0.2V)', p:{Is:1e-6,n:1}},
  ],
  zener:[
    {name:'5.1V 稳压', en:'5.1V regulator', p:{BV:5.1,Zz:10,Is:1e-14,n:1}},
    {name:'3.3V 稳压', en:'3.3V regulator', p:{BV:3.3,Zz:15,Is:1e-14,n:1}},
    {name:'9.1V 稳压', en:'9.1V regulator', p:{BV:9.1,Zz:8,Is:1e-14,n:1}},
    {name:'12V 稳压', en:'12V regulator', p:{BV:12,Zz:12,Is:1e-14,n:1}},
  ],
  schottky:[
    {name:'1N5819 类 (0.3V)', en:'1N5819-type (0.3V)', p:{Is:2e-6,n:1.05,Rs:0.1,cj0:1e-9}},
    {name:'低漏电型', en:'Low-leakage type', p:{Is:1e-8,n:1.1,Rs:0.5}},
  ],
  led:[
    {name:'红色 LED (2.0V)', en:'Red LED (2.0V)', p:{Is:3e-19,n:2,phi0:2.0}},
    {name:'绿色 LED (2.2V)', en:'Green LED (2.2V)', p:{Is:6e-20,n:2,phi0:2.2}},
    {name:'蓝色 LED (3.2V)', en:'Blue LED (3.2V)', p:{Is:2.4e-29,n:2,phi0:3.2}},
    {name:'白色 LED (3.3V)', en:'White LED (3.3V)', p:{Is:1.2e-29,n:2,phi0:3.3}},
  ],
  photo:[
    {name:'BPW34 类', en:'BPW34-type', p:{Is:2e-9,n:1.05,Iph:1e-5,cj0:2e-11}},
    {name:'暗环境', en:'Dark ambient', p:{Iph:1e-9}},
    {name:'强光', en:'Bright light', p:{Iph:1e-4}},
  ],
  ideal:[], varactor:[
    {name:'BB112 类 (50pF)', en:'BB112-type (50pF)', p:{cj0:5e-11,phi0:0.8,m:0.5}},
    {name:'大变容 (200pF)', en:'High capacitance (200pF)', p:{cj0:2e-10,phi0:1.2,m:0.5}},
  ],
};
function defaultParams(type){
  const defs = PARAM_DEFS[type]||[];
  const p = {};
  for (const d of defs) p[d.k]=d.def;
  return p;
}

/* ── 元件参数摘要 (canvas 标签) ── */
function paramSummary(el){
  const p = el.params;
  switch(el.type){
    case 'res': return fmt(p.R,'Ω');
    case 'cap': return fmt(p.C,'F');
    case 'ind': return fmt(p.L,'H');
    case 'vdc': case 'vac': {
      let s='';
      if (p.dc) s += fmt(p.dc,'V');
      if (p.ac) s += (s?' + ':'') + fmt(p.ac,'V') + (el.type==='vac'?` ~${fmt(p.freq,'Hz',2)}`:' (AC)');
      if (!s) s='0 V';
      return s;
    }
    case 'idc': return fmt(p.dc,'A');
    case 'diode': return 'Si';
    case 'zener': return fmt(p.BV,'V');
    case 'schottky': return 'Schottky';
    case 'led': return 'LED';
    case 'photo': return fmt(p.Iph,'A');
    case 'varactor': return fmt(p.cj0,'F');
    case 'sw': return CL.I18N.t(p.closed? '闭合':'断开');
    case 'voltmeter': return '1 GΩ';
    case 'ammeter': return '≈0 Ω';
    case 'opamp': return 'A→∞';
    case 'opampFinite': return 'GBW '+fmt(p.gbw,'Hz');
    case 'bjt': case 'mosfet': case 'jfet': return CL.analog.modelName(el.type,p);
    case 'vccs': return fmt(p.g,'S');
    default: return '';
  }
}

/* 元素几何: 引脚世界坐标 */
function pinPos(el, i){
  const d = TYPES[el.type].pins[i];
  const r = el.rot||0;
  let x=d.x, y=d.y;
  for (let k=0;k<r;k++){ const t=x; x=-y; y=t; }
  return {x: el.x+x, y: el.y+y};
}
const EPS_G = 0.6;   // 几何重合容差(网格坐标)

/* ── 简单位置几何 ── */
function distToSeg(px,py, ax,ay, bx,by){
  const dx=bx-ax, dy=by-ay;
  const L2 = dx*dx+dy*dy;
  let t = L2? ((px-ax)*dx+(py-ay)*dy)/L2 : 0;
  t = clamp(t,0,1);
  const qx=ax+dx*t, qy=ay+dy*t;
  return {d: Math.hypot(px-qx,py-qy), x:qx, y:qy};
}

CL.util = { Q,KB,T0, vt, isTemp, clamp, lerp, uid, clone, deg, esc, fmt, parseVal,
  diodeJunction, terminalIV, solveJunctionV, diodeState,
  TYPES, PARAM_DEFS, DIODE_PRESETS, defaultParams, paramSummary, pinPos,
  isDiodeType, isVSourceType, distToSeg, EPS_G };
})();
