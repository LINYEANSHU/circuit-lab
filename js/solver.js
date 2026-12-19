/* ═════════ solver.js — MNA + Newton–Raphson DC / AC 相量 / 瞬态求解器 ═════════
   未知量: [非参考节点电压] + [Rs 内部结点] + [电压源支路电流]
   所有二极管统一为 结模型 + (可选 Rs 内部节点) 处理 */
(function(){
'use strict';
const CL = window.CL;
const translate = CL.I18N.t;
const { clamp, vt, diodeJunction, solveJunctionV, isDiodeType, isVSourceType } = CL.util;

const GMIN_J = 1e-12;    // 结并联 gmin (SPICE 惯例)
const GMIN_N = 1e-13;    // 节点对地 gmin (防奇异)
const MAXIT = 200;

/* ── 稠密实矩阵 LU 求解 (部分主元) ──
   out: 可选输出缓冲 (Float64Array(n)) — 复用时避免每次分配; 不传则内部分配
   factors: 可选空数组，按行记录线性瞬态复用的消元乘子及上三角非零项 */
function luReal(A, b, n, out, factors){
  for (let k=0;k<n;k++){
    let mx=0, mi=k;
    for (let i=k;i<n;i++){ const a=Math.abs(A[i][k]); if(a>mx){mx=a;mi=i;} }
    if (mx < 1e-18) return null;
    if (factors) factors.push({pivot:mi,lower:[],upper:[],diag:A[mi][k]});
    if (mi!==k){ const t=A[mi]; A[mi]=A[k]; A[k]=t; const tb=b[mi]; b[mi]=b[k]; b[k]=tb; }
    const akk = A[k][k];
    for (let i=k+1;i<n;i++){
      const f = A[i][k]/akk;
      if (f===0) continue;
      if (factors) factors[k].lower.push(i,f);
      A[i][k]=0;
      for (let j=k+1;j<n;j++) A[i][j]-=f*A[k][j];
      b[i]-=f*b[k];
    }
  }
  const x = out || new Float64Array(n);
  for (let i=n-1;i>=0;i--){
    let s=b[i];
    for (let j=i+1;j<n;j++){
      if (factors && A[i][j]!==0) factors[i].upper.push(j,A[i][j]);
      s-=A[i][j]*x[j];
    }
    x[i]=s/A[i][i];
  }
  return x;
}

/* 固定步长的线性电路只有右端项随时间变化。按首次消元顺序重放行交换及
   非零乘子，再回代；每次瞬态分析单独构建，改参数或步长均不沿用旧分解。 */
function solveFactored(factors,b,x){
  for (let k=0;k<factors.length;k++){
    const {pivot,lower}=factors[k];
    if (pivot!==k){ const v=b[pivot]; b[pivot]=b[k]; b[k]=v; }
    for (let i=0;i<lower.length;i+=2) b[lower[i]]-=lower[i+1]*b[k];
  }
  for (let k=factors.length-1;k>=0;k--){
    const {upper,diag}=factors[k];
    let s=b[k];
    for (let j=0;j<upper.length;j+=2) s-=upper[j+1]*x[upper[j]];
    x[k]=s/diag;
  }
}
/* ── 复矩阵 LU 求解 (re/im 分离) ── */
function luComplex(Ar, Ai, br, bi, n){
  for (let k=0;k<n;k++){
    let mx=0, mi=k;
    for (let i=k;i<n;i++){ const a=Math.hypot(Ar[i][k],Ai[i][k]); if(a>mx){mx=a;mi=i;} }
    if (mx < 1e-18) return null;
    if (mi!==k){
      let t=Ar[mi]; Ar[mi]=Ar[k]; Ar[k]=t;
      t=Ai[mi]; Ai[mi]=Ai[k]; Ai[k]=t;
      t=br[mi]; br[mi]=br[k]; br[k]=t;
      t=bi[mi]; bi[mi]=bi[k]; bi[k]=t;
    }
    const ar=Ar[k][k], ai=Ai[k][k], den=ar*ar+ai*ai;
    for (let i=k+1;i<n;i++){
      const cr=Ar[i][k], ci=Ai[i][k];
      if (cr===0 && ci===0) continue;
      /* f = c / a  (复数除法) */
      const fr=(cr*ar+ci*ai)/den, fi=(ci*ar-cr*ai)/den;
      Ar[i][k]=0; Ai[i][k]=0;
      for (let j=k+1;j<n;j++){
        const xr=Ar[i][j], xi=Ai[i][j];
        Ar[i][j]=xr-(fr*Ar[k][j]-fi*Ai[k][j]);
        Ai[i][j]=xi-(fr*Ai[k][j]+fi*Ar[k][j]);
      }
      br[i]=br[i]-(fr*br[k]-fi*bi[k]);
      bi[i]=bi[i]-(fr*bi[k]+fi*br[k]);
    }
  }
  const xr=new Float64Array(n), xi=new Float64Array(n);
  for (let i=n-1;i>=0;i--){
    let sr=br[i], si=bi[i];
    for (let j=i+1;j<n;j++){
      sr -= Ar[i][j]*xr[j]-Ai[i][j]*xi[j];
      si -= Ar[i][j]*xi[j]+Ai[i][j]*xr[j];
    }
    const ar=Ar[i][i], ai=Ai[i][i], den=ar*ar+ai*ai;
    xr[i]=((sr*ar+si*ai)/den);
    xi[i]=((si*ar-sr*ai)/den);
  }
  return {xr,xi};
}

/* SPICE pnjlim 结电压限幅 */
function pnjlim(vnew, vold, vtn, vcrit){
  const d = vnew - vold;
  if (vnew > vcrit && Math.abs(d) > vtn+vtn){
    if (vold > 0){
      const arg = 1 + d/vtn;
      vnew = (arg > 0) ? vold + vtn*Math.log(arg) : vcrit;
    } else {
      vnew = vtn * Math.log(Math.max(vnew, 1e-10)/vtn);
    }
  }
  return vnew;
}

/* ══════════════════════ DC (Newton–Raphson) ══════════════════════ */
function solveDC(circuit, net, T, opts={}){
  const warnings = [...net.warnings];
  const { elements } = circuit;
  const nNode = Math.max(0, net.nodeCount-1);          // 非参考节点数

  /* 元件分类 */
  const res=[], vsrcs=[], isrcs=[], inds=[], caps=[], diodes=[], opamps=[], gsrcs=[];
  for (const el of elements){
    switch(el.type){
      case 'res': case 'voltmeter': res.push(el); break;   // 电压表 = 1GΩ 内阻
      case 'vdc': case 'vac': vsrcs.push(el); break;
      case 'ammeter': vsrcs.push(el); break;               // 电流表 = 0V 支路 (可读电流)
      case 'sw': if (el.params.closed) vsrcs.push(el); break; // 闭合开关 = 0V 支路
      case 'idc': isrcs.push(el); break;
      case 'ind': inds.push(el); break;
      case 'cap': caps.push(el); break;
      case 'opamp': opamps.push(el); break;                // 理想运放 (nullor: 1 支路电流 + 虚短约束)
      case 'vccs': gsrcs.push(el); break;                  // 压控电流源 (纯 G 矩阵直描)
      default:
        if (isDiodeType(el.type)) diodes.push(el);
    }
  }
  /* Rs 内部节点 */
  let nInt = 0;
  const intOf = new Map();   // elemId → 内部节点编号 (nNode + 1..)
  for (const d of diodes) if ((d.params.Rs||0) > 0){ nInt++; intOf.set(d.id, nInt); }
  const analog=CL.analog.setup(elements,net,T,nNode+nInt);
  if (analog.error) return {ok:false,error:analog.error,warnings};
  const analogHistory=new Map();
  nInt=analog.lastNode-nNode;
  const source=opts.source || (el=>el.params.dc);
  let analogLimited=false;

  const nBranch = vsrcs.length + inds.length + opamps.length;   // DC: 电感 = 0V 电压源; 运放 = 1 输出支路
  const N = nNode + nInt + nBranch;
  const mi = idx => idx>0 ? idx-1 : -1;         // net 节点号 → 矩阵行号
  const bIdx = el => {                          // 电压源类支路索引
    if (vsrcs.includes(el)) return nNode + nInt + vsrcs.indexOf(el);
    const k = inds.indexOf(el);
    return k>=0 ? nNode + nInt + vsrcs.length + k : -1;
  };
  const opIdx = el => nNode + nInt + vsrcs.length + inds.length + opamps.indexOf(el); // 运放输出支路索引

  const models = new Map();
  for (const d of diodes) models.set(d.id, diodeJunction(d.type, d.params, T));

  const G=[], rhs=new Float64Array(N);
  for (let i=0;i<N;i++) G.push(new Float64Array(N));
  /* LU 复用缓冲: 牛顿迭代热路径上避免每步分配 N×N 矩阵 (数值语义不变) */
  const Ascratch=[], rhsScratch=new Float64Array(N), xBuf=new Float64Array(N);
  for (let i=0;i<N;i++) Ascratch.push(new Float64Array(N));

  function stG(a,b,g){
    if (a>=0) G[a][a]+=g;
    if (b>=0) G[b][b]+=g;
    if (a>=0&&b>=0){ G[a][b]-=g; G[b][a]-=g; }
  }
  function stI(a,b,i){
    if (a>=0) rhs[a]-=i;
    if (b>=0) rhs[b]+=i;
  }
  function stampV(a,b,k,E){
    if (a>=0){ G[a][k]+=1; G[k][a]+=1; }
    if (b>=0){ G[b][k]-=1; G[k][b]-=1; }
    rhs[k]+=E;
  }

  /* 结电压状态 (限幅后的线性化点) */
  const vjEst = new Map();  for (const d of diodes) vjEst.set(d.id, 0);

  /* ── Newton 迭代 ── */
  function nrLoop(maxit, warm, scale=1){
    const x = warm ? Float64Array.from(warm) : new Float64Array(N);
    const vjPrev = new Map(); for (const d of diodes) vjPrev.set(d.id, vjEst.get(d.id));
    let it=0;
    for (it=1; it<=maxit; it++){
      const xNew = buildAndSolveScaled(scale,x);   // 返回复用缓冲 — 用完即拷回 x
      if (!xNew) return {x:null, err:'singular'};
      /* 结电压限幅更新 */
      let dvMax=0, djMax=0;
      for (const d of diodes){
        const Rs=d.params.Rs||0;
        const aP=net.pn(d,0), kP=net.pn(d,1);
        if (aP==null&&kP==null) continue;
        let vj;
        if (Rs>0){ const xi = nNode + intOf.get(d.id)-1; vj = xNew[xi] - (kP>0?xNew[mi(kP)]:0); }
        else vj = (aP>0?xNew[mi(aP)]:0) - (kP>0?xNew[mi(kP)]:0);
        const m = models.get(d.id);
        const vjLim = pnjlim(vj, vjEst.get(d.id), m.vtn, m.vcrit);
        vjEst.set(d.id, vjLim);
        djMax = Math.max(djMax, Math.abs(vjLim - vjPrev.get(d.id)));
        vjPrev.set(d.id, vjLim);
      }
      let analogTol=true;
      for (let i=0;i<N;i++){
        const change=Math.abs(xNew[i]-x[i]);
        dvMax=Math.max(dvMax,change);
        analogTol &&= change<1e-9+1e-8*Math.abs(xNew[i]);
      }
      x.set(xNew);
      const tolOk=analog.devices.length?analogTol:dvMax < 1e-6 + 1e-4*maxAbs(x);
      if (tolOk && djMax < 1e-7 && !analogLimited) return {x, it};
    }
    return {x, err:'no-converge', it};
  }
  const maxAbs = x => { let m=0; for (let i=0;i<x.length;i++) m=Math.max(m,Math.abs(x[i])); return m; };

  /* 短路源预检 (netlist 阶段已发现结构错误) */
  if (net.errors.length){
    return { ok:false, error: net.errors[0].msg, errors:net.errors, warnings };
  }

  let r = nrLoop(MAXIT, opts.warm);
  if (r.err==='singular'){
    return { ok:false, error:translate('矩阵奇异：可能存在悬空节点、电压源并联冲突或未接地回路'), warnings };
  }
  if (r.err==='no-converge'){
    /* Restart the nonlinear estimates at zero before ramping the sources. */
    analogHistory.clear();
    for (const d of diodes) vjEst.set(d.id,0);
    let warm,iterations=0;
    for (let s=0;s<=20;s++){
      const trial=nrLoop(100,warm,s/20);
      iterations+=trial.it||0;
      warm=trial.x||warm;
      if (s===20 && !trial.err) r={x:trial.x,it:iterations};
    }
    if (r.err) return {ok:false,error:translate('DC 工作点未收敛。检查直流偏置、悬空节点与电源连接后重试。'),warnings};
  }

  /* ── 结果整理 ── */
  const x = r.x;
  const nv = new Float64Array(net.nodeCount);
  for (let i=0;i<net.nodeCount;i++) nv[i] = i===0 ? 0 : x[i-1];

  const elemRes = new Map();
  const mark = (el,o)=>elemRes.set(el.id,o);

  for (const el of res){
    const a=net.pn(el,0), b=net.pn(el,1);
    const v=(a>0?nv[a]:0)-(b>0?nv[b]:0);
    const i=v/el.params.R;
    mark(el,{v,i,p:Math.abs(v*i)});
  }
  const junc = [];
  for (const d of diodes){
    const Rs=d.params.Rs||0;
    const aP=net.pn(d,0), kP=net.pn(d,1);
    const vD=(aP>0?nv[aP]:0)-(kP>0?nv[kP]:0);
    const vj = Rs>0 ? solveJunctionV(models.get(d.id), Rs, vD) : vD;
    const i = models.get(d.id).iv(vj);
    const gd = models.get(d.id).dv(vj);
    const cj = models.get(d.id).cj(vj);
    const st = CL.util.diodeState(d.type, d.params, vj, i);
    mark(d,{v:vD,i,p:Math.abs(vD*i),vj,gd,cj,state:st,model:models.get(d.id)});
    junc.push({elId:d.id, vj, i, gd, cj, rd: gd>0?1/gd:Infinity});
  }
  for (const el of vsrcs){
    const a=net.pn(el,0), b=net.pn(el,1);
    const v=(a>0?nv[a]:0)-(b>0?nv[b]:0);
    const bi = bIdx(el);
    const i = bi>=0 ? x[bi] : 0;        // + → − 流过支路
    const Edc = isVSourceType(el.type)? source(el) : 0;
    const pDel = Edc * (-i);
    mark(el,{v,i,p:-pDel, pDel});
  }
  for (const el of isrcs){
    const a=net.pn(el,0), b=net.pn(el,1);
    const v=(a>0?nv[a]:0)-(b>0?nv[b]:0);
    const i=source(el);
    mark(el,{v,i,p:-i*v,pDel:i*v});
  }
  for (const el of caps){
    const a=net.pn(el,0), b=net.pn(el,1);
    const v=(a>0?nv[a]:0)-(b>0?nv[b]:0);
    mark(el,{v,i:0,p:0,state:{tag:translate('直流开路'),cls:'info'}});
  }
  for (const el of inds){
    const a=net.pn(el,0), b=net.pn(el,1);
    const v=(a>0?nv[a]:0)-(b>0?nv[b]:0);
    const bi = bIdx(el);
    mark(el,{v,i: bi>=0?x[bi]:0, p:0, state:{tag:translate('直流短路'),cls:'info'}});
  }
  for (const el of opamps){
    const c=net.pn(el,2);
    const v=(c>0?nv[c]:0);
    const bi = opIdx(el);
    const i = bi>=0 ? -x[bi] : 0;      // 流出 OUT 进入电路的电流 (Io 以流入运放为正)
    mark(el,{v,i,p:Math.abs(v*i),state:{tag:translate('理想运放 · 线性区'),cls:'info'}});
  }
  for (const el of gsrcs){
    const a=net.pn(el,0), b=net.pn(el,1), c=net.pn(el,2), d=net.pn(el,3);
    const i=(el.params.g||0)*((a>0?nv[a]:0)-(b>0?nv[b]:0));
    const v=(c>0?nv[c]:0)-(d>0?nv[d]:0);
    mark(el,{v,i,p:Math.abs(v*i),state:{tag:translate('受控电流源'),cls:'info'}});
  }
  for (const device of analog.devices) mark(device.el,CL.analog.results(device,x));

  return { ok:true, nv, elemRes, junc, solution:x, iters:r.it, warnings,
           nNode, nInt, intOf, N, models,
           totalDiss: [...elemRes.values()].reduce((s,o)=>s+(o.p>0?o.p:0),0) };

  /* 缩放源版本 (牛顿迭代与 source stepping 共用; scale=1 即正常求解)
     返回复用缓冲 xBuf — 调用方在下次调用前须拷贝走 (nrLoop 用 x.set 拷贝) */
  function buildAndSolveScaled(scale,x){
    for (let i=0;i<N;i++) G[i].fill(0);
    rhs.fill(0);
    for (let i=0;i<nNode+nInt;i++) stG(i,-1,GMIN_N);
    for (const el of res){
      const a=mi(net.pn(el,0)), b=mi(net.pn(el,1));
      if (a<0&&b<0) continue;
      stG(a,b,1/Math.max(el.params.R,1e-12));
    }
    for (const el of vsrcs){
      const a=mi(net.pn(el,0)), b=mi(net.pn(el,1));
      if (a<0&&b<0) continue;
      const E = isVSourceType(el.type)? source(el) : 0;
      stampV(a,b,bIdx(el), E*scale);
    }
    for (const el of isrcs){
      const a=mi(net.pn(el,0)), b=mi(net.pn(el,1));
      if (a<0&&b<0) continue;
      stI(a,b,source(el)*scale);
    }
    for (const el of inds){
      const a=mi(net.pn(el,0)), b=mi(net.pn(el,1));
      if (a<0&&b<0) continue;
      stampV(a,b,bIdx(el),0);
    }
    /* 电容: DC 开路, 不 stamp */
    for (const d of diodes){
      const Rs=d.params.Rs||0;
      const aP=net.pn(d,0), kP=net.pn(d,1);
      if (aP==null&&kP==null) continue;
      const A = Rs>0 ? nNode+intOf.get(d.id)-1 : mi(aP);
      const K = mi(kP);
      const m=models.get(d.id);
      const vj=vjEst.get(d.id);
      const gd=m.dv(vj), g=gd+GMIN_J, Ieq=m.iv(vj)-gd*vj;
      stG(A,K,g); stI(A,K,Ieq);
      if (Rs>0) stG(mi(aP),A,1/Rs);
    }
    /* 理想运放 (nullor stamp): 输出支路电流 Io + 虚短约束 V+−V−=0
       Io 定义为从 OUT 节点流入运放到地的电流 → KCL 行 c: +Io */
    for (const el of opamps){
      const a=mi(net.pn(el,0)), b=mi(net.pn(el,1)), c=mi(net.pn(el,2));
      const k=opIdx(el);
      if (c>=0) G[c][k]+=1;
      if (a>=0) G[k][a]+=1;
      if (b>=0) G[k][b]-=1;
    }
    /* 压控电流源: Iout = gm·(V_IN+ − V_IN−), 从 OUT+ 流出 (G 矩阵直描, 非对称) */
    for (const el of gsrcs){
      const a=mi(net.pn(el,0)), b=mi(net.pn(el,1)), c=mi(net.pn(el,2)), d=mi(net.pn(el,3));
      const gm=el.params.g||0;
      if (c>=0){ if (a>=0) G[c][a]-=gm; if (b>=0) G[c][b]+=gm; }
      if (d>=0){ if (a>=0) G[d][a]+=gm; if (b>=0) G[d][b]-=gm; }
    }
    analogLimited=CL.analog.stamp(analog.devices,x,G,stG,stI,analogHistory);
    /* 拷贝进复用缓冲再求解 (luReal 会行交换, 故不能直接用 G) */
    for (let i=0;i<N;i++) Ascratch[i].set(G[i]);
    rhsScratch.set(rhs);
    return luReal(Ascratch, rhsScratch, N, xBuf);
  }
}

/* ══════════════════════ AC 小信号相量求解 ══════════════════════
   ssElems: smallsig.js 生成的线性化元件 (节点编号与 DC 一致, 含内部节点)  */
function solveAC(nAll, ssElems, freq){
  const w = 2*Math.PI*freq;
  const vsrcs = ssElems.filter(e=>e.kind==='V');
  const opas = ssElems.filter(e=>e.kind==='OPA');
  const N = nAll + vsrcs.length + opas.length;
  const Ar=[], Ai=[], br=new Float64Array(N), bi=new Float64Array(N);
  for (let i=0;i<N;i++){ Ar.push(new Float64Array(N)); Ai.push(new Float64Array(N)); }

  const stG=(a,b,gr,gi)=>{
    if (a>=0){ Ar[a][a]+=gr; Ai[a][a]+=gi; }
    if (b>=0){ Ar[b][b]+=gr; Ai[b][b]+=gi; }
    if (a>=0&&b>=0){ Ar[a][b]-=gr; Ai[a][b]-=gi; Ar[b][a]-=gr; Ai[b][a]-=gi; }
  };
  const stI=(a,b,ir,ii)=>{
    if (a>=0){ br[a]-=ir; bi[a]-=ii; }
    if (b>=0){ br[b]+=ir; bi[b]+=ii; }
  };

  for (let i=0;i<nAll;i++) stG(i,-1,GMIN_N,0);

  for (const e of ssElems){
    const a=e.a>0?e.a-1:-1, b=e.b>0?e.b-1:-1;
    if (a<0&&b<0) continue;
    if (e.kind==='R') stG(a,b,e.g,0);
    else if (e.kind==='C') stG(a,b,0,w*e.c);
    else if (e.kind==='L') { const y = w>0 && e.l>0 ? 1/(w*e.l) : 0; stG(a,b,0,-y); }
    else if (e.kind==='I') stI(a,b,e.iRe,e.iIm);
    else if (e.kind==='V'){
      const k = nAll + vsrcs.indexOf(e);
      if (a>=0){ Ar[a][k]+=1; Ar[k][a]+=1; }
      if (b>=0){ Ar[b][k]-=1; Ar[k][b]-=1; }
      br[k]+=e.vRe; bi[k]+=e.vIm;
    }
    else if (e.kind==='OPA'){
      /* 理想运放: 输出支路电流 + 虚短约束 (与 DC 的 nullor stamp 一致) */
      const c=e.c>0?e.c-1:-1;
      const k = nAll + vsrcs.length + opas.indexOf(e);
      if (c>=0) Ar[c][k]+=1;
      if (a>=0) Ar[k][a]+=1;
      if (b>=0) Ar[k][b]-=1;
    }
    else if (e.kind==='G'||e.kind==='N'){
      /* VCCS: Iout = gm·(Va−Vb) 流出 OUT+ (c), 流入 OUT− (d) */
      const c=e.c>0?e.c-1:-1, d=e.d>0?e.d-1:-1, gm=e.gm||0;
      if (e.kind==='N'){
        if (a>=0){ if(c>=0) Ar[a][c]+=gm; if(d>=0) Ar[a][d]-=gm; }
        if (b>=0){ if(c>=0) Ar[b][c]-=gm; if(d>=0) Ar[b][d]+=gm; }
        continue;
      }
      if (c>=0){ if (a>=0) Ar[c][a]-=gm; if (b>=0) Ar[c][b]+=gm; }
      if (d>=0){ if (a>=0) Ar[d][a]+=gm; if (b>=0) Ar[d][b]-=gm; }
    }
  }
  const r = luComplex(Ar,Ai,br,bi,N);
  if (!r) return null;
  return r;   // xr/xi 按 [节点 | 支路] 排列
}

/* 单频传递函数 H(jω) = Vout/Vin */
function solveTransfer(ss, inNode, outNode, frequency){
  if(!ss||!Number.isInteger(inNode)||inNode<=0||inNode>ss.nAll||!Number.isInteger(outNode)||outNode<0||outNode>ss.nAll
    ||!Number.isFinite(frequency)||frequency<=0) return null;
  const x=solveAC(ss.nAll, ss.ssElems, frequency);
  if(!x) return null;
  const vin={re:x.xr[inNode-1],im:x.xi[inNode-1]};
  const vout={re:outNode>0?x.xr[outNode-1]:0,im:outNode>0?x.xi[outNode-1]:0};
  const den=vin.re*vin.re+vin.im*vin.im;
  if(!(den>1e-30)) return null;
  const re=(vout.re*vin.re+vout.im*vin.im)/den;
  const im=(vout.im*vin.re-vout.re*vin.im)/den;
  const mag=Math.hypot(re,im);
  if(!Number.isFinite(mag)) return null;
  return {mag,dB:mag>1e-14?20*Math.log10(mag):-280,ph:CL.util.deg(Math.atan2(im,re)),vout,re,im};
}

/* 频率扫描 → H(jω) = Vout/Vin */
function acSweep(nAll, ssElems, inNode, outNode, fmin, fmax, pts){
  const f=[], dB=[], ph=[],Href=[],Him=[];
  if (Number.isFinite(fmin)&&Number.isFinite(fmax)&&fmin>0&&fmax>fmin&&Number.isInteger(pts)&&pts>=2&&pts<=1601)
  for (let i=0;i<pts;i++){
    const fr=i===pts-1?fmax:fmin*Math.pow(fmax/fmin,i/(pts-1));
    const h=solveTransfer({nAll,ssElems},inNode,outNode,fr);
    if (!h) continue;
    f.push(fr);
    dB.push(h.dB);
    ph.push(Math.atan2(h.im,h.re));
    Href.push(h.re); Him.push(h.im);
  }
  /* 相位解卷绕 */
  for (let i=1;i<ph.length;i++){
    while (ph[i]-ph[i-1] > Math.PI) ph[i]-=2*Math.PI;
    while (ph[i]-ph[i-1] < -Math.PI) ph[i]+=2*Math.PI;
  }
  return {f,dB,ph:ph.map(CL.util.deg),Href,Him};
}

/* ══════════════════════ 瞬态 (Backward Euler + NR) ══════════════════════ */
function runTransient(circuit, net, dc0, T, cfg){
  /* cfg: {tstop, steps, traces:[{key,label,color,type,ref}]} */
  const { elements } = circuit;
  const warnings = [];
  const nNode = Math.max(0, net.nodeCount-1);

  const res=[], vsrcs=[], isrcs=[], caps=[], inds=[], diodes=[], opamps=[], gsrcs=[];
  for (const el of elements){
    switch(el.type){
      case 'res': case 'voltmeter': res.push(el); break;
      case 'vdc': case 'vac': vsrcs.push(el); break;
      case 'ammeter': vsrcs.push(el); break;
      case 'sw': if (el.params.closed) vsrcs.push(el); break;
      case 'idc': isrcs.push(el); break;
      case 'cap': caps.push(el); break;
      case 'ind': inds.push(el); break;
      case 'opamp': opamps.push(el); break;
      case 'vccs': gsrcs.push(el); break;
      default: if (isDiodeType(el.type)) diodes.push(el);
    }
  }
  let nInt=0; const intOf=new Map();
  for (const d of diodes) if ((d.params.Rs||0)>0){ nInt++; intOf.set(d.id,nInt); }
  const analog=CL.analog.setup(elements,net,T,nNode+nInt);
  if (analog.error) return {ok:false,t:[],traces:new Map(),warnings,fail:analog.error};
  nInt=analog.lastNode-nNode;
  const analogHistory=new Map();
  const deviceById=new Map(analog.devices.map(d=>[d.el.id,d]));

  const N = nNode + nInt + vsrcs.length + opamps.length;
  const mi = i => i>0? i-1 : -1;
  const vIdx = el => nNode+nInt+vsrcs.indexOf(el);
  const opIdx = el => nNode+nInt+vsrcs.length+opamps.indexOf(el);

  const models=new Map();
  for (const d of diodes) models.set(d.id, diodeJunction(d.type,d.params,T));

  /* 状态 */
  const dt = cfg.tstop/cfg.steps;
  const capSt = new Map();   // elId → {v0, q0, nl:bool}
  for (const c of caps) capSt.set(c.id,{v:0,q:0,nl:false});
  for (const d of diodes) if (models.get(d.id).hasCj) capSt.set(d.id,{v:0,q:0,nl:true,cj:models.get(d.id)});
  const indSt = new Map(); for (const l of inds) indSt.set(l.id,0);
  const vjEst = new Map(); for (const d of diodes) vjEst.set(d.id, dc0? (dc0.elemRes.get(d.id)?.vj||0) : 0);

  const G=[], rhs=new Float64Array(N);
  for (let i=0;i<N;i++) G.push(new Float64Array(N));
  /* LU 复用缓冲 (瞬态: 步数×牛顿迭代 次 LU, 消除每步 N×N 分配) */
  const Ascratch=[], rhsScratch=new Float64Array(N), xBuf=new Float64Array(N);
  for (let i=0;i<N;i++) Ascratch.push(new Float64Array(N));
  const stG=(a,b,g)=>{ if(a>=0)G[a][a]+=g; if(b>=0)G[b][b]+=g; if(a>=0&&b>=0){G[a][b]-=g;G[b][a]-=g;} };
  const stI=(a,b,i)=>{ if(a>=0)rhs[a]-=i; if(b>=0)rhs[b]+=i; };
  const stV=(a,b,k,E)=>{ if(a>=0){G[a][k]+=1;G[k][a]+=1;} if(b>=0){G[b][k]-=1;G[k][b]-=1;} rhs[k]+=E; };

  const srcV = (el,t)=> (el.params.dc||0) + (el.params.ac||0)*Math.sin(2*Math.PI*(el.params.freq||1000)*t + (el.params.phase||0)*Math.PI/180);

  /* Bias at t=0 with the same nonlinear solver used by operating point. */
  const sourceChanges=[...vsrcs,...isrcs].some(el=>el.params.ac>0 && Math.abs(Math.sin((el.params.phase||0)*Math.PI/180))>1e-14);
  const initial = !sourceChanges && dc0?.ok ? dc0
    : solveDC(circuit,net,T,{source:el=>srcV(el,0)});
  if (!initial.ok) return {ok:false,t:[],traces:new Map(),dt,warnings:initial.warnings,fail:initial.error};
  const x=new Float64Array(N);
  const nPrefix = nNode+nInt+vsrcs.length;
  x.set(initial.solution.subarray(0,nPrefix));
  x.set(initial.solution.subarray(nPrefix+inds.length),nPrefix);
  const initialV=node=>node>0?x[node-1]:0;
  for (const el of caps){
    const st=capSt.get(el.id);
    st.v=initialV(net.pn(el,0))-initialV(net.pn(el,1));
    st.q=st.v*el.params.C;
  }
  for (const d of diodes){
    const junction=initial.elemRes.get(d.id)?.vj||0;
    vjEst.set(d.id,junction);
    const st=capSt.get(d.id);
    if (st){ st.v=junction; st.q=models.get(d.id).q(junction); }
  }
  for (const [i,el] of inds.entries()) indSt.set(el.id,initial.solution[nPrefix+i]);
  const previous=Float64Array.from(x);
  for (const d of analog.devices) analogHistory.set(d.el.id,CL.analog.bias(d,x).v);

  /* 输出轨迹 */
  const nPts = Math.min(cfg.steps, 4000);
  const stride = Math.max(1, Math.floor(cfg.steps/nPts));
  const ts = [];
  const traceData = new Map();
  for (const tr of cfg.traces) traceData.set(tr.key, []);
  const elById = new Map();               // O(1) 元件查找 (原每采样点 find 扫全表)
  for (const e of elements) elById.set(e.id, e);
  function record(t, xx, stepIdx){
    if (stepIdx % stride !== 0 && stepIdx !== cfg.steps) return;
    ts.push(t);
    const nv = i => i>0? xx[i-1] : 0;
    for (const tr of cfg.traces){
      let val = 0;
      if (tr.type==='node') val = nv(tr.ref);
      else if (tr.type==='elem'){
        const el = elById.get(tr.ref);
        if (el){
          const device=deviceById.get(el.id);
          if (device&&(tr.sub==='v'||tr.sub==='i')) val=CL.analog.results(device,xx,stepIdx?previous:null,dt)[tr.sub];
          else if (tr.sub==='v'){
            if (el.type==='opamp') val = nv(net.pn(el,2));                    // 运放: 输出电压
            else if (el.type==='vccs') val = nv(net.pn(el,2)) - nv(net.pn(el,3)); // VCCS: OUT+ − OUT−
            else val = nv(net.pn(el,0)) - nv(net.pn(el,1));
          }
          else if (tr.sub==='i'){
            if (isDiodeType(el.type)){
              const Rs=el.params.Rs||0;
              const vD = nv(net.pn(el,0)) - nv(net.pn(el,1));
              const vj = Rs>0 ? solveJunctionV(models.get(el.id),Rs,vD) : vD;
              val = models.get(el.id).iv(vj);
            } else if (el.type==='vdc'||el.type==='vac'||el.type==='ammeter') val = xx[vIdx(el)];
            else if (el.type==='sw') val = el.params.closed ? xx[vIdx(el)] : 0;
            else if (el.type==='ind') val = indSt.get(el.id);
            else if (el.type==='res') val = (nv(net.pn(el,0))-nv(net.pn(el,1)))/el.params.R;
            else if (el.type==='opamp') val = -xx[opIdx(el)];   // 流出 OUT 的电流
            else if (el.type==='vccs'){
              const gm=el.params.g||0;
              val = gm*(nv(net.pn(el,0))-nv(net.pn(el,1)));
            }
          }
          else if (tr.sub==='cv'){ const st=capSt.get(el.id); val = st? st.v : 0; }
        }
      }
      traceData.get(tr.key).push(val);
    }
  }

  const factors=diodes.length===0 && analog.devices.length===0 ? [] : null;
  const branch=(el,g=0,st=null)=>({el,a:mi(net.pn(el,0)),b:mi(net.pn(el,1)),g,st});
  const voltages=vsrcs.map(el=>branch(el));
  const currents=isrcs.map(el=>branch(el));
  const capacitors=caps.map(el=>branch(el,el.params.C/dt,capSt.get(el.id)));
  const inductors=inds.map(el=>branch(el,dt/Math.max(el.params.L,1e-15)));
  function stampInputs(t,stampMatrix){
    rhs.fill(0);
    for (let i=0;i<voltages.length;i++){
      const {el,a,b}=voltages[i], k=nNode+nInt+i;
      if (a<0&&b<0) continue;
      if (stampMatrix) stV(a,b,k,srcV(el,t));
      else rhs[k]=srcV(el,t);
    }
    for (const {el,a,b} of currents) stI(a,b,srcV(el,t));
    for (const {a,b,g,st} of capacitors){
      if (stampMatrix) stG(a,b,g);
      stI(a,b,-g*st.v);
    }
    for (const {el,a,b,g} of inductors){
      if (stampMatrix) stG(a,b,g);
      stI(a,b,indSt.get(el.id));
    }
  }

  let fail=null;
  record(0, x, 0);
  for (let step=1; step<=cfg.steps; step++){
    const t = step*dt;
    let conv=false;
    if (factors && step>1){
      stampInputs(t,false);
      solveFactored(factors,rhs,x);
      conv=true;
    }
    for (let it=0; !conv && it<50; it++){
      for (let i=0;i<N;i++) G[i].fill(0);
      for (let i=0;i<nNode+nInt;i++) stG(i,-1,GMIN_N);
      for (const el of res){ const a=mi(net.pn(el,0)),b=mi(net.pn(el,1)); if(a<0&&b<0)continue; stG(a,b,1/Math.max(el.params.R,1e-12)); }
      stampInputs(t,true);
      for (const d of diodes){
        const Rs=d.params.Rs||0, aP=net.pn(d,0), kP=net.pn(d,1);
        if (aP==null&&kP==null) continue;
        const A=Rs>0? nNode+intOf.get(d.id)-1 : mi(aP), K=mi(kP);
        const m=models.get(d.id), vj=vjEst.get(d.id);
        const gd=m.dv(vj), g=gd+GMIN_J, Ieq=m.iv(vj)-gd*vj;
        stG(A,K,g); stI(A,K,Ieq);
        if (Rs>0) stG(mi(aP),A,1/Rs);
        if (m.hasCj){
          const st=capSt.get(d.id);
          const c = m.cj(vj)/dt;
          const iv = (m.q(vj)-st.q)/dt;
          stG(A,K,c);
          stI(A,K, iv - c*vj);
        }
      }
      for (const el of opamps){
        const a=mi(net.pn(el,0)), b=mi(net.pn(el,1)), c=mi(net.pn(el,2));
        const k=opIdx(el);
        if (c>=0) G[c][k]+=1;
        if (a>=0) G[k][a]+=1;
        if (b>=0) G[k][b]-=1;
      }
      for (const el of gsrcs){
        const a=mi(net.pn(el,0)), b=mi(net.pn(el,1)), c=mi(net.pn(el,2)), d=mi(net.pn(el,3));
        const gm=el.params.g||0;
        if (c>=0){ if (a>=0) G[c][a]-=gm; if (b>=0) G[c][b]+=gm; }
        if (d>=0){ if (a>=0) G[d][a]+=gm; if (b>=0) G[d][b]-=gm; }
      }
      const analogLimited=CL.analog.stamp(analog.devices,x,G,stG,stI,analogHistory,previous,dt);
      /* 拷贝进复用缓冲再求解 (luReal 行交换不能直接作用于 G) */
      for (let i=0;i<N;i++) Ascratch[i].set(G[i]);
      rhsScratch.set(rhs);
      const xNew = luReal(Ascratch, rhsScratch, N, xBuf, factors);
      if (!xNew){ fail=translate('奇异矩阵'); break; }
      if (factors){ x.set(xNew); conv=true; break; }
      let dvM=0;
      for (const d of diodes){
        const Rs=d.params.Rs||0, aP=net.pn(d,0), kP=net.pn(d,1);
        let vj;
        if (Rs>0){ const xi=nNode+intOf.get(d.id)-1; vj=xNew[xi]-(kP>0?xNew[mi(kP)]:0); }
        else vj=(aP>0?xNew[mi(aP)]:0)-(kP>0?xNew[mi(kP)]:0);
        const m=models.get(d.id);
        vjEst.set(d.id, pnjlim(vj, vjEst.get(d.id), m.vtn, m.vcrit));
      }
      let analogTol=true;
      for (let i=0;i<N;i++){
        const change=Math.abs(xNew[i]-x[i]);
        dvM=Math.max(dvM,change);
        analogTol &&= change<1e-9+1e-8*Math.abs(xNew[i]);
      }
      x.set(xNew);
      if (!analogLimited && (analog.devices.length?analogTol:dvM < 1e-6+1e-4*absMax(x))){ conv=true; break; }
    }
    if (fail) break;
    if (factors){
      for (let i=0;i<N;i++) if (!Number.isFinite(x[i])){ conv=false; break; }
    }
    if (!conv){ warnings.push(translate('t={t} 处瞬态未收敛，波形截断于此。可尝试减小步长。', {t:fmtT(t)})); break; }
    /* 更新状态 */
    const nv = i => i>0? x[i-1] : 0;
    for (const {el,a,b,st} of capacitors){
      st.v = (a>=0?x[a]:0) - (b>=0?x[b]:0);
      st.q = st.v*el.params.C;
    }
    for (const d of diodes){
      if (!models.get(d.id).hasCj) continue;
      const st=capSt.get(d.id);
      const Rs=d.params.Rs||0;
      const vD = nv(net.pn(d,0)) - nv(net.pn(d,1));
      const vj = Rs>0 ? solveJunctionV(models.get(d.id),Rs,vD) : vD;
      st.v = vj; st.q = models.get(d.id).q(vj);
    }
    for (const {el,a,b,g} of inductors){
      const vInd = (a>=0?x[a]:0) - (b>=0?x[b]:0);
      indSt.set(el.id, indSt.get(el.id) + g*vInd);
    }
    record(t, x, step);
    if (analog.devices.length) previous.set(x);
  }

  return { ok:!fail, t:ts, traces:traceData, dt, warnings, fail };
  function absMax(x){ let m=1e-3; for (let i=0;i<x.length;i++) m=Math.max(m,Math.abs(x[i])); return m; }
  function fmtT(t){ return t<1e-3? (t*1e6).toFixed(1)+'µs' : t<1? (t*1e3).toFixed(2)+'ms' : t.toFixed(2)+'s'; }
}

CL.solver = { solveDC, solveAC, solveTransfer, acSweep, runTransient, luReal, luComplex, pnjlim };
})();
