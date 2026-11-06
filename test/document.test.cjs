const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const context=vm.createContext({window:{CL:{I18N:{t:x=>x}}},console});
for(const file of ['util.js','document.js','examples.js','netlist.js','solver.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),context);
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
