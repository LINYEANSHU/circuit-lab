/* ═════════ panels.js — 右侧分析面板: 属性 / DC / I-V / 小信号 / 瞬态 / AC / 关系 / 说明 ═════════ */
(function(){
'use strict';
const CL = window.CL;
const { fmt, clamp, esc, vt, isTemp, diodeJunction, TYPES, PARAM_DEFS, DIODE_PRESETS } = CL.util;
const T = CL.I18N.t, TN = CL.I18N.typeName, LN = CL.I18N.lang, pick = CL.I18N.pick;

let app=null;
const cache={};          // tab → built
const pst={};            // panel 持久状态 (滑块值等)
let charts={};           // tab → {name: Chart}

function init(appRef){
  app=appRef;
  document.querySelectorAll('#anTabs button').forEach(b=>{
    b.addEventListener('click', ()=>setTab(b.dataset.tab));
  });
  setTab('props');
}
function setTab(tab){
  document.querySelectorAll('#anTabs button').forEach(b=>b.classList.toggle('on', b.dataset.tab===tab));
  app.state.activeTab=tab;
  build(tab, true);
  if (app.updateLabStrip) app.updateLabStrip();
}
/* structural: 选择/结构变化 → 全部重建; 否则只刷新当前 tab */
function refresh(structural){
  const tab=app.state.activeTab;
  if (structural){ for (const k in cache) delete cache[k]; }
  build(tab, false);
}

/* ══════════ 构建 / 刷新 分发 ══════════ */
function build(tab, isBuild){
  const body=document.getElementById('anBody');
  if (isBuild||!cache[tab]){ BUILD[tab](body); cache[tab]=true; }
  if (REFRESH[tab]) REFRESH[tab](body);
}

/* ── 小工具 ── */
const el=(html)=>{ const d=document.createElement('div'); d.innerHTML=html; return d; };
function chartBox(id, capText, h=190){
  return `<div class="chart-box"><canvas id="${id}" style="height:${h}px"></canvas></div>` +
         (capText?`<div class="chart-cap">${capText}</div>`:'');
}
function mkChart(id, opts){
  const cv=document.getElementById(id);
  if (!cv) return null;
  const c=new CL.charts.Chart(cv, opts||{});
  return c;
}
const UFAM={
  'V':[['V',1],['mV',1e-3],['µV',1e-6],['kV',1e3]],
  'A':[['A',1],['mA',1e-3],['µA',1e-6],['nA',1e-9]],
  'Ω':[['Ω',1],['kΩ',1e3],['MΩ',1e6],['GΩ',1e9]],
  'F':[['F',1],['µF',1e-6],['nF',1e-9],['pF',1e-12]],
  'H':[['H',1],['mH',1e-3],['µH',1e-6],['nH',1e-9]],
  'Hz':[['Hz',1],['kHz',1e3],['MHz',1e6],['GHz',1e9]],
  'S':[['S',1],['mS',1e-3],['µS',1e-6],['nS',1e-9]],
  'A/V²':[['A/V²',1],['mA/V²',1e-3],['µA/V²',1e-6],['nA/V²',1e-9]],
  '1/V':[['1/V',1]],
  '°':[['°',1]],
  '':[['',1]],
};
function bestUnit(v, fam){
  const list=UFAM[fam]||UFAM[''];
  const a=Math.abs(v);
  let best=list[0];
  for (const u of list){ if (a>=u[1]) best=u; }
  return best;
}
function famOf(u){
  for (const f in UFAM){ if (UFAM[f].some(x=>x[0]===u)) return f; }
  return '';
}
function kvRow(k, v, cls='', sub=''){
  return `<div class="kv"><span class="k">${k}${sub?`<small>${sub}</small>`:''}</span><span class="v ${cls}">${v}</span></div>`;
}
const analogRegion={
  active:['正向有源区','Forward active'],reverse:['反向有源区','Reverse active'],
  cutoff:['截止区','Cutoff'],saturated:['饱和区','Saturation'],ohmic:['电阻区','Ohmic'],
  linear:['线性区','Linear'],low:['接近下限或限幅','Near or at lower limit'],
  high:['接近上限或限幅','Near or at upper limit'],
};
const analogParamLabels={
  polarity:'Polarity',bf:'Forward current gain',vaf:'Early voltage',is:'Saturation current',
  br:'Reverse current gain',cbe:'Base–emitter capacitance',cbc:'Base–collector capacitance',
  vt0:'Threshold voltage',kp:'Transconductance parameter',lambda:'Channel-length modulation',
  cgs:'Gate–source capacitance',cgd:'Gate–drain capacitance',cds:'Drain–source capacitance',
  beta:'Transconductance parameter',a0:'DC open-loop gain',gbw:'Gain–bandwidth product',
  vlo:'Lower output limit',vhi:'Upper output limit',rin:'Differential input resistance',rout:'Output resistance',
};
const modelFmt=(value,unit)=>{
  const size=Math.abs(value);
  return size>=1e12||(size>0&&size<1e-15)?value.toExponential(2)+' '+unit:fmt(value,unit);
};
const roText=ro=>Number.isFinite(ro)?modelFmt(ro,'Ω'):'∞ Ω';
function analogRows(el,r,terminals){
  const q=r.analog,p=q.device.p;
  const pins=TYPES[el.type].pins;
  let result=kvRow(pick('模型','Model'),CL.analog.modelName(el.type,p))
    +kvRow(pick('工作区','Region'),pick(...analogRegion[q.region]));
  if (q.gm===null){
    result+=kvRow('A<sub>0,Q</sub>',fmt(q.gain,'V/V'),'gold')
      +kvRow('f<sub>p</sub>',fmt(p.gbw/p.a0,'Hz'))
      +kvRow('R<sub>in</sub>',fmt(p.rin,'Ω'))
      +kvRow('R<sub>out</sub>',fmt(p.rout,'Ω'),'gold');
  } else {
    result+=kvRow('g<sub>m</sub>',modelFmt(q.gm,'S'),'gold')
      +kvRow('r<sub>o</sub>',roText(q.ro),'gold');
    if (el.type==='bjt') result+=kvRow('r<sub>π</sub>',roText(q.rpi));
  }
  if (!terminals) return result;
  result+=`<table class="data"><thead><tr><th>${pick('端子','Terminal')}</th><th>V</th><th>${pick('流入电流','Current in')}</th></tr></thead><tbody>`
    +pins.map((pin,i)=>`<tr><td>${esc(pin.n)}</td><td>${modelFmt(q.v[i],'V')}</td><td>${modelFmt(q.currents[i],'A')}</td></tr>`).join('')
    +(q.gm===null?`<tr><td>${pick('隐含参考地','Internal return')}</td><td>0 V</td><td>${fmt(-q.currents.reduce((a,b)=>a+b),'A')}</td></tr>`:'')
    +'</tbody></table>';
  if (el.type==='bjt') result+=kvRow('V<sub>BE</sub>',fmt(q.v[0]-q.v[2],'V'))+kvRow('V<sub>CE</sub>',fmt(r.v,'V'));
  else if (q.gm!==null) result+=kvRow('V<sub>GS</sub>',fmt(q.v[0]-q.v[2],'V'))+kvRow('V<sub>DS</sub>',fmt(r.v,'V'));
  else result+=kvRow('V<sub>+</sub>−V<sub>−</sub>',fmt(q.v[0]-q.v[1],'V'));
  return result;
}
function warnChip(list){
  if (!list||!list.length) return '';
  return list.map(w=>`<div class="note warn">${esc(w)}</div>`).join('');
}

/* ════════════════ 属性页 ════════════════ */
const BUILD={};
const REFRESH={};

BUILD.props=(body)=>{
  const sel=app.getSelectedElements();
  if (sel.length===1){
    const e=sel[0];
    const defs=PARAM_DEFS[e.type]||[];
    const model=CL.analog.isType(e.type);
    const presets=CL.analog.PRESETS[e.type]||DIODE_PRESETS[e.type]||[];
    let html=`
      <div class="card">
        <h4>${T('Component Parameters <span class="h-en">元件参数</span>')}</h4>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px">
          <span style="color:var(--txt3);font-size:11px">${LN()==='zh'? TYPES[e.type].zh+' · '+TYPES[e.type].name : TYPES[e.type].name}</span>
        </div>
        <div class="param-row"><label>${T('名称 Name')}</label><input class="name-input" id="pName" value="${esc(e.name)}"></div>`;
    if (presets.length){
      html+=`<div class="presets">${presets.map((p,i)=>`<button data-preset="${i}">${esc(CL.I18N.presetName(p))}</button>`).join('')}</div>`;
    }
    for (const d of defs){
      if (d.adv) continue;
      if (e.type==='sw' && d.k==='closed'){
        html+=`<div class="param-row"><label>${T('状态 State')}</label>
          <button class="btn ${e.params.closed?'primary':''}" id="swToggleBtn" style="min-width:130px">${e.params.closed?T('已闭合, 点击断开'):T('已断开, 点击闭合')}</button></div>`;
        continue;
      }
      html+=paramRowHTML(e,d,false);
    }
    const adv=defs.filter(d=>d.adv);
    if (adv.length){
      html+=`<span class="adv-toggle" id="advTgl">${T('▸ 高级参数 (Advanced)')}</span><div id="advBody" class="hidden">`;
      for (const d of adv) html+=paramRowHTML(e,d,true);
      html+=`</div>`;
    }
    html+=`</div>
      <div class="card" id="propDc"><h4>${T('DC Operating Point <span class="h-en">本元件工作点</span>')}</h4><div id="propDcBody"></div></div>`;
    body.innerHTML=html;

    /* 事件 */
    body.querySelector('#pName').addEventListener('change', ev=>{
      app.pushUndo(); e.name=ev.target.value||e.name; app.structuralChange();
    });
    body.querySelectorAll('[data-preset]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const p=presets[+btn.dataset.preset];
        app.pushUndo();
        Object.assign(e.params,model?CL.util.defaultParams(e.type):null,p.p);
        app.structuralChange();
      });
    });
    const at=body.querySelector('#advTgl');
    if (at) at.addEventListener('click', ()=>{
      const b=body.querySelector('#advBody');
      b.classList.toggle('hidden');
      at.textContent = b.classList.contains('hidden')? T('▸ 高级参数 (Advanced)') : T('▾ 高级参数 (Advanced)');
    });
    bindParamRows(body, e);
    const swb=body.querySelector('#swToggleBtn');
    if (swb) swb.addEventListener('click', ()=>app.paramChanged(e,'closed', e.params.closed?0:1));
  } else {
    /* 电路设置 */
    const st=app.state;
    body.innerHTML=`
      <div class="card">
        <h4>${T('Circuit Settings <span class="h-en">电路设置</span>')}</h4>
        <div class="rrow"><label>${T('温度 Temperature')}</label><input type="range" id="setT" min="250" max="450" step="1" value="${st.settings.T}">
          <span class="rval" id="setTv"></span></div>
        <div class="param-row"><label>${T('分析频率 f₀')}<small>${T('小信号显示用')}</small></label>
          <input type="text" id="setF0" value="${st.settings.f0}"><select id="setF0u">${['Hz','kHz','MHz'].map(u=>`<option${u==='Hz'?' selected':''}>${u}</option>`).join('')}</select></div>
        <div class="note">${T('温度影响 V<sub>T</sub>=kT/q 与 I<sub>S</sub>(T) — 所有分析实时联动。选中元件可编辑其参数。')}</div>
      </div>
      <div class="card"><h4>${T('统计 <span class="h-en">Statistics</span>')}</h4><div id="circuitStats"></div></div>
      ${CL.explain.forCircuit()}`;
    const setT=body.querySelector('#setT');
    const upd=()=>{ body.querySelector('#setTv').textContent = `${setT.value} K (${(+setT.value-273.15).toFixed(0)} °C)`; };
    upd();
    setT.addEventListener('input', ()=>{ st.settings.T=+setT.value; upd(); app.recompute(); app.scheduleAutosave(); });
    const f0=body.querySelector('#setF0');
    f0.addEventListener('change', ()=>{
      const v=CL.util.parseVal(f0.value);
      if (isFinite(v)&&v>0){ st.settings.f0=v; app.recompute(); app.scheduleAutosave(); }
    });
    const stats=body.querySelector('#circuitStats');
    const S=st.circuit;
    stats.innerHTML=kvRow(T('元件'), S.elements.length)+kvRow(T('导线 (数量)'), S.wires.length)+
      kvRow(T('二极管'), S.elements.filter(e=>CL.util.isDiodeType(e.type)).length)+
      kvRow(T('节点'), st.net? st.net.nodeCount:'—');
  }
};
function sliderSpec(e, d){
  const cur=e.params[d.k]??d.def;
  const clampBounds=(lo,hi)=>[Math.max(d.min??-Infinity,lo), Math.min(d.max??Infinity,hi)];
  const logRange=(loExp,hiExp)=>{
    const minExp=Math.log10(Math.max(d.min||1e-18,1e-18));
    const maxExp=Math.log10(Math.max(d.max||1e12,1e-18));
    const cExp=cur>0?Math.log10(cur):loExp;
    const lo=Math.max(minExp, Math.min(loExp, Math.floor(cExp)));
    const hi=Math.min(maxExp, Math.max(hiExp, Math.ceil(cExp)));
    return {mode:'log', min:lo, max:hi, step:0.01, val:clamp(cExp,lo,hi)};
  };
  if (d.k==='R' && e.type==='res') return logRange(0,7);
  if (d.k==='C' && e.type==='cap') return logRange(-12,-2);
  if (d.k==='L' && e.type==='ind') return logRange(-6,1);
  if (d.k==='freq') return logRange(0,7);
  if (d.k==='gbw' && e.type==='opampFinite') return logRange(3,8);
  if (d.k==='dc'){
    if (e.type==='idc'){
      const span=Math.max(0.05, Math.abs(cur)*2);
      const [lo,hi]=clampBounds(-span,span);
      return {mode:'lin', min:lo, max:hi, step:+(span/200).toPrecision(2), val:clamp(cur,lo,hi)};
    }
    if (cur!==0 && Math.abs(cur)<=1.2){
      const [lo,hi]=clampBounds(-3,3);
      return {mode:'lin', min:lo, max:hi, step:0.005, val:clamp(cur,lo,hi)};
    }
    const span=Math.max(15, Math.ceil(Math.abs(cur)*1.5));
    const [lo,hi]=clampBounds(-span,span);
    return {mode:'lin', min:lo, max:hi, step:0.05, val:clamp(cur,lo,hi)};
  }
  if (d.k==='ac'){
    if (e.type==='idc'){
      const hi=Math.min(d.max??10, Math.max(0.05, cur*2));
      return {mode:'lin', min:0, max:hi, step:+(hi/200).toPrecision(2), val:clamp(cur,0,hi)};
    }
    if (cur<=0.1) return {mode:'lin', min:0, max:1, step:0.005, val:clamp(cur,0,1)};
    const hi=Math.min(d.max??1000, Math.max(12, Math.ceil(cur*2)));
    return {mode:'lin', min:0, max:hi, step:0.05, val:clamp(cur,0,hi)};
  }
  if (d.k==='Iph'){
    const hi=Math.min(d.max??1e-3, Math.max(1e-4, cur*2));
    return {mode:'lin', min:0, max:hi, step:1e-6, val:clamp(cur,0,hi)};
  }
  if (d.k==='BV'){
    const hi=Math.min(d.max??500, Math.max(24, Math.ceil(cur*1.5)));
    return {mode:'lin', min:Math.max(d.min??0.5,1), max:hi, step:0.1, val:clamp(cur,1,hi)};
  }
  if (d.k==='phase') return {mode:'lin', min:d.min??-360, max:d.max??360, step:1, val:clamp(cur,-360,360)};
  if (d.k==='n' || d.k==='m'){
    const lo=d.min??0, hi=d.max??1;
    return {mode:'lin', min:lo, max:hi, step:d.step??0.01, val:clamp(cur,lo,hi)};
  }
  return null;
}
function paramRowHTML(e,d,adv){
  if(d.k==='polarity'){
    return `<div class="param-row"><label for="pPolarity">${pick('极性','Polarity')}</label>
      <select id="pPolarity">${[1,-1].map(p=>`<option value="${p}"${e.params.polarity===p?' selected':''}>${CL.analog.modelName(e.type,{polarity:p})}</option>`).join('')}</select></div>`;
  }
  const fam=famOf(d.u);
  const u=bestUnit(e.params[d.k]??d.def, fam);
  const val=(e.params[d.k]??d.def)/u[1];
  const spec=sliderSpec(e,d);
  const english=d.k==='vt0'&&e.type==='jfet'?'Normalized pinch-off voltage':analogParamLabels[d.k];
  const pl = CL.analog.isType(e.type)&&LN()==='en' ? {main:english,sub:d.k} : CL.I18N.paramLabel(d);
  const suffix=d.u&&!UFAM[d.u]?d.u:'';
  const slider=spec
    ? `<input type="range" class="param-slider" data-range="${d.k}" data-scale="${spec.mode}" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.val}" aria-label="${esc(pl.main)}">`
    : '';
  return `<div class="param-row${spec?' has-slider':''}" data-param="${d.k}">
    <label for="model-${d.k}">${pl.main}<small>${pl.sub}</small></label>
    <input type="text" id="model-${d.k}" data-num="${d.k}" value="${Math.abs(val)<1e6? +val.toPrecision(5): val.toExponential(3)}">
    <select data-unit="${d.k}" aria-label="${pick('单位','Unit')}">${(UFAM[fam]||UFAM['']).map(x=>`<option value="${x[1]}"${x[0]===u[0]?' selected':''}>${x[0]||suffix}</option>`).join('')}</select>
    ${slider}
  </div>`;
}
function bindParamRows(body, e){
  body.querySelector('#pPolarity')?.addEventListener('change',event=>app.paramChanged(e,'polarity',+event.target.value));
  const defs=PARAM_DEFS[e.type]||[];
  body.querySelectorAll('[data-param]').forEach(row=>{
    const k=row.dataset.param;
    const d=defs.find(p=>p.k===k);
    const fam=d?famOf(d.u):'';
    const num=row.querySelector('[data-num]');
    const unit=row.querySelector('[data-unit]');
    const range=row.querySelector('[data-range]');
    const syncSlider=(v)=>{
      if (!range || !isFinite(v)) return;
      if (range.dataset.scale==='log'){
        if (v<=0) return;
        const lv=Math.log10(v);
        if (lv<+range.min) range.min=Math.floor(lv);
        if (lv>+range.max) range.max=Math.ceil(lv);
        range.value=lv;
      } else {
        if (v<+range.min) range.min=v;
        if (v>+range.max) range.max=v;
        range.value=v;
      }
    };
    const apply=()=>{
      const v=CL.util.parseVal(num.value)*Number(unit.value);
      if (CL.analog.isType(e.type)&&!CL.analog.validParams(e.type,{...e.params,[k]:v})){
        num.value=+(e.params[k]/Number(unit.value)).toPrecision(5);
        num.focus();
        const bounds=`${fmt(d.min,d.u)} … ${fmt(d.max,d.u)}`;
        app.toast(k==='vlo'||k==='vhi'
          ?pick('检查输出上下限，最小间隔为 1 mV。','Check the output limits. Minimum separation is 1 mV.')
          :pick(`请输入范围内的数值 ${bounds}`,`Enter a value within ${bounds}`),'err');
        return;
      }
      if (isFinite(v)){
        app.paramChanged(e, k, v);
        syncSlider(v);
      }
    };
    num.addEventListener('change', apply);
    unit.addEventListener('change', apply);
    if (range){
      let dragUndoPushed=false;
      const endDrag=()=>{ dragUndoPushed=false; };
      range.addEventListener('change', endDrag);
      range.addEventListener('pointerup', endDrag);
      range.addEventListener('blur', endDrag);
      range.addEventListener('input', ()=>{
        let v = range.dataset.scale==='log' ? Number(Math.pow(10, +range.value).toPrecision(3)) : +range.value;
        if (d){
          if (d.min!==undefined) v=Math.max(d.min, v);
          if (d.max!==undefined) v=Math.min(d.max, v);
        }
        const u=bestUnit(v, fam);
        const optIdx=[...unit.options].findIndex(o=>Number(o.value)===u[1]);
        if (optIdx>=0) unit.selectedIndex=optIdx;
        const scaled=v/Number(unit.value);
        num.value = Math.abs(scaled)<1e6 ? +scaled.toPrecision(4) : scaled.toExponential(2);
        app.paramChanged(e, k, v, {skipUndo: dragUndoPushed});
        dragUndoPushed=true;
      });
    }
  });
}

