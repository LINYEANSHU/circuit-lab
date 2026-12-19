/* ═════════ app.js — 应用状态 / 工具栏 / 元件库 / 撤销重做 / 存取 / 启动 ═════════ */
(function(){
'use strict';
const CL = window.CL;
const { TYPES, fmt, esc, clone, uid, isDiodeType, isVSourceType } = CL.util;
const T = CL.I18N.t, TN = CL.I18N.typeName, pick = CL.I18N.pick;
const taskText = tk => pick(tk.text, tk.textEn);
const exName = ex => pick(ex.name, ex.en?.name||ex.nameEn||ex.name);

// Direct experiment links have their own workspaces. Opening one must not
// overwrite the circuit last edited at the default address.
const labId=new URLSearchParams(window.location.search).get('lab');
const labIndex=CL.examples.list.findIndex(ex=>ex.id===labId);
const LS_KEY='circuitLab.autosave.v1'+(labIndex<0?'':'.'+labId);
const LS_SAVES='circuitLab.saves.v1';
const LS_TASKS='circuitLab.tasks.v1';
const DISPLAY_SETTINGS={tglGrid:'showGrid',tglNodeV:'showNodeV',tglCurAnim:'animCurrent'};

function readTasks(){
  try{
    const stored=JSON.parse(localStorage.getItem(LS_TASKS)||'{}');
    const entries=CL.examples.list.map(ex=>{
      const values=stored?.[ex.id];
      return [ex.id, Array.isArray(values)? (ex.tasks||[]).filter(t=>values.includes(t.id)).map(t=>t.id) : []];
    });
    return Object.fromEntries(entries);
  }catch(e){ return {}; }
}

const app = {
  state:{
    circuit:{elements:[], wires:[], probes:[], ins:[], outs:[], rev:0},
    mode:'circuit',
    settings:{T:300.15, f0:1000, showGrid:true, showNodeV:true, animCurrent:true},
    net:null, dc:null, ss:null, ssDisplay:new Map(), acH:null, acSweep:null,
    linSource:null, inNode:null, outNode:null,
    activeTab:'props', cursor:null, exampleDesc:null,
  },
  wb:null, undoStack:[], redoStack:[], libArmed:null,
  taskDone:readTasks(),
};

/* ── 命名 ── */
app.autoName=function(type){
  const p=TYPES[type].prefix;
  const names=new Set(app.state.circuit.elements.map(e=>e.name));
  let i=1; while(names.has(p+i)) i++;
  return p+i;
};
app.touchCircuit=function(){ app.state.circuit.rev++; app.scheduleAutosave(); };

/* ── 撤销 / 重做 ── */
app.pushUndo=function(){
  app.undoStack.push(JSON.stringify(app.state.circuit));
  if (app.undoStack.length>100) app.undoStack.shift();
  app.redoStack.length=0;
};
function restoreSnapshot(json){
  const rev=app.state.circuit.rev+1;
  app.state.circuit=JSON.parse(json);
  app.state.circuit.rev=rev;
  app.setSelection([]);
  app.recompute(true);
  app.scheduleAutosave();
}
app.undo=function(){
  if (!app.undoStack.length) return;
  app.redoStack.push(JSON.stringify(app.state.circuit));
  restoreSnapshot(app.undoStack.pop());
  app.toast(T('已撤销'),'ok');
};
app.redo=function(){
  if (!app.redoStack.length) return;
  app.undoStack.push(JSON.stringify(app.state.circuit));
  restoreSnapshot(app.redoStack.pop());
  app.toast(T('已重做'),'ok');
};

/* ── 选择 ── */
app.setSelection=function(sel){
  if (app.wb) app.wb.selection=sel||[];
  CL.panels.refresh(true);
};
app.addSelection=function(sel){
  const cur=[...app.wb.selection];
  for (const s of sel) if (!cur.some(x=>x.kind===s.kind&&x.id===s.id)) cur.push(s);
  app.wb.selection=cur;
  CL.panels.refresh(true);
};
app.removeSelection=function(id){
  app.wb.selection=app.wb.selection.filter(s=>s.id!==id);
  CL.panels.refresh(true);
};
app.getSelectedElements=function(){
  if (!app.wb) return [];
  return app.wb.selection.filter(s=>s.kind==='elem')
    .map(s=>app.state.circuit.elements.find(e=>e.id===s.id)).filter(Boolean);
};

/* ── 端子/节点工具 ── */
app.resolveTerm=function(ref){
  if (!ref) return null;
  if (ref.kind==='pin'){
    const el=app.state.circuit.elements.find(e=>e.id===ref.elemId);
    if (!el) return null;
    return {kind:'pin', el, pin:ref.pinIdx};
  }
  const w=app.state.circuit.wires.find(x=>x.id===ref.wireId);
  if (!w||!w.pts[ref.vi]) return null;
  return {kind:'wv', wire:w, vi:ref.vi};
};
app.nodeOfTerm=function(ref){
  if (!app.state.net) return null;
  const key=ref.kind==='pin'? `p:${ref.elemId}:${ref.pinIdx}` : `w:${ref.wireId}:${ref.vi}`;
  const v=app.state.net.nodeOfTerm.get(key);
  return v===undefined? null : v;
};

/* ══════════ 重新计算流水线 ══════════ */
app.recompute=function(structural){
  const st=app.state;
  st.net=CL.netlist.build(st.circuit);
  st.dc=CL.solver.solveDC(st.circuit, st.net, st.settings.T);
  st.ss=null; st.ssDisplay=new Map(); st.acH=null; st.linSource=null;
  st.inNode=null; st.outNode=null;
  if (st.dc.ok){
    st.ss=CL.smallsig.linearize(st.circuit, st.net, st.dc, st.settings.f0);
    buildSSDisplay();
    /* 输入输出节点 */
    st.inNode=st.circuit.ins.length? app.nodeOfTerm(st.circuit.ins[0]) : null;
    st.outNode=st.circuit.outs.length? app.nodeOfTerm(st.circuit.outs[0]) : null;
    /* H(f0) */
    st.acH=CL.solver.solveTransfer(st.ss,st.inNode,st.outNode,st.settings.f0);
  }
  /* 线性化演示用: 第一个带 AC 分量的电压源 */
  st.linSource = st.circuit.elements.find(e=>isVSourceType(e.type) && (e.params.ac||0)>0) || null;
  app.checkTasks();
  CL.panels.refresh(!!structural);
  updateSolveStatus();
  updateLegend();
  if (app.wb) app.wb.invalidate();
  if (CL.scope && CL.scope.isOpen()) CL.scope.scheduleRefresh();
};

/* ── 任务挑战: 实时判定 ── */
app.checkTasks=function(){
  const st=app.state;
  if (!st.exampleId || !st.dc || !st.dc.ok) return;
  const ex=CL.examples.list.find(e=>e.id===st.exampleId);
  if (!ex || !ex.tasks || !ex.tasks.length) return;
  const done=app.taskDone[ex.id]||(app.taskDone[ex.id]=[]);
  const tran=(st.tranResult && st.tranResult.rev===st.circuit.rev)? st.tranResult : null;
  let newly=false;
  for (const t of ex.tasks){
    if (done.includes(t.id)) continue;
    let ok=false;
    try{ ok=!!t.check({st, dc:st.dc, tran, net:st.net}); }catch(e){}
    if (ok){
      done.push(t.id); newly=true;
      app.toast(T('任务达成: {text}', {text: esc(taskText(t))}), 'ok');
    }
  }
  if (newly){
    try{ localStorage.setItem(LS_TASKS, JSON.stringify(app.taskDone)); }catch(e){}
    if (ex.tasks.every(t=>done.includes(t.id)))
      app.toast(T('<b>实验完成</b> — 「{name}」全部任务达成', {name: esc(exName(ex).split('·')[1]||exName(ex))}), 'ok');
    if (st.activeTab==='task') CL.panels.refresh(false);
    app.updateLabStrip();
  }
};
app.recomputeSilent=function(){
  const st=app.state;
  st.net=CL.netlist.build(st.circuit);
  st.dc=CL.solver.solveDC(st.circuit, st.net, st.settings.T);
};

function buildSSDisplay(){
  const st=app.state;
  const map=st.ssDisplay;
  const ss=st.ss;
  for (const m of ss.mapping){
    let form='same', label=m.val, info={};
    const rule=m.ruleKey||m.rule;
    if (rule==='vsrc.short') { form='short'; label=T('短路'); }
    else if (rule==='isrc.open') { form='open'; label=T('开路'); }
    else if (rule==='vsrc.ac'||rule==='isrc.ac') { form='src'; label=m.val.split(' ')[0]; }
    else if (rule==='res.keep'||rule==='cap.keep'||rule==='ind.keep') { form='same'; }
    else if (rule==='diode.rd'){
      form='rd'; label=m.val;
    }
    else if (rule==='diode.rs'){
      form='block'; label=m.val; info.cj=m.val.includes('∥');
    }
    else if (rule==='varactor.cj'){
      form='cj'; label=m.val;
    }
    else if (rule==='analog.model'){
      form='analog'; info=m.analog;
      label=m.analog.gm===null?`fₚ ${fmt(m.analog.device.p.gbw/m.analog.device.p.a0,'Hz')}`:`gₘ ${fmt(m.analog.gm,'S')}`;
    }
    const di=ss.diodeInfo.get(m.elId);
    if (di && (rule==='diode.rd'||rule==='diode.rs')){
      if (rule==='diode.rd' && di.cj>0){ form='block'; info.cj=true; }
      if (!isFinite(di.rd) && !di.cj) { form='open'; label=T('r_d≈∞ 开路'); }
    }
    map.set(m.elId, {form, label, info, rule, val:m.val});
  }
}

/* ══════════ 参数/结构变更 ══════════ */
app.paramChanged=function(e,k,v,opts){
  if (!opts || !opts.skipUndo) app.pushUndo();
  e.params[k]=v;
  app.touchCircuit();
  app.recompute();
};
app.structuralChange=function(){
  app.touchCircuit();
  app.recompute(true);
};
app.openProps=function(elemId){
  app.setSelection([{kind:'elem', id:elemId}]);
  CL.panels.setTab('props');
};

/* ══════════ 模式切换 ══════════ */
app.setMode=function(mode){
  app.state.mode=mode;
  document.querySelectorAll('#modeSeg button').forEach(b=>b.classList.toggle('on', b.dataset.mode===mode));
  const lg=document.getElementById('ssLegend');
  if (mode==='circuit') lg.classList.add('hidden');
  else { lg.classList.remove('hidden'); updateLegend(); }
  if (app.wb){
    if (mode==='circuit') app.wb.invalidate();
    else app.fitView();
  }
};

function updateLegend(){
  const st=app.state;
  const lg=document.getElementById('ssLegend');
  if (st.mode==='circuit') return;
  if (!st.ss){
    lg.textContent=T('需要先成功求解 DC 工作点');
    return;
  }
  let html=`<div class="lg-t">${T('原电路 → 小信号等效 (f₀={f0})', {f0:fmt(st.settings.f0,'Hz',2)})}</div>`;
  for (const m of st.ss.mapping){
    html+=`<div class="lg-row"><b>${esc(m.name)}</b><span>${esc(m.rule)}</span><span class="val">${esc(m.val)}</span></div>`;
  }
  lg.innerHTML=html;
}

/* ══════════ 状态栏 ══════════ */
function updateSolveStatus(){
  const st=app.state;
  const el=document.getElementById('stSolve');
  if (!st.dc){ el.textContent=''; return; }
  if (!st.dc.ok){ el.textContent=T('DC: 求解失败 — {err}', {err: st.dc.error||''}); el.className='mono err'; return; }
  const nd=st.circuit.elements.filter(e=>isDiodeType(e.type)).length;
  el.textContent=T('DC 收敛 · {n} 节点 · {nd} 二极管 · NR {it} 迭代', {n:st.net.nodeCount, nd, it:st.dc.iters});
  el.className='mono '+(st.dc.warnings.length?'warn':'ok');
}
app.updatePosStatus=function(){
  const el=document.getElementById('stPos');
  if (el && app.state.cursor) el.textContent=`(${Math.round(app.state.cursor.x)}, ${Math.round(app.state.cursor.y)})`;
};

/* ══════════ Toast ══════════ */
app.toast=function(msg, type='info'){
  const box=document.getElementById('toasts');
  const d=document.createElement('div');
  d.className='toast '+type;
  d.innerHTML=msg;
  box.appendChild(d);
  setTimeout(()=>{ d.style.opacity='0'; d.style.transition='opacity .3s'; setTimeout(()=>d.remove(),320); }, 3800);
};
app.exportSpice=function(config){
  const st=app.state;
  try{
    const {text,warnings}=CL.spice.exportDeck(st.circuit,st.net,{
      inNode:st.inNode,outNode:st.outNode,temperature:st.settings.T,...config,
    });
    download(text,'text/plain',`circuit-lab-${config.kind}.cir`);
    app.toast(warnings.length
      ?pick('已导出 SPICE 网表，文件注释中有模型或连线提示。','SPICE deck exported. See its comments for model or connectivity notes.')
      :pick('已导出 SPICE 网表。','SPICE deck exported.'),'ok');
  }catch(error){
    app.toast(pick('无法导出 SPICE 网表。请检查工作点和扫频设置。','SPICE export failed. Check the operating point and sweep settings.'),'err');
  }
};
function download(data,type,name){
  const href=URL.createObjectURL(new Blob([data],{type}));
  const anchor=document.createElement('a');
  anchor.href=href;
  anchor.download=name;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
}

/* ══════════ 元件库 ══════════ */
function buildLibrary(){
  const body=document.getElementById('libBody');
  const cats=[
    {key:'basic', title:T('Basic 基础元件'), types:['res','cap','ind','vdc','vac','idc','gnd','sw','ammeter','voltmeter']},
    {key:'active', title:T('Active 有源器件'), types:['bjt','mosfet','jfet','opampFinite','opamp','vccs']},
    {key:'semi', title:T('Semiconductor 二极管'), types:['diode','ideal','zener','schottky','led','photo','varactor']},
  ];
  let html=`<div class="lib-item" data-wiretool="1"><canvas width="52" height="24"></canvas><div><span class="li-name">${T('导线 Wire')}</span><span class="li-en">${T('导线工具 / 拖动引脚')}</span></div></div>`;
  for (const c of cats){
    html+=`<div class="lib-cat">${c.title}</div>`;
    for (const t of c.types){
      html+=`<div class="lib-item" data-type="${t}"><canvas width="52" height="28"></canvas>
        <div><span class="li-name">${CL.I18N.lang()==='zh'? TYPES[t].zh : TYPES[t].name}</span><span class="li-en">${CL.I18N.lang()==='zh'? TYPES[t].name : TYPES[t].zh}</span></div></div>`;
    }
  }
  body.innerHTML=html;
  body.querySelectorAll('.lib-item').forEach(item=>{
    const cv=item.querySelector('canvas');
    if (item.dataset.type) CL.symbols.drawThumb(cv, item.dataset.type);
    else {
      const ctx=cv.getContext('2d');
      ctx.strokeStyle='#c9d6e4'; ctx.lineWidth=2; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(4,12); ctx.lineTo(20,12); ctx.lineTo(28,20); ctx.lineTo(48,20); ctx.stroke();
      ctx.fillStyle='#c9d6e4'; ctx.beginPath(); ctx.arc(20,12,2.5,0,7); ctx.arc(28,20,2.5,0,7); ctx.fill();
    }
    attachLibDrag(item);
  });
}
function attachLibDrag(item){
  item.setAttribute('role','button'); item.tabIndex=0;
  const selectItem=()=>{
    if(item.dataset.wiretool) app.wb.setTool('wire');
    else {
      app.wb.armed=item.dataset.type;
      app.setLibArmed(item);
      app.toast(T('已选择 {name} — 单击画布放置 (Esc 取消)', {name:TN(item.dataset.type)}));
    }
    if(window.matchMedia('(max-width:760px)').matches) document.querySelector('[data-view="canvas"]').click();
  };
  item.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();selectItem();}
  });
  let startX=0, startY=0, dragging=false, ghost=null;
  item.addEventListener('pointerdown', e=>{
    if (item.dataset.wiretool){
      selectItem();
      return;
    }
    startX=e.clientX; startY=e.clientY;
    dragging=false;
    const move=ev=>{
      if (!dragging && Math.hypot(ev.clientX-startX, ev.clientY-startY)>5){
        dragging=true;
        ghost=document.createElement('canvas');
        ghost.width=52; ghost.height=28;
        CL.symbols.drawThumb(ghost, item.dataset.type);
        const g=document.getElementById('dragGhost');
        g.innerHTML=''; g.appendChild(ghost); g.classList.remove('hidden');
      }
      if (dragging){
        const g=document.getElementById('dragGhost');
        g.style.left=(ev.clientX+8)+'px'; g.style.top=(ev.clientY+8)+'px';
      }
    };
    const up=ev=>{
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',up);
      document.getElementById('dragGhost').classList.add('hidden');
      const cv=document.getElementById('schematic');
      const r=cv.getBoundingClientRect();
      if (dragging && ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom){
        /* 屏幕坐标 → 世界坐标 */
        const wx=(ev.clientX-r.left-r.width/2)/app.wb.view.zoom+app.wb.view.x;
        const wy=(ev.clientY-r.top-r.height/2)/app.wb.view.zoom+app.wb.view.y;
        app.wb.placeAt(item.dataset.type, wx, wy);
        app.toast(T('已放置 {name}', {name:TN(item.dataset.type)}),'ok');
      } else if (!dragging){
        selectItem();
      }
    };
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',up);
  });
}
app.setLibArmed=function(item){
  document.querySelectorAll('.lib-item').forEach(x=>x.classList.remove('armed'));
  if (item) item.classList.add('armed');
  if (app.wb) app.wb.armed = item? app.wb.armed : null;
};

