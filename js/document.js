/* Validate imported documents before the editor replaces its current circuit. */
(function(){
'use strict';
const CL=window.CL;
const REF_KEYS=['probes','ins','outs'];
function validRefs(c){
  const elements=new Map(c.elements.map(e=>[e.id,e]));
  const wires=new Map(c.wires.map(w=>[w.id,w]));
  return ref=>{
    if(ref?.kind==='pin'){
      const e=elements.get(ref.elemId);
      return !!e&&Number.isInteger(ref.pinIdx)&&ref.pinIdx>=0&&ref.pinIdx<CL.util.TYPES[e.type].pins.length;
    }
    if(ref?.kind==='wv'){
      const w=wires.get(ref.wireId);
      return !!w&&Number.isInteger(ref.vi)&&ref.vi>=0&&ref.vi<w.pts.length;
    }
    return false;
  };
}
function pruneRefs(c){
  const valid=validRefs(c);
  for(const key of REF_KEYS) c[key]=c[key].filter(valid);
}
function serialize({circuit, settings, exampleId}){
  return JSON.stringify({version:1,circuit,settings,exampleId});
}
function parse(json){
  const data=JSON.parse(json);
  const c=data&&data.circuit;
  const fail=()=>{throw new Error(CL.I18N.t('格式错误'));};
  if(!c||!Array.isArray(c.elements)||!Array.isArray(c.wires)) fail();
  const ids=new Set();
  const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  for(const e of c.elements){
    if(!e||!Object.hasOwn(CL.util.TYPES,e.type)||typeof e.id!=='string'||!e.id||ids.has(e.id)||!point(e)||!Number.isInteger(e.rot)||e.rot<0||e.rot>3||!e.params||typeof e.params!=='object'||Array.isArray(e.params)) fail();
    if(Object.values(e.params).some(v=>typeof v==='number'&&!Number.isFinite(v))) fail();
    for(const [key,defaultValue] of Object.entries(CL.util.defaultParams(e.type))){
      if(!Object.hasOwn(e.params,key)) e.params[key]=defaultValue;
      else if(typeof defaultValue==='number'&&!Number.isFinite(e.params[key])) fail();
    }
    if(CL.analog.isType(e.type)&&!CL.analog.validParams(e.type,e.params)) fail();
    ids.add(e.id);
  }
  for(const w of c.wires){
    if(!w||typeof w.id!=='string'||!w.id||ids.has(w.id)||!Array.isArray(w.pts)||w.pts.length<2||!w.pts.every(point)) fail();
    ids.add(w.id);
  }
  const valid=validRefs(c);
  for(const key of REF_KEYS){
    if(c[key]!==undefined&&(!Array.isArray(c[key])||!c[key].every(valid))) fail();
  }
  const settings={};
  if(data.settings!==undefined){
    if(!data.settings||typeof data.settings!=='object'||Array.isArray(data.settings)) fail();
    for(const key of ['T','f0']){
      if(data.settings[key]!==undefined){
        if(!Number.isFinite(data.settings[key])||data.settings[key]<=0) fail();
        settings[key]=data.settings[key];
      }
    }
    for(const key of ['showGrid','showNodeV','animCurrent']){
      if(data.settings[key]!==undefined){
        if(typeof data.settings[key]!=='boolean') fail();
        settings[key]=data.settings[key];
      }
    }
    if(data.settings.acSweep!==undefined){
      if(!data.settings.acSweep||!CL.spice.validSweep(data.settings.acSweep)) fail();
      const {fmin,fmax,points}=data.settings.acSweep;
      settings.acSweep={fmin,fmax,points};
    }
  }
  const exampleId=CL.examples?.list.find(ex=>ex.id===data.exampleId)?.id;
  return {circuit:{...c,probes:c.probes||[],ins:c.ins||[],outs:c.outs||[],rev:Number.isFinite(c.rev)?c.rev:0},settings,exampleId};
}
CL.documents={parse,pruneRefs,serialize};
})();