REFRESH.props=(body)=>{
  const sel=app.getSelectedElements();
  if (sel.length!==1){ 
    const st=app.state, S=st.circuit;
    const stats=body.querySelector('#circuitStats');
    if (stats) stats.innerHTML=kvRow(T('元件'), S.elements.length)+kvRow(T('导线 (数量)'), S.wires.length)+
      kvRow(T('二极管'), S.elements.filter(e=>CL.util.isDiodeType(e.type)).length)+
      kvRow(T('节点'), st.net? st.net.nodeCount:'—');
    return; 
  }
  const e=sel[0];
  const dcb=body.querySelector('#propDcBody');
  if (!dcb) return;
  const dc=app.state.dc;
  if (!dc||!dc.ok){ dcb.innerHTML=`<div class="note warn">${T('DC 分析失败')}</div>`+warnChip(dc?.errors?.map(x=>x.msg)); return; }
  const r=dc.elemRes.get(e.id);
  let html='';
  if (r){
    html+=kvRow(T('电压 V'), fmt(r.v,'V'),'blue');
    html+=kvRow(T('电流 I'), fmt(r.i,'A'),'orange');
    html+=r.analog?kvRow(pick('端口净功率','Net port power'),fmt(r.p,'W')):kvRow(T('功耗 P'),fmt(Math.abs(r.p),'W'));
    if (r.state) html+=kvRow(T('状态'), r.state.tag);
    if (r.vj!==undefined) html+=kvRow(T('结电压 V<sub>j</sub>'), fmt(r.vj,'V'));
    if (r.gd!==undefined) html+=kvRow('g<sub>d</sub>', fmt(r.gd,'S'),'gold');
    if (r.gd>0) html+=kvRow('r<sub>d</sub>', fmt(1/r.gd,'Ω'),'gold');
    if (e.type==='led') html+=kvRow(T('相对亮度'), (clampPct(Math.abs(r.i)/0.02)*100).toFixed(0)+' %','green');
    if (r.analog) html+=analogRows(e,r,true);
  } else if (e.type==='gnd'){ html=`<div class="note">${T('参考节点 (0 V)')}</div>`; }
  dcb.innerHTML=html;
};
function clampPct(x){ return clamp(x,0,1); }