/* ══════════ 右键菜单 ══════════ */
app.openContextMenu=function(x,y,hit){
  const menu=document.getElementById('ctxMenu');
  const items=[];
  const add=(label, fn, cls='')=>items.push({label, fn, cls});
  if (hit&&hit.type==='elem'){
    const el=hit.el;
    add(T('编辑参数'), ()=>app.openProps(el.id));
    add(T('旋转 R'), ()=>app.wb.rotateSelection());
    add(T('复制 ⧉'), ()=>app.wb.copySelection());
    add(T('删除'), ()=>app.wb.deleteSelection(), 'danger');
    items.push({sep:true});
    const TD=TYPES[el.type];
    for (let i=0;i<TD.pins.length;i++){
      add(T('添加探针 @ {name}', {name:`${el.name}·${TD.pins[i].n}`}), ()=>addProbe({kind:'pin', elemId:el.id, pinIdx:i}));
      add(T('设为输入 @ {name}', {name:`${el.name}·${TD.pins[i].n}`}), ()=>setFlag('ins', {kind:'pin', elemId:el.id, pinIdx:i}));
      add(T('设为输出 @ {name}', {name:`${el.name}·${TD.pins[i].n}`}), ()=>setFlag('outs', {kind:'pin', elemId:el.id, pinIdx:i}));
    }
  } else if (hit&&hit.type==='wire'){
    add(T('删除导线'), ()=>{ app.pushUndo();
      app.state.circuit.wires=app.state.circuit.wires.filter(w=>w.id!==hit.id);
      CL.documents.pruneRefs(app.state.circuit);
      app.structuralChange(); }, 'danger');
    /* 导线两端点作为探针/输入/输出 */
    const w=app.state.circuit.wires.find(x=>x.id===hit.id);
    if (w){
      [0, w.pts.length-1].forEach(vi=>{
        add(T('添加探针 @ 线端{vi}', {vi:vi===0?'1':'2'}), ()=>addProbe({kind:'wv', wireId:w.id, vi}));
      });
    }
  } else if (hit&&hit.type==='vertex'){
    const w=app.state.circuit.wires.find(x=>x.id===hit.id);
    if (w){
      add(T('在此节点添加探针'), ()=>addProbe({kind:'wv', wireId:w.id, vi:hit.idx}));
      add(T('设为输入节点'), ()=>setFlag('ins', {kind:'wv', wireId:w.id, vi:hit.idx}));
      add(T('设为输出节点'), ()=>setFlag('outs', {kind:'wv', wireId:w.id, vi:hit.idx}));
      add(T('删除导线'), ()=>{ app.pushUndo();
        app.state.circuit.wires=app.state.circuit.wires.filter(x=>x.id!==w.id);
        CL.documents.pruneRefs(app.state.circuit);
        app.structuralChange(); }, 'danger');
    }
  } else {
    add(T('适应视图 F'), ()=>app.fitView());
    if (app.wb.clipboard) add(T('粘贴 ⧉'), ()=>app.wb.pasteClipboard());
    add(T('清空电路'), ()=>{
      if (confirm(T('清空当前电路? (可用 Ctrl+Z 撤销)'))){
        app.pushUndo();
        app.state.circuit={elements:[], wires:[], probes:[], ins:[], outs:[], rev:app.state.circuit.rev+1};
        app.structuralChange();
      }
    }, 'danger');
  }
  menu.innerHTML='';
  for (const it of items){
    if (it.sep){ const s=document.createElement('div'); s.className='msep'; menu.appendChild(s); continue; }
    const d=document.createElement('div');
    d.className='mi '+(it.cls||'');
    d.textContent=it.label;
    d.addEventListener('click', ()=>{ hideMenu(); it.fn&&it.fn(); });
    menu.appendChild(d);
  }
  menu.classList.remove('hidden');
  /* 定位 (防止溢出) */
  const mw=menu.offsetWidth, mh=menu.offsetHeight;
  menu.style.left=Math.min(x, window.innerWidth-mw-8)+'px';
  menu.style.top=Math.min(y, window.innerHeight-mh-8)+'px';
};
function hideMenu(){
  document.getElementById('ctxMenu').classList.add('hidden');
  document.getElementById('saveMenu').classList.add('hidden');
  document.getElementById('btnSave').setAttribute('aria-expanded','false');
}
window.addEventListener('pointerdown', e=>{
  const m1=document.getElementById('ctxMenu');
  const m2=document.getElementById('saveMenu');
  if (!m1.contains(e.target)) m1.classList.add('hidden');
  if (!m2.contains(e.target) && e.target.id!=='btnSave'){
    m2.classList.add('hidden');
    document.getElementById('btnSave').setAttribute('aria-expanded','false');
  }
});
function addProbe(ref){
  app.pushUndo();
  /* 去重 */
  const key=t=>t.kind+(t.elemId||t.wireId)+':'+(t.pinIdx??t.vi);
  const st=app.state.circuit;
  st.probes=(st.probes||[]).filter(p=>key(p)!==key(ref));
  st.probes.push(ref);
  app.structuralChange();
  app.toast(T('已添加电压探针'),'ok');
}
function setFlag(kind, ref){
  app.pushUndo();
  app.state.circuit[kind]=[ref];
  app.structuralChange();
  app.toast(kind==='ins'?T('已设置输入节点 (IN)'):T('已设置输出节点 (OUT)'),'ok');
}

