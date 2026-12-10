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
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function toUtf8Bytes(str){
  const out=[];
  for(let i=0;i<str.length;i++){
    let cp=str.charCodeAt(i);
    if(cp>=0xD800&&cp<=0xDBFF&&i+1<str.length){
      const lo=str.charCodeAt(++i);
      cp=0x10000+((cp-0xD800)<<10)+(lo-0xDC00);
    }
    if(cp<0x80) out.push(cp);
    else if(cp<0x800) out.push(0xC0|(cp>>6),0x80|(cp&0x3F));
    else if(cp<0x10000) out.push(0xE0|(cp>>12),0x80|((cp>>6)&0x3F),0x80|(cp&0x3F));
    else out.push(0xF0|(cp>>18),0x80|((cp>>12)&0x3F),0x80|((cp>>6)&0x3F),0x80|(cp&0x3F));
  }
  return out;
}
function fromUtf8Bytes(bytes){
  let s='',i=0;
  while(i<bytes.length){
    const b0=bytes[i++];
    if(b0<0x80){ s+=String.fromCharCode(b0); continue; }
    if((b0&0xE0)===0xC0){
      if(i>=bytes.length) throw new Error('UTF-8');
      s+=String.fromCharCode(((b0&0x1F)<<6)|(bytes[i++]&0x3F));
    }else if((b0&0xF0)===0xE0){
      if(i+1>=bytes.length) throw new Error('UTF-8');
      s+=String.fromCharCode(((b0&0x0F)<<12)|((bytes[i++]&0x3F)<<6)|(bytes[i++]&0x3F));
    }else if((b0&0xF8)===0xF0){
      if(i+2>=bytes.length) throw new Error('UTF-8');
      const cp=((b0&0x07)<<18)|((bytes[i++]&0x3F)<<12)|((bytes[i++]&0x3F)<<6)|(bytes[i++]&0x3F);
      const u=cp-0x10000;
      s+=String.fromCharCode(0xD800+(u>>10),0xDC00+(u&0x3FF));
    }else throw new Error('UTF-8');
  }
  return s;
}
function encodeBase64Url(bytes){
  let out='';
  for(let i=0;i<bytes.length;i+=3){
    const a=bytes[i],b=i+1<bytes.length?bytes[i+1]:0,c=i+2<bytes.length?bytes[i+2]:0;
    const n=(a<<16)|(b<<8)|c;
    out+=B64[(n>>18)&63]+B64[(n>>12)&63];
    if(i+1<bytes.length) out+=B64[(n>>6)&63];
    if(i+2<bytes.length) out+=B64[n&63];
  }
  return out;
}
function decodeBase64Url(str){
  const clean=String(str||'').replace(/=+$/,'');
  if(!clean||!/^[A-Za-z0-9\-_]+$/.test(clean)||clean.length%4===1) throw new Error('Base64URL');
  const bytes=[];
  for(let i=0;i<clean.length;i+=4){
    const c0=B64.indexOf(clean[i]),c1=B64.indexOf(clean[i+1]);
    const c2=i+2<clean.length?B64.indexOf(clean[i+2]):-1;
    const c3=i+3<clean.length?B64.indexOf(clean[i+3]):-1;
    bytes.push((c0<<2)|(c1>>4));
    if(c2>=0) bytes.push(((c1&15)<<4)|(c2>>2));
    if(c3>=0) bytes.push(((c2&3)<<6)|c3);
  }
  return bytes;
}
function encodeShare(state){
  return encodeBase64Url(toUtf8Bytes(serialize(state)));
}
function decodeShare(encoded){
  const json=fromUtf8Bytes(decodeBase64Url(encoded));
  parse(json);
  return json;
}
CL.documents={parse,pruneRefs,serialize,encodeShare,decodeShare};
})();