/* ════════════════ DC 工作点页 ════════════════ */
BUILD.dc=(body)=>{
  body.innerHTML=`
    <div id="dcStatus"></div>
    <div class="btn-row analysis-export"><button class="btn" id="exportOp">${pick('导出 SPICE .op','Export SPICE .op')}</button></div>
    <div class="card"><h4>${T('Node Voltages <span class="h-en">节点电压</span>')}</h4><div id="dcNodes"></div></div>
    <div class="card"><h4>${T('Elements · V / I / P <span class="h-en">元件结果 (点击行选中)</span>')}</h4><div id="dcElems"></div></div>
    <div class="card" id="dcAnalogCard" hidden><h4>${pick('有源器件工作点','Active-device operating points')}</h4><div id="dcAnalog"></div></div>
    <div class="card">
      <h4>${T('DC Sweep <span class="h-en">直流扫描 · 转移特性</span>')}</h4>
      <div class="param-row"><label>${T('扫描源')}</label><select id="swSrc"></select></div>
      <div class="param-row"><label>${T('观察量')}</label><select id="swTarget"></select></div>
      <div class="param-row"><label>${T('范围 (V)')}</label>
        <input type="text" id="swA" style="width:56px" value="0"><span style="color:var(--txt3)">→</span>
        <input type="text" id="swB" style="width:56px" value="15"></div>
      <div class="btn-row"><button class="btn primary" id="swRun">${T('运行扫描')}</button></div>
      <div id="swChart"></div>
    </div>
    ${CL.explain.ANALYSIS.dc}`;
  body.querySelector('#swRun').addEventListener('click', runDCSweep);
  body.querySelector('#exportOp').addEventListener('click',()=>app.exportSpice({kind:'op'}));
  refreshDcSelects(body, true);
};
REFRESH.dc=(body)=>{
  const st=app.state, dc=st.dc;
  const status=body.querySelector('#dcStatus');
  if (!status) return;
  body.querySelector('#exportOp').disabled=!dc?.ok||!st.circuit.elements.some(e=>e.type!=='gnd');
  if (!dc){ status.innerHTML=`<span class="chip warn">${T('无结果')}</span>`; return; }
  if (!dc.ok){
    status.innerHTML=`<span class="chip err">${T('DC 求解失败')}</span>`+warnChip([dc.error])+warnChip(dc.warnings);
    body.querySelector('#dcNodes').innerHTML='';
    body.querySelector('#dcElems').innerHTML='';
    body.querySelector('#dcAnalogCard').hidden=true;
    return;
  }
  status.innerHTML=`<span class="chip ok">${T('收敛 · Newton–Raphson {n} 次迭代', {n:dc.iters})}</span>
    <span class="chip info">${T('{n} 节点', {n:st.net.nodeCount})}</span>`+
    (st.net.autoGround?`<span class="chip warn">${T('自动参考节点')}</span>`:'')+
    warnChip(dc.warnings);
  /* 节点表 */
  let nh=`<table class="data"><tr><th>${T('节点')}</th><th>${T('电压 V')}</th></tr>`;
  nh+=`<tr><td>${T('GND (参考)')}</td><td>0 V</td></tr>`;
  for (const n of st.net.nodes){
    nh+=`<tr><td>${esc(n.name)}</td><td>${fmt(dc.nv[n.idx],'V')}</td></tr>`;
  }
  body.querySelector('#dcNodes').innerHTML=nh+'</table>';
  /* 元件表 */
  let eh=`<table class="data"><tr><th>${T('元件')}</th><th>V</th><th>I</th><th>P</th><th>${T('状态')}</th></tr>`;
  for (const e2 of st.circuit.elements){
    const r=dc.elemRes.get(e2.id);
    if (!r) { eh+=`<tr data-elem="${e2.id}"><td>${esc(e2.name)}</td><td>—</td><td>—</td><td>—</td><td></td></tr>`; continue; }
    eh+=`<tr data-elem="${e2.id}"><td>${esc(e2.name)} <span class="tag">${TN(e2.type)}</span></td>
      <td>${fmt(r.v,'V',2)}</td><td>${fmt(r.i,'A',2)}</td><td>${fmt(Math.abs(r.p),'W',2)}</td>
      <td>${r.analog?pick(...analogRegion[r.analog.region]):r.state?`<span class="chip ${r.state.cls}" style="font-size:10px;padding:1px 7px">${r.state.tag}</span>`:''}</td></tr>`;
  }
  eh+=`<tr><td><b>${T('合计耗散')}</b></td><td></td><td></td><td><b>${fmt(dc.totalDiss,'W',2)}</b></td><td></td></tr>`;
  const et=body.querySelector('#dcElems');
  et.innerHTML=eh+'</table>';
  et.querySelectorAll('tr[data-elem]').forEach(tr=>{
    tr.style.cursor='pointer';
    tr.addEventListener('click', ()=>app.setSelection([{kind:'elem', id:tr.dataset.elem}]));
  });
  const active=st.circuit.elements.filter(e=>dc.elemRes.get(e.id)?.analog);
  body.querySelector('#dcAnalogCard').hidden=active.length===0;
  body.querySelector('#dcAnalog').innerHTML=active.map(e=>
    `<details class="analog-details"${active.length===1?' open':''}><summary>${esc(e.name)} · ${TN(e.type)}</summary>${analogRows(e,dc.elemRes.get(e.id),true)}</details>`
  ).join('');
  refreshDcSelects(body, false);
};
function refreshDcSelects(body, useDefault){
  const srcSel=body.querySelector('#swSrc'), tgtSel=body.querySelector('#swTarget');
  if (!srcSel) return;
  const st=app.state;
  const srcs=st.circuit.elements.filter(e=>CL.util.isVSourceType(e.type));
  srcSel.innerHTML=srcs.map(s=>`<option value="${s.id}">${esc(s.name)} (${esc(CL.util.paramSummary(s))})</option>`).join('');
  const tgts=[];
  for (const n of (st.net?st.net.nodes:[])) tgts.push({v:'n'+n.idx, t:'V('+n.name+')'});
  for (const e of st.circuit.elements){
    if (CL.util.isDiodeType(e.type)||CL.analog.isType(e.type)) tgts.push({v:'i'+e.id, t:'I('+e.name+')'});
  }
  tgtSel.innerHTML=tgts.map(t=>`<option value="${t.v}">${esc(t.t)}</option>`).join('');
  if (useDefault && st.outNode!=null){
    const want='n'+st.outNode;
    if ([...tgtSel.options].some(o=>o.value===want)) tgtSel.value=want;
  } else if (tgtSel.dataset.cur && [...tgtSel.options].some(o=>o.value===tgtSel.dataset.cur)){
    tgtSel.value=tgtSel.dataset.cur;
  }
  tgtSel.dataset.cur=tgtSel.value;
  tgtSel.onchange=()=>{ tgtSel.dataset.cur=tgtSel.value; };
}
function runDCSweep(){
  const body=document.getElementById('anBody');
  const st=app.state;
  const srcId=body.querySelector('#swSrc').value;
  const src=st.circuit.elements.find(e=>e.id===srcId);
  if (!src) return;
  const tgt=body.querySelector('#swTarget').value;
  const a=CL.util.parseVal(body.querySelector('#swA').value)||0;
  const b=CL.util.parseVal(body.querySelector('#swB').value);
  if (!isFinite(b)) { app.toast(T('请输入扫描终点'),'warn'); return; }
  const NPTS=80;
  const xs=[], ys=[];
  const orig=src.params.dc;
  const nodeIdx = tgt.startsWith('n')? +tgt.slice(1) : null;
  const tgtEl = tgt.startsWith('i')? st.circuit.elements.find(e=>e.id===tgt.slice(1)) : null;
  try{
    for (let i=0;i<=NPTS;i++){
      src.params.dc = a+(b-a)*i/NPTS;
      app.recomputeSilent();
      const dc=st.dc;
      let y=NaN;
      if (dc&&dc.ok){
        if (nodeIdx!=null) y=dc.nv[nodeIdx]||0;
        else if (tgtEl){ const r=dc.elemRes.get(tgtEl.id); y=r?r.i:NaN; }
      }
      xs.push(src.params.dc); ys.push(y);
    }
  } finally { src.params.dc=orig; app.recompute(); }
  if (!body.querySelector('#swChart').querySelector('canvas')){
    body.querySelector('#swChart').innerHTML=chartBox('dcSweepCv','',210);
  }
  const c=mkChart('dcSweepCv',{});
  if (c) c.setData([{x:xs,y:ys,color:'#5ab0ff',width:1.8}],
    {xLabel:T('扫描值 (V)'), yLabel: tgt.startsWith('n')?'V (V)':'I (A)'});
}