/* ══════════ 保存 / 载入 ══════════ */
app.scheduleAutosave=function(){
  app._autosaveDirty=true;
  clearTimeout(app._asT);
  app._asT=setTimeout(flushAutosave, 600);
};
function flushAutosave(){
  if (!app._autosaveDirty) return true;
  clearTimeout(app._asT);
  app._asT=null;
  try{
    localStorage.setItem(LS_KEY, serialize());
    app._autosaveDirty=false;
    app._autosaveFailed=false;
    return true;
  }catch(e){
    if (!app._autosaveFailed) app.toast(T('自动保存失败。请导出电路文件备份。'),'warn');
    app._autosaveFailed=true;
    return false;
  }
}
function serialize(){
  return CL.documents.serialize(app.state);
}
function setActiveExample(ex){
  app.state.exampleId=ex?.id;
  app.state.exampleDesc=ex?pick(ex.desc,ex.en?.desc||ex.descEn||ex.desc):null;
  const sel=document.getElementById('exampleSelect');
  sel.selectedIndex=ex? CL.examples.list.indexOf(ex) : -1;
  app.updateLabStrip();
}
app.updateLabStrip=function(){
  const badge=document.getElementById('taskBadge');
  const strip=document.getElementById('labStrip');
  const ex=CL.examples.list.find(e=>e.id===app.state.exampleId);
  const tasks=ex && ex.tasks ? ex.tasks : [];
  const done=ex ? (app.taskDone[ex.id]||[]) : [];
  if (badge){
    if (!tasks.length){
      badge.classList.add('hidden');
      badge.textContent='';
    } else {
      const all=done.length>=tasks.length;
      badge.textContent=`${done.length}/${tasks.length}`;
      badge.classList.toggle('done', all);
      badge.classList.remove('hidden');
    }
  }
  if (!strip) return;
  if (!tasks.length || app.state.activeTab==='task'){
    strip.classList.add('hidden');
    return;
  }
  const next=tasks.find(t=>!done.includes(t.id));
  const all=!next;
  strip.classList.toggle('done', all);
  strip.innerHTML=`<span class="ls-pill">${all?'✓ ':''}${done.length}/${tasks.length}</span>
    <span class="ls-text">${all ? T('本实验全部任务已达成') : esc(taskText(next))}</span>
    <span class="ls-go">${T('任务')} →</span>`;
  strip.classList.remove('hidden');
};
function syncDisplaySettings(){
  for (const [id,key] of Object.entries(DISPLAY_SETTINGS)){
    const button=document.getElementById(id);
    button.classList.toggle('on',app.state.settings[key]);
    button.setAttribute('aria-pressed',String(app.state.settings[key]));
  }
}
function loadJSON(json, silent){
  let o;
  try{
    o=CL.documents.parse(json);
  }catch(e){
    app.toast(T('载入失败: {msg}', {msg:esc(e.message)}),'err');
    return false;
  }
  app.state.circuit=o.circuit;
  delete app.state.settings.acSweep;
  Object.assign(app.state.settings, o.settings);
  setActiveExample(CL.examples.list.find(ex=>ex.id===o.exampleId));
  resetWorkspace();
  if (!silent){
    app.scheduleAutosave();
    app.toast(T('电路已载入'),'ok');
  }
  return true;
}
function resetWorkspace(){
  app.state.tranResult=null;
  app.state.acSweep=null;
  app.undoStack.length=0; app.redoStack.length=0;
  app.wb.selection=[];
  syncDisplaySettings();
  app.recompute(true);
  app.fitView();
}
app.fitView=function(){ if (app.wb) app.wb.fitView(); };
function toggleDisplaySetting(key){
  app.state.settings[key]=!app.state.settings[key];
  syncDisplaySettings();
  app.scheduleAutosave();
  app.wb.invalidate();
}
app.toggleGrid=()=>toggleDisplaySetting('showGrid');
app.toggleNodeV=()=>toggleDisplaySetting('showNodeV');

