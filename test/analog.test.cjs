const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const context = vm.createContext({window:{CL:{I18N:{t:x=>x, pick:(_zh,en)=>en}}}});
for (const file of ['util','analog','document','netlist','spice','solver','smallsig','examples']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),context);
}
const CL = context.window.CL;
const T = 300.15;
const near = (actual, expected, tolerance) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${actual} versus ${expected} (±${tolerance})`
);

function fixture(parts) {
  const elements = parts.map(([type,nodes,params],index)=>({
    type, nodes, id:'e'+index, name:'X'+index, x:100*index, y:50, rot:0,
    params:{...CL.util.defaultParams(type), ...params},
  }));
  const circuit = {elements,wires:[]};
  const net = {errors:[], warnings:[], nodeCount:Math.max(...parts.flatMap(p=>p[1]))+1, pn:(el,i)=>el.nodes[i]};
  const dc = () => CL.solver.solveDC(circuit, net, T);
  return {elements,circuit,net,dc};
}

test('common-source MOS stage agrees with square-law bias, derivatives and inverting gain',()=>{
  const f = fixture([
    ['vdc',[1,0],{dc:2,ac:0.01}], ['vdc',[3,0],{dc:10}],
    ['res',[3,2],{R:1000}], ['mosfet',[1,2,0],{vt0:1,kp:0.002,lambda:0.02,cgs:0,cgd:0,cds:0}],
  ]);
  const dc=f.dc();
  assert.equal(dc.ok,true);
  const q=dc.elemRes.get('e3');
  assert.ok(q?.analog);
  const vds=9/1.02;
  near(q.v,vds,1e-6);
  near(q.i,0.001*(1+0.02*vds),1e-8);
  near(q.analog.gm,0.002*(1+0.02*vds),1e-8);
  near(q.analog.ro,50000,0.01);
  const ss=CL.smallsig.linearize(f.circuit,f.net,dc,1000);
  const gain=CL.solver.solveTransfer(ss,1,2,1000);
  near(gain.mag,q.analog.gm/(0.001+1/q.analog.ro),1e-6);
  near(Math.abs(gain.ph),180,1e-6);
  const tiny=1e-5;
  f.elements[0].params.dc+=tiny;
  const plus=f.dc().nv[2];
  f.elements[0].params.dc-=2*tiny;
  const minus=f.dc().nv[2];
  near((plus-minus)/(2*tiny),-gain.mag,1e-6);
});

test('BJT and JFET small-signal gains agree with perturbations at their operating points',()=>{
  for (const [type,bias,params] of [
    ['bjt',0.665,{is:1e-14,bf:100,vaf:100,cbe:0,cbc:0}],
    ['jfet',-1,{vt0:-2,beta:0.0005,lambda:0.02,cgs:0,cgd:0}],
  ]) {
    const f=fixture([
      ['vdc',[1,0],{dc:bias,ac:1}], ['vdc',[3,0],{dc:10}],
      ['res',[3,2],{R:1000}], [type,[1,2,0],params],
    ]);
    const dc=f.dc(), q=dc.elemRes.get('e3');
    assert.ok(q?.analog, type);
    near(q.analog.currents.reduce((a,b)=>a+b,0),0,1e-12);
    assert.ok(q.analog.gm>0 && q.analog.ro>0,type);
    const ss=CL.smallsig.linearize(f.circuit,f.net,dc,1);
    const gain=CL.solver.solveTransfer(ss,1,2,1);
    assert.ok(gain && gain.mag>0.1,type);
    const step=1e-5;
    f.elements[0].params.dc=bias+step;
    const plus=f.dc().nv[2];
    f.elements[0].params.dc=bias-step;
    const minus=f.dc().nv[2];
    near((plus-minus)/(2*step),-gain.mag,1e-5);
  }
});

test('complementary devices mirror currents and node voltages and retain small-signal gain',()=>{
  for (const [type,bias] of [['bjt',0.665],['mosfet',2],['jfet',-1]]) {
    const sweepPolarity=polarity=>{
      const f=fixture([
        ['vdc',[1,0],{dc:bias*polarity,ac:1}], ['vdc',[3,0],{dc:10*polarity}],
        ['res',[3,2],{R:2200}], [type,[1,2,0],{polarity}],
      ]);
      const dc=f.dc();
      assert.equal(dc.ok,true,type);
      const q=dc.elemRes.get('e3');
      const h=CL.solver.solveTransfer(CL.smallsig.linearize(f.circuit,f.net,dc,1000),1,2,1000);
      return {v:q.v,i:q.i,gm:q.analog.gm,ro:q.analog.ro,gain:h.mag};
    };
    const n=sweepPolarity(1),p=sweepPolarity(-1);
    near(n.v,-p.v,1e-8);
    near(n.i,-p.i,1e-10);
    near(n.gm,p.gm,1e-10);
    near(n.ro,p.ro,0.01);
    near(n.gain,p.gain,1e-8);
  }
});

test('nonideal op-amp agrees with its loaded dominant pole and clips beyond its rails',()=>{
  const f=fixture([
    ['vdc',[1,0],{dc:0,ac:1}], ['res',[2,0],{R:1000}],
    ['opampFinite',[1,0,2],{a0:100,gbw:100000,rout:100,vlo:-5,vhi:5}],
  ]);
  const dc=f.dc();
  assert.ok(dc.elemRes.get('e2')?.analog);
  const ss=CL.smallsig.linearize(f.circuit,f.net,dc,1000);
  const gain=CL.solver.solveTransfer(ss,1,2,1000);
  near(gain.mag,100/1.1/Math.SQRT2,1e-7);
  near(gain.ph,-45,1e-7);
  f.elements[0].params.dc=1;
  const clipped=f.dc();
  near(clipped.nv[2],5/1.1,1e-7);
  assert.equal(clipped.elemRes.get('e2').analog.region,'high');
});

test('active transient initialization uses the converged instantaneous bias',()=>{
  const f=fixture([
    ['vac',[1,0],{dc:0.01,ac:0.005,freq:100,phase:90}],
    ['res',[2,0],{R:1000}], ['opampFinite',[1,0,2],{a0:100,gbw:100000,rout:100}],
  ]);
  const cfg={tstop:0.02,steps:800,traces:[{key:'out',type:'node',ref:2}]};
  const result=CL.solver.runTransient(f.circuit,f.net,f.dc(),T,cfg);
  assert.ok(result.ok);
  assert.equal(result.t.length,801);
  near(result.traces.get('out')[0],1.5/1.1,1e-7);
  near(result.traces.get('out').at(-1),1/1.1+0.5/1.1/1.01,0.004);
});

test('linear transient follows the RLC recurrence with two changing sources and a new time base',()=>{
  const f=fixture([
    ['vac',[1,0],{dc:0,ac:2,freq:400}], ['res',[1,2],{R:1000}],
    ['cap',[2,0],{C:1e-7}], ['ind',[2,0],{L:0.1}],
    ['idc',[0,2],{dc:0,ac:0.0003,freq:250}],
  ]);
  const traces=[{key:'out',type:'node',ref:2},{key:'iL',type:'elem',ref:'e3',sub:'i'}];
  for (const steps of [97,600]){
    const result=CL.solver.runTransient(f.circuit,f.net,f.dc(),T,{steps,tstop:0.01,traces});
    assert.ok(result.ok);
    assert.equal(result.t.length,steps+1);
    const gc=1e-7/result.dt, gl=result.dt/0.1;
    let v=0, il=0;
    for (const [i,t] of result.t.entries()){
      const input=0.002*Math.sin(2*Math.PI*400*t)+0.0003*Math.sin(2*Math.PI*250*t);
      v=(input+gc*v-il)/(0.001+gc+gl+1e-13);
      il+=gl*v;
      near(result.traces.get('out')[i],v,1e-11);
      near(result.traces.get('iL')[i],il,1e-13);
    }
  }
});

test('sweep keeps a narrow interval and omits failed or absent input voltage',()=>{
  const source={kind:'V',a:1,b:0,vRe:1,vIm:0};
  const divider=[source,{kind:'R',a:1,b:2,g:0.001},{kind:'R',a:2,b:0,g:0.001}];
  const sweep=CL.solver.acSweep(2,divider,1,2,450,500,9);
  assert.equal(sweep.f[0],450);
  assert.equal(sweep.f.at(-1),500);
  assert.equal(sweep.f.length,9);
  near(sweep.dB[8],20*Math.log10(0.5),1e-7);
  assert.equal(CL.solver.acSweep(2,divider,0,2,450,500,9).f.length,0);
  assert.equal(CL.solver.acSweep(2,divider,1,2,500,450,9).f.length,0);
});

test('workspace migration fills model defaults and validates rails and sweep settings',()=>{
  const circuit={elements:[{type:'opampFinite',id:'u1',name:'U1',x:10,y:10,rot:0,params:{gbw:5e6}}],wires:[]};
  const settings={acSweep:{fmin:20,fmax:1e7,points:24}};
  const parse=()=>CL.documents.parse(CL.documents.serialize({circuit,settings}));
  assert.equal(parse().circuit.elements[0].params.a0,1e5);
  assert.equal(parse().settings.acSweep.points,24);
  circuit.elements[0].params.vhi=-20;
  assert.throws(parse);
  circuit.elements[0].params.vhi=20;
  settings.acSweep.points=500;
  assert.throws(parse);
});

test('analog lab examples round-trip, have useful real gain, and emit SPICE analysis decks',()=>{
  for (const [id,pattern] of [
    ['bjt-amplifier',/\.model \w+ NPN/i], ['mos-amplifier',/\.model \w+ NMOS/i],
    ['jfet-amplifier',/\.model \w+ NJF/i], ['opamp-bandwidth',/\.subckt \w+/i],
  ]) {
    const example=CL.examples.list.find(e=>e.id===id);
    assert.ok(example,id);
    const fresh=example.build();
    const {circuit}=CL.documents.parse(CL.documents.serialize({circuit:fresh}));
    const net=CL.netlist.build(circuit);
    const dc=CL.solver.solveDC(circuit,net,T);
    assert.equal(dc.ok,true,id);
    const find=ref=>net.nodeOfTerm.get(`p:${ref.elemId}:${ref.pinIdx}`);
    const inNode=find(circuit.ins[0]),outNode=find(circuit.outs[0]);
    const gain=CL.solver.solveTransfer(CL.smallsig.linearize(circuit,net,dc,1000),inNode,outNode,1000);
    assert.ok(gain?.mag>0.7,id);
    const {text}=CL.spice.exportDeck(circuit,net,{kind:'ac',fmin:10,fmax:1e6,points:24,inNode,outNode});
    assert.match(text,pattern,id);
    assert.match(text,/\.ac dec 24 10 1000000\n\.end\n$/,id);
    assert.match(text,/\bAC 0\.0+\d/i,id);
  }
});

test('analog labs 17-20 tasks start incomplete and pass when circuit targets are met',()=>{
  const evalTask=(ex,circuit,taskId)=>{
    const net=CL.netlist.build(circuit);
    const dc=CL.solver.solveDC(circuit,net,T);
    assert.equal(dc.ok,true,`${ex.id}:${taskId}`);
    const find=ref=>net.nodeOfTerm.get(`p:${ref.elemId}:${ref.pinIdx}`);
    const st={
      circuit,net,dc,
      ss:CL.smallsig.linearize(circuit,net,dc,1000),
      inNode:find(circuit.ins[0]),
      outNode:find(circuit.outs[0]),
    };
    const task=ex.tasks.find(t=>t.id===taskId);
    return task.check({st,dc,net});
  };
  const cases=[
    ['bjt-amplifier','t1',c=>{ c.elements.find(e=>e.name==='R1').params.R=4700; }],
    ['bjt-amplifier','t2',c=>{ c.elements.find(e=>e.name==='V1').params.dc=0.69; }],
    ['mos-amplifier','t1',c=>{ c.elements.find(e=>e.name==='V1').params.dc=2.5; }],
    ['mos-amplifier','t2',c=>{ c.elements.find(e=>e.name==='V1').params.dc=3.5; }],
    ['jfet-amplifier','t1',c=>{ c.elements.find(e=>e.name==='V1').params.dc=-2.2; }],
    ['jfet-amplifier','t2',c=>{ c.elements.find(e=>e.name==='V1').params.dc=-0.2; }],
    ['opamp-bandwidth','t1',c=>{ c.elements.find(e=>e.name==='R2').params.R=19000; }],
    ['opamp-bandwidth','t2',c=>{ c.elements.find(e=>e.name==='U1').params.gbw=5e6; }],
  ];
  for (const [id,taskId,mutate] of cases){
    const ex=CL.examples.list.find(e=>e.id===id);
    const b=ex.build();
    const circuit={elements:b.elements,wires:b.wires,probes:b.probes,ins:b.ins,outs:b.outs};
    assert.equal(evalTask(ex,circuit,taskId),false,`${id}.${taskId} should start false`);
    mutate(circuit);
    assert.equal(evalTask(ex,circuit,taskId),true,`${id}.${taskId} should pass after tuning`);
  }
});