/* ════════════════ I–V 特性页 ════════════════ */
BUILD.iv=(body)=>{
  body.innerHTML=`
    <div class="iv-head"><label style="font-size:11.5px;color:var(--txt2)">${T('选择二极管')}</label><select id="ivDiode"></select>
      <label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--txt2);cursor:pointer;margin-left:auto">
        <input type="checkbox" id="ivTemp" ${pst.ivTemp?'checked':''}> ${T('温度族 T±25K')}</label></div>
    ${chartBox('ivCv',T('器件 I–V 特性 (端口电压, 含 Rs 压降)。金色点 = 工作点 Q, 虚线 = Q 点切线 (斜率 g_d)。'),230)}
    <div class="card"><h4>${T('工作点读数 <span class="h-en">Q-point Readout</span>')}</h4><div id="ivRead"></div></div>
    <div id="ivExtra"></div>
    ${CL.explain.ANALYSIS.iv}`;
  body.querySelector('#ivDiode').addEventListener('change', e=>{
    pst.ivDiode=e.target.value; build('iv', true);
  });
  body.querySelector('#ivTemp').addEventListener('change', e=>{ pst.ivTemp=e.target.checked; build('iv', false); });
};
REFRESH.iv=(body)=>{
  const st=app.state;
  const sel=body.querySelector('#ivDiode');
  if (!sel) return;
  const diodes=st.circuit.elements.filter(e=>CL.util.isDiodeType(e.type));
  if (!diodes.length){ 
    body.innerHTML=`<div class="card"><p>${T('电路中没有二极管。从左侧元件库拖入一个 PN Junction Diode 开始实验。')}</p></div>`+CL.explain.ANALYSIS.iv;
    cache.iv=false; return;
  }
  if (!pst.ivDiode || !diodes.find(d=>d.id===pst.ivDiode)){
    const selEl=app.getSelectedElements().find(e=>CL.util.isDiodeType(e.type));
    pst.ivDiode = selEl? selEl.id : diodes[0].id;
  }
  sel.innerHTML=diodes.map(d=>`<option value="${d.id}"${d.id===pst.ivDiode?' selected':''}>${esc(d.name)} (${TN(d.type)})</option>`).join('');
  const D=diodes.find(d=>d.id===pst.ivDiode);
  const dc=st.dc;
  const r = dc&&dc.ok? dc.elemRes.get(D.id):null;
  const Tk=st.settings.T;
  const model=diodeJunction(D.type, D.params, Tk);
  const Rs=D.params.Rs||0;

  /* 曲线范围: 正向限制在 i≈0.25A 以内, 避免指数爆表 */
  const nVt=model.vtn, Is=model.Is;
  const vMax=clamp(nVt*Math.log(0.25/Math.max(Is,1e-30)), 0.45, 3.6)+0.05;
  let vMin=-1.6;
  if (D.type==='zener') vMin=-(D.params.BV + Math.max(1.6, D.params.BV*0.3));
  if (D.type==='photo') vMin=-2.5;
  if (D.type==='varactor') vMin=-(D.params.phi0*2);
  const NP=320;
  const xs=[],ys=[];
  for (let i=0;i<=NP;i++){
    const vj=vMin+(vMax-vMin)*i/NP;
    const ij=model.iv(vj);
    xs.push(vj+Rs*ij); ys.push(ij);
  }
  const series=[{x:xs,y:ys,color:'#3ddba6',width:1.8,label:'I–V'}];
  if (pst.ivTemp){
    for (const dT of [-25, 25]){
      const mm=diodeJunction(D.type, D.params, Tk+dT);
      const xs2=[],ys2=[];
      for (let i=0;i<=220;i++){
        const vj=vMin+(vMax-vMin)*i/220; const ij=mm.iv(vj);
        xs2.push(vj+Rs*ij); ys2.push(ij);
      }
      series.unshift({x:xs2,y:ys2,color:dT<0?'#1f5a75':'#7a4630',width:1.2,label:(dT>0?'+':'')+dT+'K'});
    }
  }
  const markers=[], hlines=[], vlines=[];
  if (r){
    const vQ=r.v, iQ=r.i, gd=r.gd||0;
    markers.push({x:vQ,y:iQ,color:'#ffd166',label:`Q (${fmt(vQ,'V',2)}, ${fmt(iQ,'A',2)})`});
    /* 切线 */
    const dx=(vMax-vMin)*0.5;
    series.push({x:[vQ-dx,vQ+dx], y:[iQ-gd*dx, iQ+gd*dx], color:'#ffd166', dash:[6,4], width:1.4, label:T('切线')});
    /* 负载线 */
    const ll=detectLoadLine(st);
    if (ll){
      series.push({x:[vMin,vMax], y:[(ll.E-vMin)/ll.R,(ll.E-vMax)/ll.R], color:'#cf8df0', dash:[3,3], width:1.3, label:T('负载线')});
    }
    body.querySelector('#ivRead').innerHTML=
      kvRow('V<sub>DQ</sub>', fmt(vQ,'V'),'blue')+
      kvRow('I<sub>DQ</sub>', fmt(iQ,'A'),'orange')+
      kvRow('g<sub>d</sub> = di/dv|<sub>Q</sub>', fmt(gd,'S'),'gold')+
      kvRow('r<sub>d</sub> = 1/g<sub>d</sub>', fmt(gd>0?1/gd:Infinity,'Ω'),'gold')+
      kvRow('nV<sub>T</sub>', fmt(model.vtn,'V'))+
      kvRow('I<sub>S</sub>(T)', fmt(Is,'A'))+
      (ll?kvRow(T('负载线'), T('i = ({e} − v)/{r}', {e:fmt(ll.E,'V',2), r:fmt(ll.R,'Ω')}),'purple'):'');
  } else {
    body.querySelector('#ivRead').innerHTML=`<div class="note warn">${T('DC 分析失败, 无法标注 Q 点')}</div>`;
  }
  if (D.type==='zener') vlines.push({x:-D.params.BV, color:'#ffab5e', label:`−V_Z (${fmt(D.params.BV,'V',2)})`});
  const c=charts.ivCv && charts.ivCv.cv.isConnected? charts.ivCv : (charts.ivCv=mkChart('ivCv',{yUnit:'A'}));
  if (c) c.setData(series,{markers,hlines,vlines,xLabel:'V (V)',yLabel:'I (A)'});
};
/* 检测 V–R–D 简单串联回路 → 负载线 */
function detectLoadLine(st){
  const dc=st.dc, net=st.net;
  if (!dc||!dc.ok||!net) return null;
  const S=st.circuit;
  const srcs=S.elements.filter(e=>CL.util.isVSourceType(e.type) && !e.params.ac);
  const res=S.elements.filter(e=>e.type==='res');
  const ds=S.elements.filter(e=>CL.util.isDiodeType(e.type)&&e.type!=='varactor');
  if (srcs.length!==1||res.length!==1||ds.length!==1) return null;
  if (S.elements.filter(e=>e.type!=='gnd').length!==3) return null;
  const V=srcs[0], R=res[0], D=ds[0];
  const pairs=[[net.pn(V,0),net.pn(V,1)],[net.pn(R,0),net.pn(R,1)],[net.pn(D,0),net.pn(D,1)]];
  if (pairs.some(p=>p[0]==null||p[1]==null||p[0]===p[1])) return null;
  const common=(a,b)=>{ const s=new Set(); for (const x of a) if (b.includes(x)) s.add(x); return [...s][0] ?? null; };
  const cVR=common(pairs[0],pairs[1]), cVD=common(pairs[0],pairs[2]), cRD=common(pairs[1],pairs[2]);
  if (cVR==null||cVD==null||cRD==null||cVR===cVD||cVR===cRD||cVD===cRD) return null;
  const plus=pairs[0][0], minus=pairs[0][1], dA=pairs[2][0];
  const ok = (cVR===plus && cVD===minus && dA===cRD) || (cVR===minus && cVD===plus && dA===cVD);
  if (!ok) return null;
  return {E:V.params.dc, R:R.params.R};
}