/* ══════════ 分享链接 (#c=<base64url>) ══════════ */
function copyText(text){
  if (navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(text).then(()=>true, ()=>false);
  }
  try{
    const ta=document.createElement('textarea');
    ta.value=text; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    const ok=document.execCommand('copy');
    ta.remove();
    return Promise.resolve(ok);
  }catch(e){ return Promise.resolve(false); }
}
app.shareCircuit=function(){
  try{
    const encoded=CL.documents.encodeShare(app.state);
    location.hash='#c='+encoded;
    const url=location.href;
    copyText(url).then(copied=>{
      app.toast(copied? T('分享链接已复制到剪贴板') : T('地址栏分享链接已更新，请复制网址'), copied?'ok':'info');
    });
  }catch(e){
    app.toast(T('生成分享链接失败'), 'err');
  }
};

/* ══════════ 快捷键帮助浮层 (?) ══════════ */
let helpRoot=null;
function buildHelpOverlay(){
  helpRoot=document.createElement('div');
  helpRoot.id='helpOverlay';
  helpRoot.className='hidden';
  helpRoot.setAttribute('role','dialog');
  helpRoot.setAttribute('aria-modal','true');
  const groups=[
    {title:T('编辑与布线'), rows:[
      ['V', T('选择 / 移动工具')],
      ['W', T('绘制导线工具')],
      ['R', T('旋转选中元件')],
      ['Ctrl+C / Ctrl+V', T('复制 / 粘贴')],
      ['Del / Backspace', T('删除选中对象')],
      ['Ctrl+Z / Ctrl+Y', T('撤销 / 重做')],
      ['Esc', T('取消布线 / 关闭浮窗')],
    ]},
    {title:T('视图与模式'), rows:[
      ['1 / 2 / 3', T('电路 / 小信号 / 对比模式')],
      ['F', T('适应视图')],
      ['+ / −', T('放大 / 缩小')],
      ['Alt + Drag', T('平移画布')],
    ]},
    {title:T('仪表与显示'), rows:[
      ['O', T('打开 / 关闭示波器')],
      ['N', T('显示 / 隐藏节点电压')],
      ['G', T('显示 / 隐藏网格')],
      ['?', T('打开 / 关闭快捷键帮助')],
    ]},
  ];
  helpRoot.innerHTML=`
    <div class="help-panel">
      <div class="help-head">
        <span class="scope-title">${T('Keyboard Shortcuts <span>快捷键一览</span>')}</span>
        <button class="btn" id="helpClose" style="min-width:56px">${T('关闭')}</button>
      </div>
      <div class="help-grid">
        ${groups.map(g=>`<div class="help-group">
          <h5>${g.title}</h5>
          ${g.rows.map(([k,desc])=>`<div class="help-row"><kbd>${esc(k)}</kbd><span>${desc}</span></div>`).join('')}
        </div>`).join('')}
      </div>
    </div>`;
  document.body.appendChild(helpRoot);
  helpRoot.querySelector('#helpClose').addEventListener('click', ()=>app.toggleShortcuts(false));
  helpRoot.addEventListener('pointerdown', e=>{ if (e.target===helpRoot) app.toggleShortcuts(false); });
}
app.isShortcutsOpen=()=>!!(helpRoot && !helpRoot.classList.contains('hidden'));
app.toggleShortcuts=function(force){
  if (!helpRoot) buildHelpOverlay();
  const next = force===undefined ? helpRoot.classList.contains('hidden') : !!force;
  helpRoot.classList.toggle('hidden', !next);
};

