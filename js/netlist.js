/* ═════════ netlist.js — 从原理图 (元件+导线几何) 建立电气节点拓扑 ═════════ */
(function(){
'use strict';
const CL = window.CL;
const T = CL.I18N.t;
const { TYPES, pinPos, distToSeg, EPS_G, isVSourceType } = CL.util;

/* 并查集 */
function makeUF(keys){
  const idx = new Map(); keys.forEach((k,i)=>idx.set(k,i));
  const parent = new Int32Array(keys.length);
  for (let i=0;i<parent.length;i++) parent[i]=i;
  const ifind = i => { while(parent[i]!==i){ parent[i]=parent[parent[i]]; i=parent[i]; } return i; };
  const iuni = (a,b) => { a=ifind(a); b=ifind(b); if(a!==b) parent[b]=a; };
  return {
    idx,
    find: key => { const i=idx.get(key); return i===undefined? null : ifind(i); },
    uni: (ka,kb)=>{ const ia=idx.get(ka), ib=idx.get(kb); if(ia!=null&&ib!=null) iuni(ia,ib); },
  };
}

/*
  电气连接规则:
   1. 元件引脚 与 导线顶点 重合 → 连通
   2. 引脚落在导线段内部 (T 接) → 连通
   3. 两个引脚直接重合 → 连通
   4. 导线端点落在另一导线段内部 → 连通
   5. 所有 GND 引脚强制连通为参考地
*/
function build(circuit){
  const { elements, wires } = circuit;
  const errors = [], warnings = [];

  /* 收集端子: 元件引脚 + 导线顶点 */
  const terms = [];             // {key, x, y, kind, el, pin}
  const segs  = [];             // {x1,y1,x2,y2, wireKey, i}
  for (const el of elements){
    const d = TYPES[el.type];
    for (let i=0;i<d.pins.length;i++){
      const p = pinPos(el,i);
      terms.push({key:`p:${el.id}:${i}`, x:p.x, y:p.y, kind:'pin', el, pin:i});
    }
  }
  for (const w of wires){
    for (let i=0;i<w.pts.length;i++){
      terms.push({key:`w:${w.id}:${i}`, x:w.pts[i].x, y:w.pts[i].y, kind:'wv', wire:w, vi:i});
      if (i>0) segs.push({x1:w.pts[i-1].x, y1:w.pts[i-1].y, x2:w.pts[i].x, y2:w.pts[i].y});
    }
  }
  const uf = makeUF(terms.map(t=>t.key));

  /* 0: 同一导线的相邻顶点必然连通 */
  for (const w of wires){
    for (let i=1;i<w.pts.length;i++) uf.uni(`w:${w.id}:${i-1}`, `w:${w.id}:${i}`);
  }

  /* 1&3: 端子位置重合 (端点-端点, 引脚-引脚, 引脚-端点) */
  const ptIndex = new Map();
  for (const t of terms){
    const k = `${Math.round(t.x*2)}:${Math.round(t.y*2)}`;
    if (ptIndex.has(k)) uf.uni(ptIndex.get(k).key, t.key);
    else ptIndex.set(k, t);
  }
  /* 2&4: 端子位于线段上 */
  for (const s of segs){
    for (const t of terms){
      if (Math.abs(t.x-s.x1)<EPS_G && Math.abs(t.y-s.y1)<EPS_G) continue;
      if (Math.abs(t.x-s.x2)<EPS_G && Math.abs(t.y-s.y2)<EPS_G) continue;
      const r = distToSeg(t.x,t.y, s.x1,s.y1, s.x2,s.y2);
      if (r.d < EPS_G){
        /* 找到该段的导线顶点 key: 通过位置匹配段起点 */
        for (const t2 of terms){
          if (t2.kind==='wv' && Math.abs(t2.x-s.x1)<EPS_G && Math.abs(t2.y-s.y1)<EPS_G){ uf.uni(t.key, t2.key); break; }
        }
      }
    }
  }
  /* 5: GND 强制共地 */
  const gndTerms = terms.filter(t => t.kind==='pin' && t.el.type==='gnd');
  for (let i=1;i<gndTerms.length;i++) uf.uni(gndTerms[0].key, gndTerms[i].key);

  /* 分组 */
  const groups = new Map();
  for (const t of terms){
    const root = uf.find(t.key);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(t);
  }
  /* 节点 = 含元件引脚的组 */
  let nodeGroups = [...groups.values()].filter(g => g.some(t=>t.kind==='pin'));
  /* 参考节点选择 */
  let refGroup = nodeGroups.find(g => g.some(t=>t.kind==='pin' && t.el.type==='gnd'));
  let autoGround = false;
  if (!refGroup){
    if (nodeGroups.length){
      nodeGroups.sort((a,b)=>b.length-a.length);
      refGroup = nodeGroups[0];
      autoGround = true;
      warnings.push(T('电路中没有 Ground 元件，已自动选择节点 “{node}” 作为参考节点 (0 V)。绝对电位以它为基准。', {node:nodeName(nodeGroups[0])}));
    } else { refGroup=[]; }
  }
  const refRoot = refGroup.length ? uf.find(refGroup[0].key) : null;

  /* 分配节点编号 */
  const nodeOfTerm = new Map();   // termKey → nodeIdx (ref=0)
  const nodes = [];               // {idx, terms, name, pins}
  let counter = 1;
  for (const g of groups.values()){
    if (!g.some(t=>t.kind==='pin')) continue;      // 悬空导线组不是节点
    const root = uf.find(g[0].key);
    if (root === refRoot){ g.forEach(t=>nodeOfTerm.set(t.key, 0)); continue; }
    nodes.push({idx:counter, terms:g});
    g.forEach(t=>nodeOfTerm.set(t.key, counter));
    counter++;
  }
  if (refGroup.length) { /* ref node idx 0 */ }

  /* 元件引脚 → 节点 */
  const pinNode = new Map();      // `${elemId}:${pin}` → idx
  for (const [k,v] of nodeOfTerm){
    if (k.startsWith('p:')){
      const [,id,pi] = k.split(':');
      pinNode.set(`${id}:${pi}`, v);
    }
  }
  function pn(el, i){
    const v = pinNode.get(`${el.id}:${i}`);
    return v===undefined ? null : v;
  }

  /* 悬空引脚检测 */
  for (const el of elements){
    const d = TYPES[el.type];
    for (let i=0;i<d.pins.length;i++){
      const key = `${el.id}:${i}`;
      if (!pinNode.has(key)){
        /* 引脚没有任何电气连接 */
        pinNode.set(key, null);
      }
    }
  }

  /* 元件级连接错误 */
  for (const el of elements){
    if (isVSourceType(el.type) && pn(el,0)!=null && pn(el,0)===pn(el,1))
      errors.push({elId:el.id, msg:T('{name} 两端接在同一节点上 — 电压源短路', {name:el.name})});
    if (el.type==='opamp' && pn(el,0)!=null && pn(el,0)===pn(el,1))
      errors.push({elId:el.id, msg:T('{name} 两个输入端接在同一节点上 — 运放虚短约束退化 (矩阵奇异)', {name:el.name})});
    if (el.type==='gnd' && pn(el,0)==null)
      warnings.push(T('{name} 未连接任何导线或引脚', {name:el.name}));
  }

  /* 节点命名: 取成员引脚描述 */
  for (const n of nodes) n.name = nodeName(n.terms);

  /* DC 导通路径检查 (悬空节点提示): 仅连接电容/开路元件的节点 */
  const condTypes = new Set(['res','ind','vdc','vac','idc','gnd']);
  const semiTypes = ['diode','ideal','zener','schottky','led','photo','varactor'];
  for (const n of nodes){
    if (n.idx===0) continue;
    const kinds = new Set(n.terms.filter(t=>t.kind==='pin').map(t=>t.el.type));
    const hasCond = [...kinds].some(t=>condTypes.has(t));
    const hasSemi = n.terms.some(t=>t.kind==='pin'&&(semiTypes.includes(t.el.type)
      ||(CL.analog.isType(t.el.type)&&!(t.el.type==='mosfet'&&t.pin===0))));
    if (!hasCond && !hasSemi) warnings.push(T('节点 {name} 只连接了电容/开路元件 — DC 下为悬空节点，电位不定', {name:n.name}));
  }

  return {
    nodes, nodeOfTerm, pinNode, pn,
    refIdx:0, autoGround, errors, warnings,
    terms, groups, nodeCount: nodes.length+1,
  };
}

function nodeName(g){
  const pins = g.filter(t=>t.kind==='pin');
  if (!pins.length){
    const w = g.find(t=>t.kind==='wv');
    return w ? T('悬空线') : '?';
  }
  const names = pins.slice(0,2).map(t=>{
    const d = TYPES[t.el.type];
    return `${t.el.name}·${d.pins[t.pin].n}`;
  });
  let s = names.join(' / ');
  if (pins.length>2) s += ' ' + T('等{n}个连接', {n:pins.length});
  return s;
}

CL.netlist = { build, nodeName };
})();