/* ════════════════ 小信号页 ════════════════ */
BUILD.ss=(body)=>{
  body.innerHTML=`
    <div class="card">
      <h4>${T('Small-Signal Parameters <span class="h-en">小信号参数 (由 DC 工作点求导)</span>')}</h4>
      <div class="rrow"><label>分析频率 f₀</label><input type="text" id="ssF0" value="${app.state.settings.f0}">
        <select id="ssF0u"><option>Hz</option><option selected>kHz</option><option>MHz</option></select></div>
      <div id="ssDiodes"></div>
      <div class="btn-row">
        <button class="btn primary" id="btnGenSS">${T('生成小信号等效电路')}</button>
        <button class="btn" id="btnCmpSS">${T('⬓ 与原电路对比')}</button>
      </div>
      <div class="note">${T('等效电路保留原拓扑: 元件在原位置被替换。切到「小信号模式」/「对比模式」查看, 左下角有对应关系图例。')}</div>
    </div>
    <div class="card"><h4>${T('转换对应表 <span class="h-en">Original → Small-Signal</span>')}</h4><div id="ssMap"></div></div>
    <div class="card"><h4>${T('传递特性 @ f₀ <span class="h-en">Transfer (需设置输入/输出节点)</span>')}</h4><div id="ssH"></div></div>
    <div class="card" id="ssDiodeLesson">
      <h4>${T('线性近似 vs 真实响应 <span class="h-en">Linearization Quality</span>')}</h4>
      <div id="ssLinHint" class="note">${T('需要: 电路中有一个带 AC 分量的电压源。下面滑块直接修改它的 AC 幅度。')}</div>
      <div class="rrow"><label>${T('AC 幅度')}</label><input type="range" id="ssAmp" min="0.001" max="0.6" step="0.001" value="0.01">
        <span class="rval" id="ssAmpV"></span></div>
      ${chartBox('ssLinCv',T('橙色 = 瞬态算出的真实 i_D (非线性), 金色虚线 = 小信号线性近似 I_Q + g_d·(v_D−V_Q)。两线重合 → 小信号近似有效。'),210)}
      <div id="ssLinErr"></div>
      <div class="btn-row"><button class="btn" id="btnErrSweep">${T('计算「误差 vs 幅度」曲线')}</button></div>
      <div id="ssErrSweep"></div>
    </div>
    ${CL.explain.ANALYSIS.ss}`;
  const f0=body.querySelector('#ssF0');
  f0.addEventListener('change', ()=>{
    const u=body.querySelector('#ssF0u').value;
    const mult={'Hz':1,'kHz':1e3,'MHz':1e6}[u]||1;
    const v=CL.util.parseVal(f0.value)*mult;
    if (Number.isFinite(v)&&v>0){ app.state.settings.f0=v; app.recompute(); app.scheduleAutosave(); }
  });
  body.querySelector('#btnGenSS').addEventListener('click', ()=>app.setMode('ss'));
  body.querySelector('#btnCmpSS').addEventListener('click', ()=>app.setMode('compare'));
  const amp=body.querySelector('#ssAmp');
  amp.addEventListener('input', ()=>{
    const src=app.state.linSource;
    if (src) app.paramChanged(src,'ac',Number(amp.value));
  });
  body.querySelector('#btnErrSweep').addEventListener('click', runAmpErrorSweep);
};
REFRESH.ss=(body)=>{
  const st=app.state, dc=st.dc;
  const dd=body.querySelector('#ssDiodes');
  if (!dd) return;
  /* f0 输入显示 */
  const f0el=body.querySelector('#ssF0');
  if (f0el && document.activeElement!==f0el){
    const u=body.querySelector('#ssF0u').value;
    const mult={'Hz':1,'kHz':1e3,'MHz':1e6}[u]||1;
    if (isFinite(st.settings.f0/mult)) f0el.value=+(st.settings.f0/mult).toPrecision(5);
  }
  body.querySelector('#btnGenSS').disabled=!dc?.ok;
  body.querySelector('#btnCmpSS').disabled=!dc?.ok;
  if (!dc||!dc.ok){
    dd.innerHTML=`<div class="note warn">${T('需要先成功求解 DC 工作点')}</div>`;
    for (const id of ['ssMap','ssH']) body.querySelector('#'+id).textContent='';
    body.querySelector('#ssDiodeLesson').hidden=true;
    return;
  }
  /* 每个二极管的 gd/rd 卡片 */
  const diodes=st.circuit.elements.filter(e=>CL.util.isDiodeType(e.type));
  let html='';
  for (const d of diodes){
    const r=dc.elemRes.get(d.id);
    if (!r) continue;
    const gd=r.gd||0, rd=gd>0?1/gd:Infinity;
    const info=st.ss? st.ss.diodeInfo.get(d.id):null;
    const Tk=st.settings.T;
    html+=`<div style="background:var(--bg0);border-radius:8px;padding:8px 10px;margin:6px 0">
      <div style="font-weight:600;color:var(--txt)">${esc(d.name)} <span style="color:var(--txt3);font-weight:400;font-size:11px">${TN(d.type)}</span></div>
      ${kvRow(T('Q 点 I<sub>DQ</sub>'), fmt(r.i,'A'),'orange')}
      ${kvRow(T('Q 点 V<sub>DQ</sub>'), fmt(r.v,'V'),'blue')}
      ${kvRow('g<sub>d</sub> = dI/dV|<sub>Q</sub>', fmt(gd,'S'),'gold')}
      ${kvRow('r<sub>d</sub>', fmt(rd,'Ω'),'gold')}
      ${kvRow('C<sub>j</sub>(V<sub>Q</sub>)', r.cj>0?fmt(r.cj,'F'):T('未启用 (Cj0=0)'))}
    </div>
    <div class="formula" style="margin:4px 0 8px">
      g<sub>d</sub> = <span class="frac"><span>I<sub>S</sub></span><span>nV<sub>T</sub></span></span>e<sup>V<sub>DQ</sub>/(nV<sub>T</sub>)</sup> = <span class="res">${fmt(gd,'S')}</span>
      &nbsp;⇒&nbsp; r<sub>d</sub> = <span class="frac"><span>nV<sub>T</sub></span><span>I<sub>DQ</sub>+I<sub>S</sub></span></span> ≈ <span class="frac"><span>nV<sub>T</sub></span><span>I<sub>DQ</sub></span></span> = <span class="res">${fmt(rd,'Ω')}</span>
      <div style="font-size:10.5px;color:var(--txt3)">${T('V<sub>T</sub>={vt} (T={tK}), n={n}, I<sub>S</sub>={is}。近似 r<sub>d</sub>≈nV<sub>T</sub>/I<sub>DQ</sub> 的成立条件: I<sub>DQ</sub> ≫ I<sub>S</sub> (正向导通)。', {vt:fmt(vt(Tk),'V',3), tK:Tk.toFixed(1), n:d.params.n, is:fmt(r.model?r.model.Is:d.params.Is,'A')})}</div>
    </div>`;
    if (info&&info.note) html+=`<div class="note">${info.note}</div>`;
  }
  for (const e of st.circuit.elements){
    const r=dc.elemRes.get(e.id);
    if (r?.analog) html+=`<details class="analog-details" open><summary>${esc(e.name)} · ${TN(e.type)}</summary>`
      +analogRows(e,r,false)+analogBranches(e,r.analog)+'</details>';
  }
  dd.innerHTML=html;

  /* 对应表 */
  const mp=body.querySelector('#ssMap');
  if (st.ss){
    mp.innerHTML=`<table class="data"><tr><th>${T('元件')}</th><th>${T('→ 小信号等效')}</th><th>${T('值')}</th></tr>`+
      st.ss.mapping.map(m=>`<tr><td>${esc(m.name)}</td><td>${m.rule}</td><td class="v" style="color:var(--gold)">${m.val}</td></tr>`).join('')+'</table>';
  }
  /* H(f0) */
  const hEl=body.querySelector('#ssH');
  if (st.acH){
    hEl.innerHTML=kvRow('|H(jω₀)|', fmt(st.acH.mag,''),'gold')+
      kvRow(pick('增益','Gain'),isFinite(st.acH.dB)?st.acH.dB.toFixed(2)+' dB':'−∞')+
      kvRow(T('相位'), st.acH.ph.toFixed(1)+'°','purple')+
      kvRow('V<sub>out</sub>(f₀)', `${fmt(st.acH.vout.re,'V')} ${st.acH.vout.im>=0?'+j':'−j'}${fmt(Math.abs(st.acH.vout.im),'V')}`)+
      `<div class="note">${T('H = V<sub>out</sub>/V<sub>in</sub>, 在 f₀={f0} 处由小信号电路求解。输入/输出节点: 右键引脚设置 (绿色 IN / 紫色 OUT 标记)。', {f0:fmt(st.settings.f0,'Hz',2)})}</div>`;
  } else {
    hEl.innerHTML=`<div class="note">${T('未设置输入/输出节点 — 右键点击元件引脚 → 「设为输入/输出节点」。')}</div>`;
  }
  /* 线性 vs 实际 */
  const src=st.linSource;
  body.querySelector('#ssDiodeLesson').hidden=!diodes.some(e=>e.type!=='varactor');
  if (body.querySelector('#ssDiodeLesson').hidden) return;
  const hint=body.querySelector('#ssLinHint');
  const ampRow=body.querySelector('#ssAmp');
  if (!src){
    hint.innerHTML=`<div class="note warn">${T('电路中没有电压源的 AC 分量 — 给电源设置 AC 扰动幅度 (选中电源 → AC 扰动幅度), 即可观察线性化效果。')}</div>`;
    ampRow.parentElement.style.display='none';
    body.querySelector('#ssLinCv').parentElement.hidden=true;
  } else {
    hint.style.display='none';
    ampRow.parentElement.style.display='';
    body.querySelector('#ssLinCv').parentElement.hidden=false;
    if (document.activeElement!==ampRow) ampRow.value=src.params.ac;
    body.querySelector('#ssAmpV').textContent=fmt(src.params.ac,'V');
    drawLinComparison(body);
  }
};
function analogBranches(el,model){
  const terminal=i=>i<0?'0':i===3?pick('极点节点','Pole'):TYPES[el.type].pins[i].n;
  const pair=(a,b)=>`${esc(terminal(a))}–${esc(terminal(b))}`;
  const rows=[];
  for (const {a,b,slopes} of model.dc){
    for (const [c,d,g] of slopes){
      if (!g) continue;
      const resistor=a===c&&b===d;
      rows.push({a,b,kind:resistor?'r':'g',value:resistor?modelFmt(1/g,'Ω'):`${modelFmt(g,'S')} × v(${pair(c,d)})`});
    }
  }
  for (const {a,b,c} of model.caps) rows.push({a,b,kind:'c',value:fmt(c,'F')});
  const diagrams={
    r:'M 2,9 H 12 L 15,5 19,13 23,5 27,13 31,5 35,13 38,9 H 48',
    c:'M 2,9 H 22 M 22,3 V 15 M 28,3 V 15 M 28,9 H 48',
    g:'M 2,9 H 15 L 25,2 35,9 25,16 15,9 M 35,9 H 48 M 20,9 H 30 L 27,6 M 30,9 L 27,12',
  };
  return `<table class="data"><thead><tr><th>${pick('支路','Branch')}</th><th>${pick('线性元件','Linear element')}</th></tr></thead><tbody>`
    +rows.map(({a,b,kind,value})=>`<tr><td><span class="linear-branch"><span>${esc(terminal(a))}</span>
      <svg width="50" height="18" viewBox="0 0 50 18" aria-hidden="true"><path d="${diagrams[kind]}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>
      <span>${esc(terminal(b))}</span></span></td><td>${value}</td></tr>`).join('')
    +'</tbody></table>';
}
/* 线性 vs 实际: 跑一次小瞬态 */
function drawLinComparison(body){
  const st=app.state, dc=st.dc;
  if (!dc||!dc.ok) return;
  const D = app.getSelectedElements().find(e=>CL.util.isDiodeType(e.type)) ||
        st.circuit.elements.find(e=>CL.util.isDiodeType(e.type)&&e.type!=='varactor');
  if (!D) return;
  const r=dc.elemRes.get(D.id);
  if (!r) return;
  const f=st.linSource? st.linSource.params.freq : 1000;
  const cfg={tstop: Math.min(6/f, 0.05), steps: 1200, traces:[
    {key:'vd',label:'v_D',type:'elem',ref:D.id,sub:'v'},
  ]};
  const tran=CL.solver.runTransient(st.circuit, st.net, dc, st.settings.T, cfg);
  if (!tran.ok&&!tran.t.length) return;
  const gd=r.gd||0, vQ=r.v, iQ=r.i;
  const t=tran.t, vd=tran.traces.get('vd');
  const iAct=[], iLin=[];
  for (let i=0;i<t.length;i++){
    iAct.push(CL.util.diodeJunction(D.type,D.params,st.settings.T).iv(
      CL.util.solveJunctionV(CL.util.diodeJunction(D.type,D.params,st.settings.T), D.params.Rs||0, vd[i])));
    iLin.push(iQ+gd*(vd[i]-vQ));
  }
  /* 误差 */
  let maxDev=0, maxI=1e-12;
  for (let i=0;i<t.length;i++){
    maxDev=Math.max(maxDev,Math.abs(iAct[i]-iLin[i]));
    maxI=Math.max(maxI,Math.abs(iAct[i]));
  }
  const c=charts.ssLinCv&&charts.ssLinCv.cv.isConnected? charts.ssLinCv : (charts.ssLinCv=mkChart('ssLinCv',{yUnit:'A'}));
  if (c) c.setData([
    {x:t,y:iAct,color:'#ff9e5e',width:1.8,label:T('实际')},
    {x:t,y:iLin,color:'#ffd166',width:1.5,dash:[6,4],label:T('线性近似')},
  ],{xLabel:'t (s)',yLabel:'i_D (A)'});
  const errEl=body.querySelector('#ssLinErr');
  if (errEl){
    const pct=maxDev/maxI*100;
    errEl.innerHTML=kvRow(T('最大偏差 |Δi|/max|i|'), pct.toFixed(2)+' %', pct<5?'green':(pct<20?'orange':'red'))+
      `<div class="gauge"><div style="width:${clamp(pct,0,100)}%"></div><div class="gmark" style="left:5%"></div></div>
      <div class="note ${pct<5?'':'warn'}">${pct<5?T('小信号近似成立 (偏差 < 5%), 线性模型可信'):(pct<20?T('偏差开始显现: 幅度已不算“小”, 二次非线性项产生可观测的谐波失真'):T('明显失真: 线性近似不再成立, 器件在整个摆动范围内经历了不同的 g_d'))}</div>`;
  }
}
function runAmpErrorSweep(){
  const body=document.getElementById('anBody');
  const st=app.state, dc=st.dc;
  const src=st.linSource;
  if (!src||!dc||!dc.ok) { app.toast(T('需要带 AC 分量的电压源'),'warn'); return; }
  const D = app.getSelectedElements().find(e=>CL.util.isDiodeType(e.type)) ||
        st.circuit.elements.find(e=>CL.util.isDiodeType(e.type)&&e.type!=='varactor');
  if (!D) return;
  const r=dc.elemRes.get(D.id);
  const f=src.params.freq;
  const amps=[0.001,0.003,0.01,0.03,0.1,0.3,0.6];
  const xs=[],ys=[];
  const orig=src.params.ac;
  try{
    for (const a of amps){
      src.params.ac=a;
      app.recomputeSilent();
      const cfg={tstop:Math.min(6/f,0.05), steps:800, traces:[{key:'vd',type:'elem',ref:D.id,sub:'v'}]};
      const tr=CL.solver.runTransient(st.circuit, st.net, st.dc, st.settings.T, cfg);
      const vd=tr.traces.get('vd');
      const model=CL.util.diodeJunction(D.type,D.params,st.settings.T);
      const gd=st.dc.elemRes.get(D.id).gd||0, vQ=st.dc.elemRes.get(D.id).v, iQ=st.dc.elemRes.get(D.id).i;
      let md=0, mi=1e-12;
      for (let i=0;i<vd.length;i++){
        const ia=model.iv(CL.util.solveJunctionV(model, D.params.Rs||0, vd[i]));
        const il=iQ+gd*(vd[i]-vQ);
        md=Math.max(md,Math.abs(ia-il)); mi=Math.max(mi,Math.abs(ia));
      }
      xs.push(a); ys.push(md/mi*100);
    }
  } finally { src.params.ac=orig; app.recompute(); }
  const holder=body.querySelector('#ssErrSweep');
  holder.innerHTML=chartBox('ssErrCv',T('最大线性化偏差 (%) 随 AC 输入幅度的增长 — 幅度增大后偏差呈平方律增长 (二次项主导), 这就是“小信号”的边界。'),170);
  const c=mkChart('ssErrCv',{});
  if (c) c.setData([{x:xs,y:ys,color:'#ff7066',width:1.8}],{xLabel:T('AC 幅度 (V)'),yLabel:T('偏差 (%)')});
}