function bindSaveUI(){
  const btn=document.getElementById('btnSave');
  const menu=document.getElementById('saveMenu');
  btn.addEventListener('click', ()=>{
    menu.classList.toggle('hidden');
    const open=!menu.classList.contains('hidden');
    btn.setAttribute('aria-expanded',String(open));
    if (!open) return;
    const saves=getSaves();
    menu.innerHTML=`
      <div class="mtitle">${T('保存当前电路')}</div>
      <input id="saveName" aria-label="${T('电路名称…')}" placeholder="${T('电路名称…')}">
      <button type="button" class="mi" id="doSave">${T('保存到浏览器')}</button>
      <div class="msep"></div>
      <div class="mtitle">${T('已保存 ({n})', {n:saves.length})}</div>
      ${saves.map((s,i)=>`<button type="button" class="mi" data-load="${i}">${esc(s.name)}<span class="sub">${T('打开')}</span></button>
        <button type="button" class="mi danger" data-del="${i}">${T('删除 {name}', {name:esc(s.name)})}</button>`).join('')}
      ${app.state.exampleId?`<div class="msep"></div><button type="button" class="mi" id="loadExample0">${T('恢复当前示例')}</button>`:''}`;
    menu.querySelector('#saveName').focus();
    menu.querySelector('#doSave').addEventListener('click', ()=>{
      const name=menu.querySelector('#saveName').value.trim()||T('电路 {n}', {n:saves.length+1});
      const list=getSaves();
      list.unshift({name, data:serialize()});
      while(list.length>12) list.pop();
      try { localStorage.setItem(LS_SAVES, JSON.stringify(list)); }
      catch(e) { app.toast(T('保存失败。请导出电路文件备份。'),'err'); return; }
      app.toast(T('已保存: {name}', {name:esc(name)}),'ok');
      app.scheduleAutosave();
      flushAutosave();
      hideMenu();
      btn.focus();
    });
    menu.querySelectorAll('[data-load]').forEach(m=>{
      m.addEventListener('click', ()=>{
        if (loadJSON(saves[+m.dataset.load].data)){
          hideMenu();
          btn.focus();
        }
      });
    });
    menu.querySelectorAll('[data-del]').forEach(m=>{
      m.addEventListener('click', ()=>{
        const entry=saves[+m.dataset.del];
        const list=getSaves();
        const index=list.findIndex(s=>s.name===entry.name&&s.data===entry.data);
        if (index<0){ hideMenu(); btn.focus(); return; }
        list.splice(index,1);
        try { localStorage.setItem(LS_SAVES, JSON.stringify(list)); }
        catch(e) { app.toast(T('无法删除存档。'),'err'); return; }
        hideMenu();
        btn.focus();
      });
    });
    menu.querySelector('#loadExample0')?.addEventListener('click', ()=>{
      const idx=document.getElementById('exampleSelect').selectedIndex;
      loadExample(idx);
      hideMenu();
      btn.focus();
    });
  });
  menu.addEventListener('keydown', e=>{
    if (e.key==='Escape'){ hideMenu(); btn.focus(); e.stopPropagation(); }
    if (e.key==='Enter'&&e.target.id==='saveName'){ e.preventDefault(); menu.querySelector('#doSave').click(); }
  });
  function getSaves(){
    try{
      const list=JSON.parse(localStorage.getItem(LS_SAVES)||'[]');
      return Array.isArray(list)?list.filter(s=>s&&typeof s.name==='string'&&typeof s.data==='string'):[];
    }catch(e){ return []; }
  }
  document.getElementById('btnShare').addEventListener('click', app.shareCircuit);
  document.getElementById('btnExport').addEventListener('click', ()=>{
    download(serialize(),'application/json','circuit-lab.json');
    app.toast(T('已导出电路文件'),'ok');
  });
  document.getElementById('btnImport').addEventListener('click', ()=>{
    document.getElementById('importFile').click();
  });
  document.getElementById('importFile').addEventListener('change', e=>{
    const f=e.target.files[0];
    if (!f) return;
    const r=new FileReader();
    r.onload=()=>loadJSON(r.result);
    r.onerror=()=>app.toast(T('无法读取电路文件。'),'err');
    r.readAsText(f);
    e.target.value='';
  });
}

