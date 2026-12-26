/* AI Electrical Engineer: preliminary local S7-1200 G2 selector.
 * Hardware counts, current and article numbers are read from the catalogue.
 * Does not replace TIA Portal hardware validation or electrical design. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AEEPlc=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const CHANNELS=['DI','DO','AI','AO'];
 const VALID_VARIANTS=['DC/DC/DC','DC/DC/RLY','AC/DC/RLY'];
 const MODELS=['1212C','1214C'];
 const LIMIT_PN=31;
 const REF_CM='6ES7241-1EA50-0XB0';
 // Only ordinary 24V DI, requested output technology, and generic U/I analog.
 // Push-pull board outputs are only included by explicit opt-in.
 const digital={
  '6ES7221-1BH50-0XB0':'input','6ES7221-3BF50-0XB0':'input',
  '6ES7222-5BH50-0XB0':'source','6ES7223-5BH50-0XB0':'source','6ES7223-5BL50-0XB0':'source',
  '6ES7222-5HH50-0XB0':'relay','6ES7223-5PH50-0XB0':'relay','6ES7223-5PL50-0XB0':'relay',
  '6ES7222-5BF50-0XB0':'pushpull','6ES7223-7BF50-0XB0':'pushpull'
 };
 const analog=new Set(['6ES7231-4HF50-0XB0','6ES7232-4HF50-0XB0','6ES7233-4HF50-0XB0','6ES7231-4HD50-0XB0','6ES7232-4HD50-0XB0','6ES7233-4HD50-0XB0']);
 const defaults={variant:'DC/DC/DC',preferredCpu:'auto',reserve:0,pnExtra:0,serialPorts:0,pushPull:false};
 const validInt=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 function settings(raw={}){
  const s={...defaults,...raw};
  return {variant:VALID_VARIANTS.includes(s.variant)?s.variant:defaults.variant,
   preferredCpu:MODELS.includes(s.preferredCpu)?s.preferredCpu:'auto',
   reserve:[0,10,20,30].includes(Number(s.reserve))?Number(s.reserve):0,
   pnExtra:Number(s.pnExtra),serialPorts:Number(s.serialPorts),pushPull:s.pushPull===true};
 }
 const add=(a,b)=>a.map((v,i)=>v+b[i]);
 const covers=(a,r)=>a.every((v,i)=>v>=r[i]);
 const allValid=a=>a.every(v=>Number.isInteger(v)&&v>=0);
 function vector(p,isCPU=false){return [p.di,p.dq,isCPU?p.ai:p.aiGeneric,p.aq]}
 function rank(a,b,fields){for(const key of fields){const d=a[key]-b[key];if(d)return d}return a.signature.localeCompare(b.signature)}
 function sumRows(rows){const counts=new Map();for(const r of rows){const old=counts.get(r.ref);counts.set(r.ref,{product:r,qty:(old?.qty??0)+1})}return [...counts.values()]}
 function select(data,requirements,rawSettings={},driveCount=0){
  const config=settings(rawSettings), base=CHANNELS.map(k=>Number(requirements[k]));
  if(!allValid(base)||base.some(v=>v>100000)||!validInt(driveCount,100000)||!validInt(config.pnExtra,100000)||!validInt(config.serialPorts,3))return {error:'Revisa les E/S i les comunicacions (valors enters no negatius; màxim 3 CM).',candidates:[]};
  const needed=base.map(v=>Math.ceil(v*(100+config.reserve)/100));
  const pn=driveCount+config.pnExtra;
  const result={base,needed,pn,driveCount,settings:config,candidates:[],selected:null};
  if(pn>LIMIT_PN)return {...result,error:'Se supera el màxim de 31 dispositius PROFINET IO de la CPU S7-1200 G2. Cal estudiar una altra arquitectura.'};
  const cpuRows=data.filter(p=>p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1200 G2'&&p.category==='plc'&&MODELS.includes(p.model)&&p.variant===config.variant&&p.failSafeCPU===false&&allValid(vector(p,true))&&validInt(p.expansionMax,10)&&validInt(p.frontBoards,2)&&validInt(p.cmCpMax,3)&&Number.isFinite(p.bus5VmA)&&p.bus5VmA>0);
  const output=config.variant==='DC/DC/DC'?'source':'relay';
  const pool=data.filter(p=>{
   if(p.manufacturer!=='Siemens'||p.generation!=='G2'||p.category!=='modul-plc'||!['SM','SB'].includes(p.moduleType)||!Number.isFinite(p.bus5VmA)||p.bus5VmA<0||!allValid(vector(p))||vector(p).every(v=>v===0))return false;
   const kind=digital[p.ref];
   return analog.has(p.ref)||kind==='input'||kind===output||(kind==='pushpull'&&output==='source'&&config.pushPull);
  }).map(p=>({p,vec:vector(p),front:p.moduleType==='SB',bus:p.bus5VmA})).sort((a,b)=>a.p.ref.localeCompare(b.p.ref));
  const cm=data.find(p=>p.ref===REF_CM&&p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1200 G2'&&p.category==='accessori-plc'&&Number.isFinite(p.bus5VmA)&&p.bus5VmA>=0);
  if(!cpuRows.length||!pool.length||(config.serialPorts>0&&!cm))return {...result,error:'Dades de CPU, E/S o CM incompletes. No es pot fer una proposta fiable.'};
  for(const cpu of cpuRows){
   const initial=vector(cpu,true), maxSide=cpu.expansionMax-config.serialPorts, maxFront=cpu.frontBoards, cmBus=(cm?.bus5VmA??0)*config.serialPorts;
   if(maxSide<0||config.serialPorts>cpu.cmCpMax||cmBus>cpu.bus5VmA)continue;
   const side=pool.filter(x=>!x.front), front=pool.filter(x=>x.front);
   const maxPer=list=>CHANNELS.map((_,i)=>Math.max(0,...list.map(m=>m.vec[i])));
   const maxSM=maxPer(side),maxSB=maxPer(front);
   if(initial.some((v,i)=>v+maxSide*maxSM[i]+maxFront*maxSB[i]<needed[i]))continue;
   let best=null,chosen=[];
   function visit(start,left,tot,bus,sm,sb){
    if(bus>cpu.bus5VmA||sm>maxSide||sb>maxFront||left>maxSide-sm+maxFront-sb)return;
    if(tot.some((v,i)=>v+(maxSide-sm)*maxSM[i]+(maxFront-sb)*maxSB[i]<needed[i]))return;
    if(covers(tot,needed)){
     if(left!==0)return;
     const modules=chosen.map(m=>m.p);
     const comms=Array.from({length:config.serialPorts},()=>cm);
     const all=[cpu,...modules,...comms];
     const signature=all.map(p=>p.ref).join('|');
     const c={cpu,modules:sumRows(modules),comms:sumRows(comms),capacity:tot,spare:tot.map((v,i)=>v-base[i]),bus,busMax:cpu.bus5VmA,sm,sb,cm:config.serialPorts,sideUsed:sm+config.serialPorts,sideMax:cpu.expansionMax,frontMax:maxFront,maxComm:cpu.cmCpMax,count:modules.length+config.serialPorts,excess:tot.reduce((v,n,i)=>v+n-needed[i],0),small:MODELS.indexOf(cpu.model),signature,items:sumRows(all),priceEUR:null};
     if(!best||rank(c,best,['count','excess','bus','sm'])<0)best=c;
     return;
    }
    if(!left)return;
    // The following channel-wise bound is deliberately optimistic, so it
    // can reject impossible branches but cannot discard a valid optimum.
    if(tot.some((v,i)=>v+left*Math.max(maxSM[i],maxSB[i])<needed[i]))return;
    for(let i=start;i<pool.length;i++){
     const m=pool[i];
     if((m.front?sb>=maxFront:sm>=maxSide)||bus+m.bus>cpu.bus5VmA)continue;
     if(!m.vec.some((v,j)=>v>0&&tot[j]<needed[j]))continue;
     chosen.push(m);visit(i,left-1,add(tot,m.vec),bus+m.bus,sm+(m.front?0:1),sb+(m.front?1:0));chosen.pop();
    }
   }
   for(let n=0;n<=maxSide+maxFront&&!best;n++)visit(0,n,initial,cmBus,0,0);
   if(best)result.candidates.push(best);
  }
  result.candidates.sort((a,b)=>rank(a,b,['count','small','excess','bus']));
  result.selected=config.preferredCpu==='auto'?result.candidates[0]??null:result.candidates.find(c=>c.cpu.model===config.preferredCpu)??null;
  if(!result.selected)result.error=result.candidates.length?'La CPU fixada no cobreix les necessitats amb els límits indicats. Pots triar una alternativa.':'Cap combinació de S7-1200 G2 estàndard cobreix les necessitats i límits de bus, ranures i comunicació.';
  return result;
 }
 return {CHANNELS,VALID_VARIANTS,MODELS,LIMIT_PN,defaults,settings,select};
});