/* ════════════════ 瞬态页 ════════════════ */
BUILD.tran=(body)=>{
  body.innerHTML=`
    <div class="card">
      <h4>${T('Transient Setup <span class="h-en">瞬态设置</span>')}</h4>
      <div class="param-row"><label>${T('仿真时长')}</label><input type="text" id="trT" style="width:70px" value=""><select id="trTu"><option>ms</option><option selected>µs</option><option>s</option></select></div>
      <div class="rrow"><label>${T('步数')}</label><input type="range" id="trSteps" min="500" max="8000" step="100" value="2500"><span class="rval" id="trStepsV"></span></div>
      <div id="trTraces" style="margin:6px 0"></div>
      <label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--txt2);cursor:pointer;margin:2px 0 6px">
        <input type="checkbox" id="trNorm" ${pst.trNorm===false?'':'checked'}> ${T('归一化显示 (每条曲线按自身幅度缩放, 便于同时观察电压与电流)')}</label>
      <div class="btn-row"><button class="btn primary" id="trRun">${T('▶ 运行瞬态分析')}</button></div>
    </div>
    ${chartBox('trCv','',250)}
    <div id="trInfo"></div>
    ${CL.explain.ANALYSIS.tran}`;
  body.querySelector('#trRun').addEventListener('click', ()=>runTran(body,true));
  body.querySelector('#trNorm').addEventListener('change', ()=>runTran(body,true));
  const tu=body.querySelector('#trTu');
  tu.addEventListener('change', ()=>{ pst.tranUnit=tu.value; });
  if (pst.tranUnit) tu.value=pst.tranUnit;
  const sp=body.querySelector('#trSteps');
  sp.addEventListener('input', ()=>{ body.querySelector('#trStepsV').textContent=sp.value; });
  sp.addEventListener('change', ()=>runTran(body,true));
};
REFRESH.tran=(body)=>{
  const st=app.state;
  const tIn=body.querySelector('#trT');
  if (!tIn) return;
  if (document.activeElement!==tIn){
    const u=body.querySelector('#trTu').value;
    const mult={'ms':1e3,'µs':1e6,'s':1}[u]||1;
    const cur = pst.tranTstop ?? autoTstop(st);
    tIn.value=+(cur*mult).toPrecision(4);
  }
  body.querySelector('#trStepsV').textContent=body.querySelector('#trSteps').value;
  /* 可选轨迹 */
  const list=availTraces(st);
  const tc=body.querySelector('#trTraces');
  if (!pst.trSel){
    pst.trSel={};
    for (const tr of list) pst.trSel[tr.key] = tr.defaultOn;
  }
  for (const tr of list) if (!(tr.key in pst.trSel)) pst.trSel[tr.key]=tr.defaultOn;
  tc.innerHTML=list.map(tr=>`<label style="display:inline-flex;align-items:center;gap:4px;margin:3px 8px 3px 0;font-size:11.5px;cursor:pointer">
    <input type="checkbox" data-tr="${tr.key}" ${pst.trSel[tr.key]?'checked':''}>
    <span style="color:${tr.color}">━</span> ${esc(tr.label)}</label>`).join('');
  tc.querySelectorAll('[data-tr]').forEach(cb=>{
    cb.addEventListener('change', ()=>{ pst.trSel[cb.dataset.tr]=cb.checked; runTran(body,false); });
  });
  if (pst.tranStale!==false) runTran(body,false);
};
function autoTstop(st){
  let fmax=0;
  for (const e of st.circuit.elements){
    if (CL.util.isVSourceType(e.type)||e.type==='idc'){
      if (e.params.ac>0&&e.params.freq>fmax) fmax=e.params.freq;
    }
  }
  const T=fmax>0? 1/fmax : 1e-3;
  return clamp(8*T, 1e-4, 0.2);
}
function availTraces(st){
  const list=[];
  const pal=['#5ab0ff','#cf8df0','#3ddba6','#ff9e5e','#ff7066','#4dd0e1','#ffd166','#f28ab2'];
  let ci=0;
  const nodeLabel=(ref)=>{
    const t=app.resolveTerm(ref);
    if (!t) return null;
    const ni=app.nodeOfTerm(ref);
    if (ni==null) return null;
    return {ni, label: t.kind==='pin'? `${t.el.name}·${TYPES[t.el.type].pins[t.pin].n}` : T('导线点')};
  };
  const seen=new Set();
  for (const ref of [...(st.circuit.probes||[]), ...(st.circuit.ins||[]), ...(st.circuit.outs||[])]){
    const r=nodeLabel(ref);
    if (!r||seen.has(r.ni)) continue;
    seen.add(r.ni);
    list.push({key:'n'+r.ni, label:'V('+r.label+')', type:'node', ref:r.ni, color:pal[ci++%pal.length], defaultOn:true});
  }
  for (const e of st.circuit.elements){
    if (CL.util.isDiodeType(e.type)&&e.type!=='varactor'){
      list.push({key:'i_'+e.id, label:'i('+e.name+')', type:'elem', ref:e.id, sub:'i', color:pal[ci++%pal.length], defaultOn:st.circuit.elements.length<8});
      list.push({key:'v_'+e.id, label:'v('+e.name+')', type:'elem', ref:e.id, sub:'v', color:pal[ci++%pal.length], defaultOn:false});
    }
    if (e.type==='cap'){
      list.push({key:'cv_'+e.id, label:'v_C('+e.name+')', type:'elem', ref:e.id, sub:'cv', color:pal[ci++%pal.length], defaultOn:true});
    }
    if (e.type==='opamp'||e.type==='opampFinite'){
      list.push({key:'v_'+e.id, label:'vout('+e.name+')', type:'elem', ref:e.id, sub:'v', color:pal[ci++%pal.length], defaultOn:true});
      list.push({key:'i_'+e.id, label:'iout('+e.name+')', type:'elem', ref:e.id, sub:'i', color:pal[ci++%pal.length], defaultOn:false});
    }
    if (CL.analog.isType(e.type)&&e.type!=='opampFinite'){
      const [,,reference]=TYPES[e.type].pins;
      const output=TYPES[e.type].pins[1].n;
      list.push({key:'v_'+e.id,label:`v${output}${reference.n}(${e.name})`,type:'elem',ref:e.id,sub:'v',color:pal[ci++%pal.length],defaultOn:false});
      list.push({key:'i_'+e.id,label:`i${output}(${e.name})`,type:'elem',ref:e.id,sub:'i',color:pal[ci++%pal.length],defaultOn:false});
    }
    if (e.type==='vccs'){
      list.push({key:'v_'+e.id, label:'vout('+e.name+')', type:'elem', ref:e.id, sub:'v', color:pal[ci++%pal.length], defaultOn:true});
      list.push({key:'i_'+e.id, label:'iout('+e.name+')', type:'elem', ref:e.id, sub:'i', color:pal[ci++%pal.length], defaultOn:false});
    }
  }
  return list;
}
function runTran(body, force){
  const st=app.state;
  const tIn=body.querySelector('#trT');
  if (!tIn) return;
  const u=body.querySelector('#trTu').value;
  const mult={'ms':1e3,'µs':1e6,'s':1}[u]||1;
  let tstop=CL.util.parseVal(tIn.value)/mult;
  if (!isFinite(tstop)||tstop<=0) tstop=autoTstop(st);
  pst.tranTstop=tstop;
  const steps=+body.querySelector('#trSteps').value;
  if (!st.net){ return; }
  if (!force && pst.tranRunKey===`${st.circuit.rev}:${tstop}:${steps}`){ return; }
  pst.tranRunKey=`${st.circuit.rev}:${tstop}:${steps}`;
  const list=availTraces(st);
  const traces=list.filter(tr=>pst.trSel[tr.key]);
  const cfg={tstop, steps:Math.min(steps,8000), traces};
  const t0=performance.now();
  const tran=CL.solver.runTransient(st.circuit, st.net, st.dc, st.settings.T, cfg);
  const el=performance.now()-t0;
  tran.rev=st.circuit.rev;
  st.tranResult=tran;
  const c=charts.trCv&&charts.trCv.cv.isConnected? charts.trCv : (charts.trCv=mkChart('trCv',{}));
  if (c){
    const norm = body.querySelector('#trNorm') ? body.querySelector('#trNorm').checked : true;
    pst.trNorm = norm;
    const series=traces.map(tr=>{
      let y=tran.traces.get(tr.key)||[];
      const raw=y;
      if (norm){
        let m=0; for (const v of y) m=Math.max(m,Math.abs(v));
        if (m>1e-15) y=y.map(v=>v/m);
      }
      return {x:tran.t, y, realY:raw, color:tr.color, width:1.6, label:tr.label};
    });
    c.setData(series,{xLabel:'t (s)', yLabel: norm? T('归一化幅度'):'V / A'});
  }
  const info=body.querySelector('#trInfo');
  if (info){
    info.innerHTML=`<span class="chip ${tran.ok?'ok':'warn'}">${tran.ok?T('完成'):T('部分完成')}</span>
      <span class="chip info">Δt = ${fmt(tran.dt,'s',3)}</span><span class="chip info">${T('{n} 采样点', {n:tran.t.length})}</span><span class="chip info">${el.toFixed(0)} ms</span>`+
      warnChip(tran.warnings);
  }
}

