const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const context=vm.createContext({window:{CL:{I18N:{t:x=>x}}},console});
for(const file of ['util.js','analog.js','document.js','examples.js','netlist.js','solver.js','smallsig.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),context);
const CL=context.window.CL;
test('all built-in experiments survive document validation',()=>{
  for(const example of CL.examples.list){
    const built=example.build();
    const data=CL.documents.parse(JSON.stringify({circuit:{elements:built.elements,wires:built.wires,probes:built.probes,ins:built.ins,outs:built.outs},settings:{T:300.15,f0:1000}}));
    assert.equal(data.circuit.elements.length,built.elements.length,example.id);
    assert.equal(data.circuit.wires.length,built.wires.length,example.id);
  }
});
test('malformed structure, unsupported types and invalid settings are rejected before mutation',()=>{
  for(const data of [null,{circuit:{}},{circuit:{elements:[{type:'unknown'}],wires:[]}},{circuit:{elements:[],wires:[{id:'x',pts:[null,null]}]}},{circuit:{elements:[],wires:[]},settings:{T:-20}},{circuit:{elements:[],wires:[],probes:'bad'}}]){
    assert.throws(()=>CL.documents.parse(JSON.stringify(data)));
  }
});
test('empty documents and legacy missing optional arrays retain editable defaults',()=>{
  const parsed=CL.documents.parse('{"circuit":{"elements":[],"wires":[]}}');
  assert.equal(parsed.circuit.probes.length,0);assert.equal(parsed.circuit.rev,0);
});
test('wire-vertex probes and input/output flags round-trip with valid vertex bounds',()=>{
  const circuit={elements:[],wires:[{id:'wire1',pts:[{x:0,y:0},{x:10,y:0}]}],probes:[{kind:'wv',wireId:'wire1',vi:0}],ins:[{kind:'wv',wireId:'wire1',vi:1}],outs:[{kind:'wv',wireId:'wire1',vi:0}]};
  const parsed=CL.documents.parse(JSON.stringify({circuit}));
  assert.equal(parsed.circuit.probes[0].vi,0);assert.equal(parsed.circuit.ins[0].vi,1);
  for(const vi of [-1,2,0.5]) assert.throws(()=>CL.documents.parse(JSON.stringify({circuit:{...circuit,probes:[{kind:'wv',wireId:'wire1',vi}]}})));
});
test('numeric component parameters reject imported strings and objects',()=>{
  const built=CL.examples.list[0].build();
  const circuit={elements:built.elements,wires:built.wires};
  const resistor=circuit.elements.find(e=>e.type==='res');
  for(const value of ['bad',{},null]){
    resistor.params.R=value;
    assert.throws(()=>CL.documents.parse(JSON.stringify({circuit})));
  }
});
test('DC result labels and convergence errors do not call the numeric temperature as a translator',()=>{
  for(const example of CL.examples.list){
    const built=example.build();
    const circuit={elements:built.elements,wires:built.wires,probes:built.probes,ins:built.ins,outs:built.outs};
    const net=CL.netlist.build(circuit);
    const dc=CL.solver.solveDC(circuit,net,300.15);
    assert.equal(dc.ok,true,example.id);
  }
});
test('workspace saves round-trip the active experiment and settings while accepting older documents',()=>{
  const circuit={elements:[],wires:[]};
  const settings={T:310,f0:400,animCurrent:false};
  const recovered=CL.documents.parse(CL.documents.serialize({circuit,settings,exampleId:'basic'}));
  assert.equal(recovered.exampleId,'basic');
  assert.equal(recovered.settings.f0,400);
  assert.equal(recovered.settings.animCurrent,false);
  assert.equal(CL.documents.parse(JSON.stringify({circuit,settings})).exampleId,undefined);
  assert.equal(CL.documents.parse(JSON.stringify({circuit,exampleId:'removed-example'})).exampleId,undefined);
});
test('deleting an attachment keeps the circuit save valid and retains surviving probes',()=>{
  const circuit=CL.examples.list[0].build();
  const removed=circuit.probes[0].elemId;
  const edited={...circuit,elements:circuit.elements.filter(e=>e.id!==removed)};
  CL.documents.pruneRefs(edited);
  const {circuit:restored}=CL.documents.parse(CL.documents.serialize({circuit:edited}));
  assert.ok(restored.probes.length>0);
  assert.ok(restored.probes.every(ref=>ref.elemId!==removed));
});
test('RC filter challenge requires a working passband, cutoff, and stopband in the AC solver',()=>{
  const example=CL.examples.list.find(ex=>ex.id==='rc-filter');
  assert.ok(example,'RC filter starter circuit is available');
  const circuit=example.build();
  const resistor=circuit.elements.find(e=>e.type==='res');
  const check=()=>{
    const net=CL.netlist.build(circuit);
    const dc=CL.solver.solveDC(circuit,net,300.15);
    assert.ok(dc.ok);
    const refNode=({elemId,pinIdx})=>net.nodeOfTerm.get(`p:${elemId}:${pinIdx}`);
    const st={circuit,net,dc,ss:CL.smallsig.linearize(circuit,net,dc,1000),inNode:refNode(circuit.ins[0]),outNode:refNode(circuit.outs[0])};
    return example.tasks[0].check({st,dc,net});
  };
  assert.equal(check(),false);
  resistor.params.R=3900;
  assert.equal(check(),true);
  resistor.params.R=100000;
  assert.equal(check(),false);
});
test('share URL encoding round-trips circuits with Unicode names and rejects invalid payloads',()=>{
  const built=CL.examples.list[0].build();
  built.elements[0].name='主电源V1';
  const circuit={elements:built.elements,wires:built.wires,probes:built.probes,ins:built.ins,outs:built.outs,rev:3};
  const encoded=CL.documents.encodeShare({circuit,settings:{T:305,f0:2000,showNodeV:true},exampleId:'basic'});
  assert.match(encoded,/^[A-Za-z0-9\-_]+$/);
  const decodedJson=CL.documents.decodeShare(encoded);
  const restored=CL.documents.parse(decodedJson);
  assert.equal(restored.circuit.elements[0].name,'主电源V1');
  assert.equal(restored.settings.showNodeV,true);
  assert.equal(restored.exampleId,'basic');
  for(const bad of ['','***','e30','invalid!@#']) assert.throws(()=>CL.documents.decodeShare(bad));
});
test('example numbering is unique and every built-in lab provides bilingual tasks',()=>{
  const inv=CL.examples.list.find(ex=>ex.id==='invamp');
  const noninv=CL.examples.list.find(ex=>ex.id==='noninvamp');
  assert.ok(inv.name.startsWith('14 · '));
  assert.ok(noninv.name.startsWith('15 · '));
  for(const ex of CL.examples.list){
    assert.ok(Array.isArray(ex.tasks)&&ex.tasks.length>0,ex.id);
    for(const task of ex.tasks){
      assert.equal(typeof task.check,'function',`${ex.id}.${task.id}`);
      assert.ok(task.text&&task.textEn,`${ex.id}.${task.id} bilingual text`);
    }
  }
});
