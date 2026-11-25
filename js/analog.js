/* Educational active-device models. Every branch carries a current and its
   analytic differential conductances, shared by DC, AC and transient. */
(function(){
'use strict';
const CL=window.CL;
const {TYPES,PARAM_DEFS,vt,isTemp,clamp,defaultParams}=CL.util;
const T=CL.I18N.pick;
const transistorPins=(input,output,reference)=>[
  {n:input,x:-30,y:0},{n:output,x:20,y:-30},{n:reference,x:20,y:30},
];
Object.assign(TYPES,{
  bjt:{cat:'active',name:'Bipolar Transistor',zh:'双极晶体管 BJT',prefix:'Q',pins:transistorPins('B','C','E'),bw:60,bh:60},
  mosfet:{cat:'active',name:'MOSFET',zh:'MOS 场效应管',prefix:'M',pins:transistorPins('G','D','S'),bw:60,bh:60},
  jfet:{cat:'active',name:'JFET',zh:'结型场效应管 JFET',prefix:'J',pins:transistorPins('G','D','S'),bw:60,bh:60},
  opampFinite:{...TYPES.opamp,name:'Nonideal Op-Amp',zh:'非理想运放'},
});
const param=(k,label,u,def,min,max,adv=0)=>({k,label,u,def,min,max,adv});
const polarity=param('polarity','极性 Polarity','',1,-1,1);
const capacitance=(k,label,def)=>param(k,label,'F',def,0,1e-3,1);
const lambda=param('lambda','沟道调制 λ Channel modulation','1/V',0.02,0,10);
const is=param('is','饱和电流 Is','A',1e-14,1e-25,1e-3,1);
Object.assign(PARAM_DEFS,{
  bjt:[polarity,param('bf','正向电流增益 BF','',140,0.1,1e5),param('vaf','厄利电压 VAF','V',100,1,1e6),
    is,param('br','反向电流增益 BR','',2,0.01,1e5,1),capacitance('cbe','基射电容 Cbe',20e-12),capacitance('cbc','基集电容 Cbc',4e-12)],
  mosfet:[polarity,param('vt0','阈值幅度 |VTO|','V',1,0.01,100),param('kp','跨导参数 KP','A/V²',0.002,1e-9,100),lambda,
    capacitance('cgs','栅源电容 Cgs',30e-12),capacitance('cgd','栅漏电容 Cgd',10e-12),capacitance('cds','漏源电容 Cds',5e-12)],
  jfet:[polarity,param('vt0','归一化夹断电压 VTO','V',-2,-100,-0.01),param('beta','跨导参数 BETA','A/V²',0.0005,1e-9,100),lambda,
    is,capacitance('cgs','栅源电容 Cgs',5e-12),capacitance('cgd','栅漏电容 Cgd',3e-12)],
  opampFinite:[param('a0','直流开环增益 A₀','',1e5,1,1e9),param('gbw','增益带宽积 GBW','Hz',1e6,0.01,1e12),
    param('vlo','下限电压 Vlow','V',-12,-1000,1000),param('vhi','上限电压 Vhigh','V',12,-1000,1000),
    param('rin','差分输入电阻 Rin','Ω',2e6,1,1e15,1),param('rout','输出电阻 Rout','Ω',50,0.001,1e9,1)],
});

const PRESETS={
  bjt:[
    {name:'NPN 通用',en:'General NPN',p:{}},
    {name:'PNP 通用',en:'General PNP',p:{polarity:-1,bf:120,vaf:75}},
    {name:'NPN 高频',en:'Low-capacitance NPN',p:{bf:90,cbe:3e-12,cbc:0.8e-12}},
  ],
  mosfet:[
    {name:'NMOS 小信号',en:'Small-signal NMOS',p:{}},
    {name:'PMOS 小信号',en:'Small-signal PMOS',p:{polarity:-1,kp:0.0012}},
    {name:'NMOS 高电容',en:'High-capacitance NMOS',p:{vt0:2,kp:0.02,cgs:250e-12,cgd:100e-12}},
  ],
  jfet:[
    {name:'N 沟道 JFET',en:'N-channel JFET',p:{}},
    {name:'P 沟道 JFET',en:'P-channel JFET',p:{polarity:-1,beta:0.0003}},
  ],
  opampFinite:[
    {name:'通用单极点',en:'General-purpose, one pole',p:{}},
    {name:'较高 GBW',en:'Higher GBW',p:{gbw:10e6,rout:20}},
    {name:'低压单电源',en:'Low-voltage single supply',p:{vlo:0,vhi:3.3,gbw:250e3}},
  ],
};
const isType=type=>Object.hasOwn(PRESETS,type);
const modelName=(type,p)=>{
  if(type==='bjt') return p.polarity<0?'PNP':'NPN';
  if(type==='mosfet') return p.polarity<0?'PMOS':'NMOS';
  if(type==='jfet') return p.polarity<0?'P-JFET':'N-JFET';
  return T('单极点运放','One-pole op-amp');
};

function validParams(type,p){
  if (!PARAM_DEFS[type].every(d=>Number.isFinite(p[d.k])&&p[d.k]>=d.min&&p[d.k]<=d.max)) return false;
  if (type==='opampFinite') return p.vhi-p.vlo>=0.001;
  return p.polarity===1 || p.polarity===-1;
}

function setup(elements,net,temp,lastNode){
  const devices=[];
  for (const el of elements){
    if (!isType(el.type)) continue;
    const p={...defaultParams(el.type),...el.params};
    if (!validParams(el.type,p)) return {error:T(
      el.name+' 的模型参数无效，检查极性、范围和输出上下限。',
      el.name+' has invalid model parameters. Check polarity, ranges, and output limits.'
    )};
    const nodes=TYPES[el.type].pins.map((_,i)=>net.pn(el,i)??0);
    if (el.type==='opampFinite') nodes.push(++lastNode);
    devices.push({el,p,nodes,thermal:vt(temp),is:isTemp(p.is||0,temp,1.11,3)});
  }
  return {devices,lastNode};
}

function junction(v,is,thermal){
  // Continue the exponential along its tangent beyond the safe range so
  // overdriven junctions still have a consistent current and derivative.
  const x=v/thermal;
  if (x<=40) return [is*Math.expm1(x),is*Math.exp(x)/thermal];
  const scale=is*Math.exp(40);
  return [scale*(1+x-40)-is,scale/thermal];
}

function railRamp(x,width){
  const limited=clamp(x,0,width);
  return [Math.max(0,x-width)+limited*limited/(2*width),limited/width];
}

function evaluate(d,v){
  const {el,p,thermal,is}=d;
  const [control,output,reference,internal]=v;
  const polarity=p.polarity;
  const dc=[],caps=[];
  const branch=(a,b,i,slopes)=>dc.push({a,b,i,slopes});
  const cap=(a,b,c)=>{ if(c>0) caps.push({a,b,c}); };
  const resistance=(a,b,r)=>branch(a,b,(v[a]-(v[b]??0))/r,[[a,b,1/r]]);
  let region, gain, channelGm, channelGds;
  if (el.type==='opampFinite'){
    const width=(p.vhi-p.vlo)*0.01;
    const [lo,dlo]=railRamp(internal-p.vlo+width/2,width);
    const [hi,dhi]=railRamp(internal-p.vhi+width/2,width);
    const clipped=internal<=p.vlo-width/2?p.vlo:internal>=p.vhi+width/2?p.vhi:p.vlo+lo-hi;
    const slope=dlo-dhi;
    resistance(0,1,p.rin);
    branch(3,-1,internal-p.a0*(control-output),[[3,-1,1],[0,1,-p.a0]]);
    branch(2,-1,(reference-clipped)/p.rout,[[2,-1,1/p.rout],[3,-1,-slope/p.rout]]);
    cap(3,-1,p.a0/(2*Math.PI*p.gbw));
    region=internal<p.vlo+width/2?'low':internal>p.vhi-width/2?'high':'linear';
    gain=p.a0*slope;
  } else if (el.type==='bjt'){
    const vbe=polarity*(control-reference), vbc=polarity*(control-output);
    const [forward,gf]=junction(vbe,is,thermal), [reverse,gr]=junction(vbc,is,thermal);
    const early=Math.max(0.05,1-vbc/p.vaf);
    const earlySlope=early>0.05?-1/p.vaf:0;
    branch(1,2,polarity*early*(forward-reverse),[
      [0,2,early*gf],[0,1,earlySlope*(forward-reverse)-early*gr],
    ]);
    branch(0,2,polarity*forward/p.bf,[[0,2,gf/p.bf]]);
    branch(0,1,polarity*reverse/p.br,[[0,1,gr/p.br]]);
    cap(0,2,p.cbe);
    cap(0,1,p.cbc);
    region=forward>1e-9?(reverse>1e-9?'saturated':'active'):reverse>1e-9?'reverse':'cutoff';
  } else {
    const forward=polarity*(output-reference)>=0;
    const drain=forward?1:2, source=forward?2:1;
    const vds=polarity*(v[drain]-v[source]);
    const overdrive=polarity*(control-v[source])-p.vt0;
    const mos=el.type==='mosfet';
    const kp=mos?p.kp:2*p.beta;
    const modulation=1+p.lambda*vds;
    if (overdrive<=0){
      region='cutoff';
      channelGm=0; channelGds=0;
    } else {
      const isSaturated=vds>=overdrive;
      const channelVoltage=Math.min(vds,overdrive);
      const ideal=kp*channelVoltage*(overdrive-channelVoltage/2);
      channelGm=kp*channelVoltage*modulation;
      channelGds=ideal*p.lambda+(isSaturated?0:kp*(overdrive-vds)*modulation);
      branch(drain,source,polarity*ideal*modulation,[[0,source,channelGm],[drain,source,channelGds]]);
      region=isSaturated?'saturated':'ohmic';
    }
    if (mos) cap(1,2,p.cds);
    else {
      for (const contact of [1,2]){
        const [i,g]=junction(polarity*(control-v[contact]),is,thermal);
        branch(0,contact,polarity*i,[[0,contact,g]]);
      }
    }
    cap(0,2,p.cgs);
    cap(0,1,p.cgd);
  }
  return {v,dc,caps,region,gain,channelGm,channelGds};
}

const voltage=(x,node)=>node>0?x[node-1]:0;
function bias(d,x,history){
  const v=d.nodes.map(node=>voltage(x,node));
  if (!history || (d.el.type!=='bjt' && d.el.type!=='jfet')) return {v,limited:false};
  const old=history.get(d.el.id)||[0,0,0];
  let limited=false;
  for (const i of [1,2]){
    const next=d.p.polarity*(v[0]-v[i]);
    const prev=d.p.polarity*(old[0]-old[i]);
    if (next>0.45 && next>prev+0.12){
      v[i]=v[0]-d.p.polarity*(prev+0.12);
      limited=true;
    }
  }
  history.set(d.el.id,v);
  return {v,limited};
}

function stamp(devices,x,matrix,stG,stI,history,previous,dt){
  let limited=false;
  for (const d of devices){
    const point=bias(d,x,history);
    limited ||= point.limited;
    const r=evaluate(d,point.v);
    const mi=i=>(d.nodes[i]||0)-1;
    for (const {a,b,i,slopes} of r.dc){
      let offset=i;
      const rowA=mi(a),rowB=mi(b);
      for (const [p,q,g] of slopes){
        const colP=mi(p),colQ=mi(q);
        if (rowA>=0){
          if (colP>=0) matrix[rowA][colP]+=g;
          if (colQ>=0) matrix[rowA][colQ]-=g;
        }
        if (rowB>=0){
          if (colP>=0) matrix[rowB][colP]-=g;
          if (colQ>=0) matrix[rowB][colQ]+=g;
        }
        offset-=g*((r.v[p]??0)-(r.v[q]??0));
      }
      stI(rowA,rowB,offset);
    }
    if (previous){
      for (const {a,b,c} of r.caps){
        const prev=voltage(previous,d.nodes[a])-voltage(previous,d.nodes[b]);
        stG(mi(a),mi(b),c/dt);
        stI(mi(a),mi(b),-c/dt*prev);
      }
    }
  }
  return limited;
}

function results(d,x,previous,dt){
  const r=evaluate(d,bias(d,x).v);
  const currents=[0,0,0];
  const opamp=d.el.type==='opampFinite';
  let gm=0,gds=0,gpi=0;
  for (const {a,b,i,slopes} of r.dc){
    if(a>=0&&a<3) currents[a]+=i;
    if(b>=0&&b<3) currents[b]-=i;
    for (const [j,k,g] of slopes){
      const sign=(a===1?1:0)-(b===1?1:0);
      gm+=g*sign*((j===0?1:0)-(k===0?1:0));
      gds+=g*sign*((j===1?1:0)-(k===1?1:0));
      if (a===0&&b===2&&j===0&&k===2) gpi+=g;
    }
  }
  if (previous){
    for (const {a,b,c} of r.caps){
      const v0=voltage(previous,d.nodes[a])-voltage(previous,d.nodes[b]);
      const i=c*(r.v[a]-(r.v[b]??0)-v0)/dt;
      if (a>=0&&a<3) currents[a]+=i;
      if (b>=0&&b<3) currents[b]-=i;
    }
  }
  const v=opamp?r.v[2]:r.v[1]-r.v[2];
  const i=opamp?-currents[2]:currents[1];
  const p=r.v.slice(0,3).reduce((sum,value,k)=>sum+value*currents[k],0);
  const ro=opamp?d.p.rout:gds>0?1/gds:Infinity;
  return {v,i,p,analog:{
    ...r,device:d,nodes:d.nodes,currents,gm:opamp?null:gm,ro,
    rpi:gpi>0?1/gpi:Infinity,
  }};
}

CL.analog={isType,PRESETS,modelName,validParams,setup,bias,stamp,results};
})();