/* ════════════════ 频率响应页 ════════════════ */
BUILD.ac=(body)=>{
  const cfg=app.state.settings.acSweep||CL.spice.DEFAULT_SWEEP;
  body.innerHTML=`
    <div class="card">
      <h4>${pick('交流扫频 .ac','AC Sweep .ac')}</h4>
      <div class="param-row"><label for="acIn">${T('输入节点 IN')}</label><select id="acIn"></select></div>
      <div class="param-row"><label for="acOut">${T('输出节点 OUT')}</label><select id="acOut"></select></div>
      <div class="param-row"><label for="acFmin">${pick('起始频率 (Hz)','Start (Hz)')}</label><input type="text" id="acFmin" value="${cfg.fmin}"></div>
      <div class="param-row"><label for="acFmax">${pick('终止频率 (Hz)','Stop (Hz)')}</label><input type="text" id="acFmax" value="${cfg.fmax}"></div>
      <div class="param-row"><label for="acPts">${pick('每十倍频程点数','Points / decade')}</label><input type="text" id="acPts" inputmode="numeric" value="${cfg.points}"></div>
      <div class="btn-row">
        <button class="btn primary" id="acRun">${pick('运行扫频','Run sweep')}</button>
        <button class="btn" id="exportAc" disabled>${pick('导出 SPICE .ac','Export SPICE .ac')}</button>
      </div>
      <div id="acInfo" role="status" aria-live="polite"></div>
    </div>
    ${chartBox('acMag',T('Bode 幅频 |H| (dB), 对数频率轴'),190)}
    ${chartBox('acPh',T('相频 ∠H (°)'),150)}
    <div id="acDevices"></div>`;
  body.querySelector('#acRun').addEventListener('click',()=>runAC(body));
  body.querySelector('#exportAc').addEventListener('click',()=>{
    const cfg=runAC(body);
    if (cfg) app.exportSpice({kind:'ac',...cfg});
  });
  for (const id of ['acIn','acOut','acFmin','acFmax','acPts']){
    body.querySelector('#'+id).addEventListener('change',()=>runAC(body));
  }
};
REFRESH.ac=(body)=>{
  const st=app.state;
  const inSel=body.querySelector('#acIn'),outSel=body.querySelector('#acOut');
  if(!inSel) return;
  const nodes=st.net?.nodes||[];
  const previous=pst.acSelection;
  const sameCircuit=previous?.circuit===st.circuit && previous.inFlag===st.inNode && previous.outFlag===st.outNode;
  const source=st.circuit.elements.find(e=>CL.util.isVSourceType(e.type)&&e.params.ac>0);
  const defaultIn=st.inNode>0?st.inNode:st.net?.pn(source||{},0)||nodes[0]?.idx;
  const defaultOut=st.outNode??nodes.find(n=>n.idx!==defaultIn)?.idx??defaultIn;
  const fill=(sel,options,selected,otherwise)=>{
    const use=options.find(o=>o.idx===selected)?.idx??otherwise;
    sel.innerHTML=options.map(o=>`<option value="${o.idx}"${o.idx===use?' selected':''}>${esc(o.name)}</option>`).join('');
  };
  fill(inSel,nodes,sameCircuit?previous.inNode:null,defaultIn);
  fill(outSel,[{idx:0,name:'GND (0 V)'},...nodes],sameCircuit?previous.outNode:null,defaultOut);
  runAC(body);
};
function runAC(body){
  const st=app.state;
  const read=id=>body.querySelector('#'+id).value;
  const {parseVal}=CL.util;
  const cfg={inNode:+read('acIn'),outNode:+read('acOut'),fmin:parseVal(read('acFmin')),
    fmax:parseVal(read('acFmax')),points:Number(read('acPts'))};
  pst.acSelection={circuit:st.circuit,inFlag:st.inNode,outFlag:st.outNode,inNode:cfg.inNode,outNode:cfg.outNode};
  const mC=charts.acMag?.cv.isConnected?charts.acMag:(charts.acMag=mkChart('acMag',{yUnit:'dB'}));
  const pC=charts.acPh?.cv.isConnected?charts.acPh:(charts.acPh=mkChart('acPh',{yUnit:'°'}));
  const info=body.querySelector('#acInfo'), devices=body.querySelector('#acDevices');
  const exportButton=body.querySelector('#exportAc');
  const fail=message=>{
    info.innerHTML=`<div class="note warn">${esc(message)}</div>`;
    exportButton.disabled=true;
    st.acSweep=null;
    mC.setData([]);
    pC.setData([]);
    return null;
  };
  const active=st.circuit.elements.filter(el=>st.dc?.elemRes?.get(el.id)?.analog);
  devices.innerHTML=active.length?`<div class="card"><h4>${pick('扫频所用工作点','Operating-point model for sweep')}</h4>`+active.map(el=>
    `<details class="analog-details"${active.length===1?' open':''}><summary>${esc(el.name)}</summary>${analogRows(el,st.dc.elemRes.get(el.id),false)}</details>`
  ).join('')+'</div>':'';
  if (!st.ss) return fail(pick('先在工作点页检查电路并完成求解。','Resolve the circuit on the Operating Point tab first.'));
  if (!CL.spice.validSweep(cfg)) return fail(pick(
    '频率范围为 0.001 Hz 至 1 THz，起点须小于终点。每十倍频程 1–200 点，最多 1,601 点。',
    'Use 0.001 Hz to 1 THz with start below stop. Enter 1–200 points per decade and stay within 1,601 total points.'
  ));
  const {fmin,fmax,points,inNode,outNode}=cfg;
  const saved=st.settings.acSweep||CL.spice.DEFAULT_SWEEP;
  if (saved.fmin!==fmin||saved.fmax!==fmax||saved.points!==points){
    st.settings.acSweep={fmin,fmax,points};
    app.scheduleAutosave();
  }
  const hasAC=st.circuit.elements.some(e=>(CL.util.isVSourceType(e.type)||e.type==='idc')&&e.params.ac>0);
  if (!hasAC) return fail(pick('先给独立电压源或电流源设置非零 AC 幅度。','Set a nonzero AC amplitude on an independent voltage or current source.'));
  if (!inNode) return fail(pick('请选择接地以外的输入节点。','Choose a non-ground input node.'));
  const pts=1+Math.ceil(points*Math.log10(fmax/fmin));
  const res=CL.solver.acSweep(st.ss.nAll,st.ss.ssElems,inNode,outNode,fmin,fmax,pts);
  if (!res.f.length) return fail(pick('扫频无法求解，或输入节点没有交流电压。','The sweep could not solve, or the input node has no AC voltage.'));
  st.acSweep=res;
  exportButton.disabled=false;
  const mark=[];
  const f0=st.settings.f0;
  const reference=f0>=fmin&&f0<=fmax?CL.solver.solveTransfer(st.ss,inNode,outNode,f0):null;
  if (reference) mark.push({x:f0,color:'#ffd166',label:'f₀'});
  let f3;
  const threshold=res.dB[0]-3;
  const crossing=res.dB.findIndex((db,i)=>i>0&&db<=threshold);
  if (crossing>0){
    const lower=crossing-1;
    const fraction=(res.dB[lower]-threshold)/(res.dB[lower]-res.dB[crossing]);
    f3=res.f[lower]*Math.pow(res.f[crossing]/res.f[lower],fraction);
    mark.push({x:f3,color:'#ff9e5e',label:'−3 dB'});
  }
  mC.setData([{x:res.f,y:res.dB,color:'#5ab0ff',width:1.8}],{xLog:true,xLabel:'f (Hz)',yLabel:'|H| (dB)',vlines:mark});
  pC.setData([{x:res.f,y:res.ph,color:'#cf8df0',width:1.8}],{xLog:true,xLabel:'f (Hz)',yLabel:'∠H (°)',vlines:mark.slice(0,reference?1:0)});
  const inName=st.net.nodes.find(n=>n.idx===inNode)?.name||'?',outName=st.net.nodes.find(n=>n.idx===outNode)?.name||'GND';
  info.innerHTML=kvRow('H',`${esc(inName)} → ${esc(outName)}`)
    +(reference?kvRow(`@${fmt(f0,'Hz')}`,`${reference.dB.toFixed(2)} dB · ${reference.ph.toFixed(1)}°`,'gold'):'')
    +(f3?kvRow(pick('相对起点 −3 dB','−3 dB from start'),fmt(f3,'Hz'),'orange'):'')
    +(res.f.length<pts?`<div class="note warn">${pick('部分频点无法求解。','Some frequencies could not be solved.')}</div>`:'');
  return cfg;
}

