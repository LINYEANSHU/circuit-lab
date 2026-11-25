/* Portable SPICE deck export. Keep native device cards and inline any
   educational model detail that has a simple equivalent. */
(function(){
'use strict';
const CL=window.CL;
const number=String;
const node=index=>index>0?'n'+index:'0';
const DEFAULT_SWEEP=Object.freeze({fmin:10,fmax:1e7,points:24});

function validSweep({fmin,fmax,points}){
  const ratio=fmax/fmin;
  return Number.isFinite(fmin)&&Number.isFinite(fmax)&&fmin>=1e-3&&fmax<=1e12
    &&ratio>1&&Number.isInteger(points)&&points>=1&&points<=200
    &&Math.ceil(points*Math.log10(ratio))<=1600;
}

function exportDeck(circuit,net,config={}){
  const {kind='op',fmin=DEFAULT_SWEEP.fmin,fmax=DEFAULT_SWEEP.fmax,points=DEFAULT_SWEEP.points,
    inNode,outNode,temperature=300.15}=config;
  if(!['op','ac'].includes(kind)) throw new Error('Unsupported SPICE analysis');
  if(kind==='ac'&&!validSweep({fmin,fmax,points})) throw new Error('Invalid AC sweep');
  if(net.errors.length) throw new Error(net.errors[0].msg);
  if(!circuit.elements.some(el=>el.type!=='gnd')) throw new Error('Circuit is empty');
  const lines=['Circuit Lab'];
  const warnings=[];
  const usedNames=new Set();
  const add=(...tokens)=>lines.push(tokens.join(' '));
  const internal=(prefix,tag)=>prefix+'CL_'+tag;
  const reserve=el=>{
    const prefix=({vccs:'G',sw:'V',ammeter:'V',voltmeter:'R',bjt:'Q',mosfet:'M',jfet:'J',
      opamp:'E',opampFinite:'X',photo:'D',ideal:'B'})[el.type]||CL.util.TYPES[el.type].prefix;
    const raw=String(el.name||el.id).replace(/[^a-z0-9_]/gi,'_');
    const candidate=/^cl_/i.test(raw.slice(1))?prefix+'_'+raw:raw[0]?.toUpperCase()===prefix[0]?raw:prefix+'_'+raw;
    let name=candidate;
    for(let i=2;usedNames.has(name.toUpperCase());i++) name=candidate+'_'+i;
    usedNames.add(name.toUpperCase());
    return name;
  };
  const metaName=n=>(Number.isInteger(n)&&n>=0&&n<net.nodeCount)?node(n):null;
  if (metaName(inNode)) add('* IN:',metaName(inNode));
  if (metaName(outNode)) add('* OUT:',metaName(outNode));
  if (net.autoGround) warnings.push('The circuit has an automatically assigned reference node.');
  if (net.warnings.length) warnings.push('Circuit Lab reports connectivity warnings. Check the circuit before running in SPICE.');
  if (kind==='ac'&&!circuit.elements.some(el=>['vdc','vac','idc'].includes(el.type)&&el.params.ac>0))
    warnings.push('No AC excitation is set on an independent source.');
  for (const [index,el] of circuit.elements.entries()){
    if (el.type==='gnd') continue;
    const p={...CL.util.defaultParams(el.type),...el.params};
    if (CL.analog.isType(el.type)&&!CL.analog.validParams(el.type,p)) throw new Error('Invalid model parameters');
    const name=reserve(el), tag=String(index+1), model=internal('mod',tag);
    const pin=i=>node(net.pn(el,i));
    const [a,b,c,d]=[pin(0),pin(1),pin(2),pin(3)];
    const cap=(key,pos,neg,value)=>{
      if(value>0&&pos!==neg) add(internal('C',key+'_'+tag),pos,neg,number(value));
    };
    switch(el.type){
      case 'res': case 'voltmeter': add(name,a,b,number(p.R)); break;
      case 'cap': add(name,a,b,number(p.C)); break;
      case 'ind': add(name,a,b,number(p.L)); break;
      case 'vdc': case 'vac': case 'idc': {
        const ac=p.ac>0?['AC',number(p.ac),number(p.phase||0)]:[];
        const wave=p.ac>0?[`SIN(${p.dc} ${p.ac} ${p.freq} 0 0 ${p.phase||0})`]:[];
        add(name,a,b,'DC',number(p.dc),...ac,...wave);
        break;
      }
      case 'sw': if(p.closed&&a!==b) add(name,a,b,'0'); break;
      case 'ammeter': if(a!==b) add(name,a,b,'0'); break;
      case 'vccs': add(name,d,c,a,b,number(p.g)); break;
      case 'opamp':
        add(name,c,'0',a,b,'1e9');
        warnings.push('The ideal op-amp is exported as a finite-gain VCVS (1e9 V/V).');
        break;
      case 'opampFinite': {
        const tau=p.a0/(2*Math.PI*p.gbw),width=(p.vhi-p.vlo)*0.01;
        const ramp=x=>`(max(0,(${x})-${width})+pow(min(max(0,(${x})),${width}),2)/${2*width})`;
        add(name,a,b,c,model);
        add('.subckt',model,'plus minus out');
        add('Rin plus minus',number(p.rin));
        add('Eopen raw 0 plus minus',number(p.a0));
        add('Rp raw pole 1');
        add('Cp pole 0',number(tau));
        add('Blimit limited 0 V={',number(p.vlo),'+',ramp(`V(pole)-(${p.vlo-width/2})`),'-',ramp(`V(pole)-(${p.vhi-width/2})`),'}');
        add('Rout limited out',number(p.rout));
        add('.ends',model);
        break;
      }
      case 'bjt':
        add(name,b,a,c,model);
        add('.model',model,p.polarity<0?'PNP':'NPN',`(IS=${p.is} BF=${p.bf} BR=${p.br} VAF=${p.vaf})`);
        cap('BE',a,c,p.cbe);
        cap('BC',a,b,p.cbc);
        break;
      case 'mosfet':
        add(name,b,a,c,c,model,'L=1u W=1u');
        add('.model',model,p.polarity<0?'PMOS':'NMOS',`(LEVEL=1 VTO=${p.polarity*p.vt0} KP=${p.kp} LAMBDA=${p.lambda} IS=1e-30)`);
        cap('GS',a,c,p.cgs);
        cap('GD',a,b,p.cgd);
        cap('DS',b,c,p.cds);
        break;
      case 'jfet':
        add(name,b,a,c,model);
        add('.model',model,p.polarity<0?'PJF':'NJF',`(VTO=${p.vt0} BETA=${p.beta} LAMBDA=${p.lambda} IS=${p.is})`);
        cap('GS',a,c,p.cgs);
        cap('GD',a,b,p.cgd);
        break;
      case 'ideal':
        add(name,a,b,`I={500*(V(${a},${b})+sqrt(V(${a},${b})*V(${a},${b})+1e-12))}`);
        break;
      default: {
        if (!CL.util.isDiodeType(el.type)) throw new Error('Unknown device '+el.type);
        const fields=[`IS=${p.Is}`,`N=${p.n}`,`RS=${p.Rs||0}`,`CJO=${p.cj0||0}`,`VJ=${p.phi0||0.75}`,`M=${p.m??0.5}`];
        if(el.type==='zener'){
          fields.push(`BV=${p.BV}`);
          warnings.push('Zener breakdown uses the SPICE diode curve in place of the Circuit Lab Zz slope.');
        }
        const cathode=el.type==='photo'&&p.Rs>0?`cl_j_${tag}`:a;
        if(cathode!==a){
          fields[2]='RS=0';
          add(internal('R','Series_'+tag),a,cathode,number(p.Rs));
        }
        add(name,cathode,b,model);
        add('.model',model,'D',`(${fields.join(' ')})`);
        if(el.type==='photo') add(internal('I','Photo_'+tag),b,cathode,number(p.Iph));
        break;
      }
    }
  }
  add('.temp',number(+(temperature-273.15).toFixed(5)));
  if(kind==='op') add('.op');
  else add('.ac','dec',points,number(fmin),number(fmax));
  add('.end');
  const unique=[...new Set(warnings)];
  lines.splice(1,0,...unique.map(warning=>'* '+warning));
  return {text:lines.join('\n')+'\n',warnings:unique};
}

CL.spice={DEFAULT_SWEEP,validSweep,exportDeck};
})();
