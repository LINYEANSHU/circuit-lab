/* ═════════ smallsig.js — 工作点处线性化, 生成小信号等效电路 (保拓扑) ═════════
   转换规则:
     电阻            → 保留
     电容 / 电感      → 保留 (频域阻抗 jωC, 1/jωL)
     DC 电压源(无AC) → 短路        DC 电流源(无AC) → 开路
     带 AC 分量的源   → 仅保留交流激励 (相量)
     二极管          → 动态电阻 r_d = 1/g_d (+ 结电容 Cj(V_Q) 并联)
     光电流 Iph(恒定) → 开路 (不随信号变化)
   mapping 条目带稳定 ruleKey (app.js 的显示形态判定依赖它),
   rule 为已翻译的显示文本。 */
(function(){
'use strict';
const CL = window.CL;
const T = CL.I18N.t;
const { fmt, isDiodeType } = CL.util;

function linearize(circuit, net, dc, freq){
  const f0 = freq||1000;
  const ssElems = [];
  const mapping = [];      // {elId, name, ruleKey, rule, val}
  const diodeInfo = new Map();

  const phasor = (mag, phDeg) => ({re: mag*Math.cos(phDeg*Math.PI/180), im: mag*Math.sin(phDeg*Math.PI/180)});

  for (const el of circuit.elements){
    const a = net.pn(el,0), b = net.pn(el,1);
    switch(el.type){
      case 'res': {
        ssElems.push({kind:'R', a, b, g:1/Math.max(el.params.R,1e-12), origId:el.id});
        mapping.push({elId:el.id, name:el.name, ruleKey:'res.keep', rule:T('电阻保留'), val:fmt(el.params.R,'Ω')});
        break;
      }
      case 'cap': {
        ssElems.push({kind:'C', a, b, c:el.params.C, origId:el.id});
        const z = el.params.C>0 ? 1/(2*Math.PI*f0*el.params.C) : Infinity;
        mapping.push({elId:el.id, name:el.name, ruleKey:'cap.keep', rule:T('电容保留 (小信号下不可视为开路)'), val:`Z=${fmt(z,'Ω',2)}∠−90°`});
        break;
      }
      case 'ind': {
        ssElems.push({kind:'L', a, b, l:el.params.L, origId:el.id});
        const z = el.params.L>0 ? 2*Math.PI*f0*el.params.L : 0;
        mapping.push({elId:el.id, name:el.name, ruleKey:'ind.keep', rule:T('电感保留'), val:`Z=${fmt(z,'Ω',2)}∠+90°`});
        break;
      }
      case 'vdc': case 'vac': {
        if (el.params.ac > 0){
          const ph = phasor(el.params.ac, el.params.phase||0);
          ssElems.push({kind:'V', a, b, vRe:ph.re, vIm:ph.im, origId:el.id});
          mapping.push({elId:el.id, name:el.name, ruleKey:'vsrc.ac', rule:T('保留 AC 激励 (DC 偏置置零)'),
            val:`${fmt(el.params.ac,'V')}∠${el.params.phase||0}° @${fmt(f0,'Hz',2)}`});
        } else {
          ssElems.push({kind:'V', a, b, vRe:0, vIm:0, origId:el.id});
          mapping.push({elId:el.id, name:el.name, ruleKey:'vsrc.short', rule:T('DC 电压源 → 短路 (无 AC 分量)'), val:'0 Ω'});
        }
        break;
      }
      case 'idc': {
        if (el.params.ac > 0){
          const ph = phasor(el.params.ac, el.params.phase||0);
          ssElems.push({kind:'I', a, b, iRe:ph.re, iIm:ph.im, origId:el.id});
          mapping.push({elId:el.id, name:el.name, ruleKey:'isrc.ac', rule:T('保留 AC 激励'), val:`${fmt(el.params.ac,'A')}∠${el.params.phase||0}°`});
        } else {
          mapping.push({elId:el.id, name:el.name, ruleKey:'isrc.open', rule:T('DC 电流源 → 开路 (无 AC 分量)'), val:'∞'});
        }
        break;
      }
      case 'sw': {
        if (el.params.closed){
          ssElems.push({kind:'V', a, b, vRe:0, vIm:0, origId:el.id});
          mapping.push({elId:el.id, name:el.name, ruleKey:'sw.closed', rule:T('闭合开关 → 短路'), val:'0 Ω'});
        } else {
          mapping.push({elId:el.id, name:el.name, ruleKey:'sw.open', rule:T('断开开关 → 开路'), val:'∞'});
        }
        break;
      }
      case 'ammeter': {
        ssElems.push({kind:'V', a, b, vRe:0, vIm:0, origId:el.id});
        mapping.push({elId:el.id, name:el.name, ruleKey:'ammeter.short', rule:T('电流表 → 短接 (内阻≈0)'), val:'0 Ω'});
        break;
      }
      case 'voltmeter': {
        ssElems.push({kind:'R', a, b, g:1/Math.max(el.params.R,1), origId:el.id});
        mapping.push({elId:el.id, name:el.name, ruleKey:'voltmeter.open', rule:T('电压表 → 开路 (内阻 1GΩ)'), val:fmt(el.params.R,'Ω')});
        break;
      }
      case 'gnd': break;
      case 'opamp': {
        ssElems.push({kind:'OPA', a, b, c:net.pn(el,2), origId:el.id});
        mapping.push({elId:el.id, name:el.name, ruleKey:'opamp.keep', rule:T('运放保留 (理想线性器件)'), val:T('虚短虚断')});
        break;
      }
      case 'vccs': {
        ssElems.push({kind:'G', a, b, c:net.pn(el,2), d:net.pn(el,3), gm:el.params.g||0, origId:el.id});
        mapping.push({elId:el.id, name:el.name, ruleKey:'vccs.keep', rule:T('受控源保留 (线性器件)'), val:fmt(el.params.g,'S')});
        break;
      }
      default: {
        const analog=dc.elemRes.get(el.id)?.analog;
        if (analog){
          const pin=i=>analog.nodes[i]||0;
          for (const branch of analog.dc){
            for (const [c,d,gm] of branch.slopes){
              if (gm===0) continue;
              const a=pin(branch.a),b=pin(branch.b);
              ssElems.push(c===branch.a&&d===branch.b
                ?{kind:'R',a,b,g:gm,origId:el.id}
                :{kind:'N',a,b,c:pin(c),d:pin(d),gm,origId:el.id});
            }
          }
          for (const c of analog.caps) ssElems.push({
            kind:'C',a:pin(c.a),b:pin(c.b),c:c.c,origId:el.id,
          });
          const opamp=el.type==='opampFinite';
          mapping.push({elId:el.id,name:el.name,ruleKey:'analog.model',analog,
            rule:opamp?CL.I18N.pick('单极点与输出电阻','Dominant pole and output resistance')
              :CL.I18N.pick('偏置点受控源与寄生支路','Controlled source and parasitics at bias'),
            val:opamp?`A₀,Q=${fmt(analog.gain)} · Rₒ=${fmt(analog.ro,'Ω')}`
              :`gₘ=${fmt(analog.gm,'S')} · rₒ=${isFinite(analog.ro)?fmt(analog.ro,'Ω'):'∞'}`});
          break;
        }
        if (!isDiodeType(el.type)) break;
        const jr = dc.ok ? dc.junc.find(j=>j.elId===el.id) : null;
        const Rs = el.params.Rs||0;
        const aJ = Rs>0 ? (dc.nNode + (dc.intOf.get(el.id)||0)) : a;   // 内部结点编号与 DC 一致
        const kJ = b;
        if (el.type==='varactor'){
          const cj = jr? jr.cj : (el.params.cj0||0);
          if (cj>0) ssElems.push({kind:'C', a:aJ, b:kJ, c:cj, origId:el.id});
          if (Rs>0) ssElems.push({kind:'R', a, b:aJ, g:1/Rs, origId:el.id});
          diodeInfo.set(el.id,{vj: jr?jr.vj:(dc.elemRes.get(el.id)?.v||0), id:0, gd:0, rd:Infinity, cj,
            note: T('变容二极管: DC 开路, 小信号仅剩结电容 Cj(V_Q) = Cj0/(1−V_Q/φ0)^m')});
          mapping.push({elId:el.id, name:el.name, ruleKey:'varactor.cj', rule:T('变容二极管 → 结电容 Cj(V_Q)'), val:fmt(cj,'F')});
          break;
        }
        const gd = jr? jr.gd : 0, vj = jr? jr.vj : 0, iq = jr? jr.i : 0;
        const cj = (jr && el.params.cj0>0) ? jr.cj : 0;
        const rd = gd>0 ? 1/gd : Infinity;
        /* 结动态电阻 */
        if (gd>0) ssElems.push({kind:'R', a:aJ, b:kJ, g:gd, origId:el.id});
        if (cj>0) ssElems.push({kind:'C', a:aJ, b:kJ, c:cj, origId:el.id});
        if (Rs>0) ssElems.push({kind:'R', a, b:aJ, g:1/Rs, origId:el.id});
        diodeInfo.set(el.id,{vj, id:iq, gd, rd, cj,
          note: el.type==='photo'
            ? T('光电二极管: 恒定光电流 Iph 在小信号中为开路 (不随交流变化), 仅保留 r_d')
            : null});
        const valTxt = cj>0 ? `r_d=${fmt(rd,'Ω')} ∥ Cj=${fmt(cj,'F')}` : (isFinite(rd)? `r_d=${fmt(rd,'Ω')}` : T('r_d≈∞ (近似开路)'));
        mapping.push({elId:el.id, name:el.name, ruleKey: Rs>0? 'diode.rs':'diode.rd',
          rule: Rs>0? T('二极管 → Rs + (r_d∥Cj)'): T('二极管 → 动态电阻 r_d'), val:valTxt});
        break;
      }
    }
  }
  const nAll = dc.ok ? dc.nNode + dc.nInt : net.nodeCount-1;
  return { ssElems, mapping, diodeInfo, nAll, f0 };
}

/* 小信号节点电压解 (单频率) → Map netNodeId → {re,im} */
function nodeVoltages(nAll, ssElems, freq, net){
  const x = CL.solver.solveAC(nAll, ssElems, freq);
  if (!x) return null;
  const m = new Map();
  for (let i=0;i<net.nodeCount;i++) m.set(i, {re: i===0?0:x.xr[i-1], im: i===0?0:x.xi[i-1]});
  return m;
}

CL.smallsig = { linearize, nodeVoltages };
})();