/* ════════════════ 物理关系页 ════════════════ */
BUILD.rel=(body)=>{
  const st=app.state;
  body.innerHTML=`
    <div class="note" style="margin-bottom:10px">${T('拖动滑块, 观察物理量之间的实时联动。所有曲线基于当前选中二极管 (或电路中第一个二极管) 的模型参数。')}</div>
    <div class="card"><h4>${T('温度 → 热电压 V<sub>T</sub>')}</h4>
      <div class="rrow"><label>${T('温度 T')}</label><input type="range" id="rT" min="250" max="450" value="${st.settings.T}"><span class="rval" id="rTv"></span></div>
      ${chartBox('relVt','',150)}</div>
    <div class="card"><h4>${T('温度 → 二极管电流 (恒定 V<sub>D</sub>)')}</h4>
      <div class="rrow"><label>${T('温度 T')}</label><input type="range" id="rT2" min="250" max="450" value="${st.settings.T}"><span class="rval" id="rT2v"></span></div>
      ${chartBox('relIT','',150)}
      <div class="chart-cap">${T('恒压下 I<sub>D</sub>(T) ∝ I<sub>S</sub>(T)·e<sup>V/nV<sub>T</sub></sup> — 温度升高, I<sub>S</sub> 指数增长占主导 → 电流大幅上升 (这就是二极管负温度系数 ≈ −2mV/°C 的来源)。')}</div></div>
    <div class="card"><h4>${T('DC 电流 → 动态电阻 r<sub>d</sub>')}</h4>
      <div class="rrow"><label>${T('偏置电流 I<sub>DQ</sub>')}</label><input type="range" id="rI" min="-6" max="0" step="0.1" value="-2"><span class="rval" id="rIv"></span></div>
      ${chartBox('relRd','',150)}
      <div class="chart-cap">${T('r<sub>d</sub> = nV<sub>T</sub>/I<sub>DQ</sub> — 双曲反比: 电流每增大 10×, r<sub>d</sub> 缩小 10×。金线 = 当前工作点。')}</div></div>
    <div class="card"><h4>${T('饱和电流 I<sub>S</sub> → I–V 曲线')}</h4>
      <div class="rrow"><label>${T('I<sub>S</sub> 倍率')}</label><input type="range" id="rIs" min="0" max="1" step="0.05" value="0.5"><span class="rval" id="rIsv"></span></div>
      ${chartBox('relIs','',150)}
      <div class="chart-cap">${T('I<sub>S</sub> 增大 (等效于更高温度 / 锗材料 / Schottky) → 同样电压下电流更大, 曲线左移。')}</div></div>
    <div class="card"><h4>${T('频率 → 结电容阻抗')}</h4>
      <div class="rrow"><label>${T('频率 f')}</label><input type="range" id="rF" min="3" max="9" step="0.05" value="3"><span class="rval" id="rFv"></span></div>
      ${chartBox('relCj','',150)}
      <div class="chart-cap">${T('r<sub>d</sub> ∥ C<sub>j</sub> 的阻抗 |Z|(f): 低频呈阻性 (r<sub>d</sub>), 超过拐点 f ≈ 1/(2πr<sub>d</sub>C<sub>j</sub>) 后呈容性下降。金线 = 当前 f₀。需在二极管参数中启用 C<sub>j0</sub>。')}</div></div>
    <div class="card"><h4>${T('反向偏置 → Zener 击穿')}</h4>
      <div class="rrow"><label>${T('击穿电压 BV')}</label><input type="range" id="rBV" min="2" max="30" step="0.1" value="5.1"><span class="rval" id="rBVv"></span></div>
      ${chartBox('relZ','',150)}
      <div class="chart-cap">${T('反向击穿区: v < −BV 后电流按 1/Z<sub>Z</sub> 的斜率急剧上升 — 陡峭的击穿特性是"稳压"的物理本质。')}</div></div>
    <div class="card"><h4>${T('LED 电流 → 相对亮度')}</h4>
      ${chartBox('relLed','',140)}
      <div class="chart-cap">${T('相对亮度 ≈ I<sub>F</sub> (线性近似, 以 20mA 为 100%)。真实器件在大电流下因结温升高出现效率下跌 (efficiency droop) — 此处为教学简化。')}</div></div>`;
  /* 滑块事件 (只重画本卡) */
  const bind=(id, vid, f)=>{
    const s=body.querySelector('#'+id);
    if (!s) return;
    const upd=()=>{ f(+s.value); };
    s.addEventListener('input', ()=>{ upd(); });
    upd();
  };
  bind('rT','rTv', v=>{ body.querySelector('#rTv').textContent=`${v} K (${(v-273.15).toFixed(0)}°C)`; drawRelVt(body,v); });
  bind('rT2','rT2v', v=>{ body.querySelector('#rT2v').textContent=`${v} K`; drawRelIT(body,v); });
  bind('rI','rIv', v=>{ body.querySelector('#rIv').textContent=fmt(Math.pow(10,v),'A'); drawRelRd(body,Math.pow(10,v)); });
  bind('rIs','rIsv', v=>{ const m=Math.pow(10,(v-0.5)*4); body.querySelector('#rIsv').textContent='×'+m.toFixed(2); drawRelIs(body,m); });
  bind('rF','rFv', v=>{ const f=Math.pow(10,v); body.querySelector('#rFv').textContent=fmt(f,'Hz',2); drawRelCj(body,f); });
  bind('rBV','rBVv', v=>{ body.querySelector('#rBVv').textContent=v.toFixed(1)+' V'; drawRelZ(body,v); });
  drawRelLed(body);
};
REFRESH.rel=(body)=>{
  /* 参数变化后重画全部 (保留滑块位置) */
  const q=id=>body.querySelector('#'+id);
  if (!q('relVt')) return;
  const st=app.state;
  q('rT').value=st.settings.T; q('rTv').textContent=`${st.settings.T} K`;
  drawRelVt(body, st.settings.T);
  drawRelIT(body, +q('rT2').value);
  drawRelRd(body, Math.pow(10,+q('rI').value));
  drawRelIs(body, Math.pow(10,(+q('rIs').value-0.5)*4));
  drawRelCj(body, Math.pow(10,+q('rF').value));
  drawRelZ(body, +q('rBV').value);
  drawRelLed(body);
};
function currentDiode(){
  const st=app.state;
  return app.getSelectedElements().find(e=>CL.util.isDiodeType(e.type)) ||
    st.circuit.elements.find(e=>CL.util.isDiodeType(e.type)) || null;
}
function drawRelVt(body, T){
  const st=app.state;
  const xs=[],ys=[];
  for (let t=200;t<=500;t+=5){ xs.push(t); ys.push(vt(t)); }
  const c=charts.relVt&&charts.relVt.cv.isConnected? charts.relVt : (charts.relVt=mkChart('relVt',{}));
  if (c) c.setData([{x:xs,y:ys,color:'#5ab0ff',width:1.8}],
    {xLabel:'T (K)', yLabel:'V_T (V)', markers:[{x:T,y:vt(T),color:'#ffd166',label:fmt(vt(T),'V',3)}]});
}
function drawRelIT(body, T){
  const D=currentDiode();
  const st=app.state;
  const p=D? D.params : CL.util.defaultParams('diode');
  const type=D? D.type:'diode';
  const vD=(st.dc&&st.dc.ok&&D)? (st.dc.elemRes.get(D.id)?.v ?? 0.65) : 0.65;
  const xs=[],ys=[];
  for (let t=220;t<=480;t+=4){
    const m=CL.util.diodeJunction(type,{...p},t);
    xs.push(t); ys.push(Math.max(1e-18, m.iv(vD)));
  }
  const c=charts.relIT&&charts.relIT.cv.isConnected? charts.relIT : (charts.relIT=mkChart('relIT',{}));
  if (c) c.setData([{x:xs,y:ys,color:'#ff9e5e',width:1.8}],
    {xLabel:'T (K)', yLabel:'I_D (A) [log]', yLog:true, markers:[{x:st.settings.T, y:Math.max(1e-18, CL.util.diodeJunction(type,{...p},st.settings.T).iv(vD)), color:'#ffd166', label:T('当前 T')}]});
}
function drawRelRd(body, IQ){
  const D=currentDiode();
  const st=app.state;
  const p=D? D.params : CL.util.defaultParams('diode');
  const T=st.settings.T, n=p.n||1;
  const Is=(st.dc&&st.dc.ok&&D&&st.dc.elemRes.get(D.id)?.model)? st.dc.elemRes.get(D.id).model.Is : p.Is;
  const xs=[],ys=[];
  for (let e=-6;e<=0.1;e+=0.05){
    const i=Math.pow(10,e);
    xs.push(i); ys.push(n*vt(T)/(i+Is));
  }
  const c=charts.relRd&&charts.relRd.cv.isConnected? charts.relRd : (charts.relRd=mkChart('relRd',{}));
  if (c) c.setData([{x:xs,y:ys,color:'#3ddba6',width:1.8}],
    {xLog:true,xLabel:'I_DQ (A) [log]', yLabel:'r_d (Ω)',
     markers:[{x:IQ, y:n*vt(T)/(IQ+Is), color:'#ffd166', label:fmt(n*vt(T)/(IQ+Is),'Ω')}]});
}
function drawRelIs(body, mult){
  const D=currentDiode();
  const st=app.state;
  const p=D? {...D.params} : CL.util.defaultParams('diode');
  const type=D? D.type:'diode';
  const T=st.settings.T;
  const series=[];
  for (const m of [mult/10, mult, mult*10]){
    const xs=[],ys=[];
    const mm=CL.util.diodeJunction(type,{...p, Is:p.Is*m}, T);
    for (let v=0;v<=1.0;v+=0.01){
      const i=mm.iv(v);
      if (i<3e-3&&v<1){ xs.push(v); ys.push(Math.max(i,1e-14)); }
    }
    series.push({x:xs,y:ys,color:m===mult?'#3ddba6':'#1f5a45',width:m===mult?2:1.3,label:'×'+m.toFixed(2)});
  }
  const c=charts.relIs&&charts.relIs.cv.isConnected? charts.relIs : (charts.relIs=mkChart('relIs',{}));
  if (c) c.setData(series,{xLabel:'v_D (V)',yLabel:'i_D (A) [log]', yLog:true, xRange:[0,1]});
}
function drawRelCj(body, f){
  const D=currentDiode();
  const st=app.state;
  const dc=st.dc;
  let cj=10e-12, rd=26, enabled=false;
  if (D){
    const p=D.params;
    if (p.cj0>0){
      enabled=true;
      const r=dc&&dc.ok? dc.elemRes.get(D.id):null;
      cj=r&&r.cj>0? r.cj : p.cj0;
      rd=r&&r.gd>0? 1/r.gd : 1e9;
    }
  }
  const xs=[],ys=[];
  for (let e=3;e<=9;e+=0.05){
    const fr=Math.pow(10,e);
    const w=2*Math.PI*fr;
    const y=1/Math.hypot(1/rd, w*cj);   // |rd ∥ Cj|
    xs.push(fr); ys.push(y);
  }
  const c=charts.relCj&&charts.relCj.cv.isConnected? charts.relCj : (charts.relCj=mkChart('relCj',{}));
  if (c) c.setData([{x:xs,y:ys,color:'#4dd0e1',width:1.8}],
    {xLog:true,xLabel:'f (Hz) [log]',yLabel:'|Z| (Ω)',
     markers:[{x:f, y:1/Math.hypot(1/rd, 2*Math.PI*f*cj), color:'#ffd166', label:fmt(1/Math.hypot(1/rd,2*Math.PI*f*cj),'Ω')}]});
}
function drawRelZ(body, BV){
  const st=app.state;
  const p={Is:1e-14,n:1,BV,Zz:10};
  const m=CL.util.diodeJunction('zener',p,st.settings.T);
  const xs=[],ys=[];
  for (let v=1.2;v>=-(BV+3);v-=0.01){
    xs.push(v); ys.push(m.iv(v));
  }
  const c=charts.relZ&&charts.relZ.cv.isConnected? charts.relZ : (charts.relZ=mkChart('relZ',{}));
  if (c) c.setData([{x:xs,y:ys,color:'#ff7066',width:1.8}],
    {xLabel:'v_D (V)', yLabel:'i_D (A)',
     vlines:[{x:-BV,color:'#ff9e5e',label:'−BV'}],
     yRange:[-0.05,0.02]});
}
function drawRelLed(body){
  const xs=[],ys=[];
  for (let i=0;i<=40;i+=0.5){ xs.push(i/1000); ys.push(clampPct(i/20)*100); }
  const st=app.state;
  const led=st.circuit.elements.find(e=>e.type==='led');
  let marker=[];
  if (led&&st.dc&&st.dc.ok){
    const r=st.dc.elemRes.get(led.id);
    if (r) marker=[{x:Math.abs(r.i),y:clampPct(Math.abs(r.i)/0.02)*100,color:'#3ddba6',label:esc(led.name)}];
  }
  const c=charts.relLed&&charts.relLed.cv.isConnected? charts.relLed : (charts.relLed=mkChart('relLed',{}));
  if (c) c.setData([{x:xs,y:ys,color:'#3ddba6',width:1.8}],{xLabel:'I_F (A)',yLabel:T('亮度 (%)'),markers:marker,xRange:[0,0.04]});
}

/* ════════════════ 任务页签 ════════════════ */
BUILD.task=(body)=>{ REFRESH.task(body); };
REFRESH.task=(body)=>{
  const st=app.state;
  const ex=CL.examples.list.find(e=>e.id===st.exampleId);
  if (!ex){
    body.innerHTML=`<div class="card"><h4>${T('Challenges <span class="h-en">实验任务</span>')}</h4>
      <p>${T('从顶栏「示例实验」加载一个实验, 这里会出现该实验的挑战任务, 并随你的电路实时判定完成状态。')}</p></div>`;
    return;
  }
  const done=app.taskDone[ex.id]||[];
  const items=(ex.tasks||[]).map(t=>{
    const ok=done.includes(t.id);
    return `<div class="task-item ${ok?'done':''}">
      <span class="task-dot"></span>
      <div class="task-tx"><div class="task-text">${pick(t.text, t.textEn)}</div>
      ${t.hint?`<div class="task-hint">${pick(t.hint, t.hintEn)}</div>`:''}</div>
      ${ok?`<span class="task-ok">${T('达成')}</span>`:''}
    </div>`;
  }).join('');
  const all=(ex.tasks||[]).length>0 && (ex.tasks||[]).every(t=>done.includes(t.id));
  body.innerHTML=`<div class="card"><h4>${T('Challenges <span class="h-en">实验任务</span>')} <span class="h-en">${done.length}/${(ex.tasks||[]).length}</span></h4>
    ${items||`<p>${T('该实验暂无任务。')}</p>`}
    <div class="note">${T('判定实时进行; 标注「需瞬态」的任务请先在「瞬态」页运行一次分析 (每次改电路后需重跑)。')}</div></div>`;
};

/* ════════════════ 说明页 ════════════════ */
BUILD.exp=(body)=>{
  REFRESH.exp(body);
};
REFRESH.exp=(body)=>{
  const st=app.state;
  const sel=app.getSelectedElements();
  let html='';
  if (st.exampleDesc){
    html+=`<div class="card"><h4>${T('当前实验 <span class="h-en">Experiment</span>')}</h4><p>${st.exampleDesc}</p></div>`;
  }
  if (sel.length===1){
    const ctx={ vt:vt(st.settings.T), T:st.settings.T,
      isT: isTemp(sel[0].params.Is||1e-12, st.settings.T, 1.11, 3),
      dc: st.dc&&st.dc.ok? st.dc.elemRes.get(sel[0].id):null,
      loadR: (()=>{const rs=st.circuit.elements.filter(e=>e.type==='res'); return rs.length?rs[0].params.R:1e5;})() };
    html+=`<div class="card"><h4>${LN()==='zh'? TYPES[sel[0].type].zh+' <span class="h-en">'+TYPES[sel[0].type].name+'</span>' : TYPES[sel[0].type].name}</h4>${CL.explain.forElement(sel[0], ctx)}</div>`;
  } else if (sel.length>1){
    html+=`<div class="card"><p>${T('已选中 {n} 个对象 — 选中单个元件查看其物理说明。', {n:sel.length})}</p></div>`;
  }
  html+=`<div class="card">${CL.explain.forCircuit()}</div>`;
  /* 当前分析概览 */
  if (st.dc&&st.dc.ok){
    const diodes=st.circuit.elements.filter(e=>CL.util.isDiodeType(e.type));
    if (diodes.length){
      html+=`<div class="card"><h4>${T('当前电路的小信号概览')}</h4>`;
      for (const d of diodes){
        const r=st.dc.elemRes.get(d.id);
        if (r) html+=kvRow(`${esc(d.name)}: r<sub>d</sub>`, fmt(r.gd>0?1/r.gd:Infinity,'Ω'),'gold');
      }
      html+='</div>';
    }
  }
  body.innerHTML=html;
};

CL.panels = { init, refresh, setTab, traceOptions: ()=>availTraces(app.state) };
})();