/* ══════════ 示例 ══════════ */
function loadExample(idx, initial=false){
  const ex=CL.examples.list[idx];
  if (!ex) return;
  if (!initial&&!flushAutosave()){
    setActiveExample(CL.examples.list.find(previous=>previous.id===app.state.exampleId));
    return;
  }
  setActiveExample(ex);
  const built=ex.build();
  app.state.circuit={elements:built.elements, wires:built.wires,
    probes:built.probes, ins:built.ins, outs:built.outs, rev:0};
  resetWorkspace();
  if (ex.id==='rc-filter') CL.panels.setTab('task');
  if (built.elements.some(el=>CL.analog.isType(el.type))) CL.panels.setTab('dc');
  app.toast(T('<b>{name}</b> 已加载 — 可自由编辑', {name:esc(exName(ex))}), 'ok');
}

/* ══════════ 启动 ══════════ */
function boot(){
  /* 示例下拉 */
  const sel=document.getElementById('exampleSelect');
  sel.innerHTML=CL.examples.list.map((e,i)=>`<option value="${i}">${esc(exName(e))}</option>`).join('');
  sel.addEventListener('change', ()=>loadExample(+sel.value));

  buildLibrary();
  app.wb=CL.workbench.create(document.getElementById('schematic'), app);

  /* 工具栏 */
  document.querySelectorAll('#modeSeg button').forEach(b=>{
    b.addEventListener('click', ()=>app.setMode(b.dataset.mode));
  });
  document.getElementById('btnUndo').addEventListener('click', app.undo);
  document.getElementById('btnRedo').addEventListener('click', app.redo);
  document.querySelectorAll('#canvasTools [data-tool]').forEach(b=>{
    b.addEventListener('click', ()=>app.wb.setTool(b.dataset.tool));
  });
  document.getElementById('btnRotate').addEventListener('click', ()=>app.wb.rotateSelection());
  document.getElementById('btnCopy').addEventListener('click', ()=>app.wb.copySelection());
  document.getElementById('btnDelete').addEventListener('click', ()=>app.wb.deleteSelection());
  document.getElementById('btnZoomIn').addEventListener('click', ()=>app.wb.zoomBy(1.25));
  document.getElementById('btnZoomOut').addEventListener('click', ()=>app.wb.zoomBy(1/1.25));
  document.getElementById('btnZoomFit').addEventListener('click', app.fitView);
  document.getElementById('btnScope').addEventListener('click', ()=>CL.scope.toggle());
  document.getElementById('btnPng').addEventListener('click', ()=>app.wb.exportPNG());
  for (const [id,key] of Object.entries(DISPLAY_SETTINGS))
    document.getElementById(id).addEventListener('click', ()=>toggleDisplaySetting(key));
  document.getElementById('btnHelp').addEventListener('click', ()=>app.toggleShortcuts());
  document.getElementById('btnLang').addEventListener('click', ()=>{ flushAutosave(); CL.I18N.toggleLang(); });
  const strip=document.getElementById('labStrip');
  if (strip){
    const openTasks=()=>CL.panels.setTab('task');
    strip.addEventListener('click', openTasks);
    strip.addEventListener('keydown', e=>{ if (e.key==='Enter'||e.key===' '){ e.preventDefault(); openTasks(); } });
  }
  window.addEventListener('pagehide', flushAutosave);
  document.addEventListener('visibilitychange', ()=>{ if (document.hidden) flushAutosave(); });
  bindSaveUI();

  /* 面板 splitter */
  for (const [id, varName, invert] of [['splitLib','--lib-w',false], ['splitRight','--an-w',true]]){
    const sp=document.getElementById(id);
    let sx=0, sw=0, dragging=false;
    sp.addEventListener('pointerdown', e=>{
      dragging=true; sx=e.clientX;
      sw=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(varName));
      sp.classList.add('drag');
      sp.setPointerCapture(e.pointerId);
    });
    sp.addEventListener('pointermove', e=>{
      if (!dragging) return;
      const d=e.clientX-sx;
      const v=clamp(sw+(invert? -d: d), 150, 640);
      document.documentElement.style.setProperty(varName, v+'px');
      app.wb&&app.wb.invalidate();
    });
    sp.addEventListener('pointerup', ()=>{ dragging=false; sp.classList.remove('drag'); });
  }

  CL.panels.init(app);

  /* 载入: 优先分享链接 #c=...，其次自动存档，最后示例 1 */
  let loadedFromHash=false;
  const hashMatch=(location.hash||'').match(/^#c=([A-Za-z0-9\-_=]+)$/);
  if (hashMatch){
    try{
      const json=CL.documents.decodeShare(hashMatch[1]);
      loadedFromHash=loadJSON(json, true);
      if (loadedFromHash) app.toast(T('已从分享链接载入电路'), 'ok');
    }catch(e){
      app.toast(T('分享链接无效，已改用本地电路'), 'warn');
    }
  }
  let restored=false;
  if (!loadedFromHash){
    let saved=null;
    try { saved=localStorage.getItem(LS_KEY); } catch(e) { /* Storage can be unavailable in private/file sessions. */ }
    restored=!!saved&&loadJSON(saved, true);
    if (!restored) loadExample(labIndex<0 ? 0 : labIndex, true);
    if (restored) app.toast(T('已恢复上次编辑的电路 — 可从示例下拉重新加载内置实验'));
  }
  app.setMode('circuit');
  app.updateLabStrip();
  document.querySelectorAll('#mobileViews button').forEach(button=>{
    button.addEventListener('click',()=>{
      document.body.dataset.mobilePanel=button.dataset.view;
      document.querySelectorAll('#mobileViews button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
      window.dispatchEvent(new Event('resize'));
      app.wb&&app.wb.invalidate();
    });
  });
  document.querySelectorAll('button[title]').forEach(button=>button.setAttribute('aria-label',button.title));
  updateSolveStatus();
}
document.addEventListener('DOMContentLoaded', boot);
window.__app = app;   // 调试入口
})();
