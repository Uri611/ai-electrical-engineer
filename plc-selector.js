/* AI Electrical Engineer: preliminary local Siemens PLC selector.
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
 function settingsG2(raw={}){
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
 function selectG2(data,requirements,rawSettings={},driveCount=0){
  const config=settingsG2(rawSettings), base=CHANNELS.map(k=>Number(requirements[k]));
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

 const FAMILIES=['G2','G1','S71500'];
 const FAMILY_MODELS={G2:['1212C','1214C'],G1:['1211C','1212C','1214C','1215C','1217C'],S71500:['1511-1 PN','1511C-1 PN','1512C-1 PN','1513-1 PN','1515-2 PN','1516-3 PN/DP','1517-3 PN','1518-3 PN']};
 const familyLabel={G2:'S7-1200 G2',G1:'S7-1200 G1',S71500:'S7-1500'};
 const G1_TYPES={
  '6ES7221-1BF32-0XB0':'input','6ES7221-1BH32-0XB0':'input',
  '6ES7222-1BF32-0XB0':'source','6ES7222-1BH32-0XB0':'source','6ES7223-1BH32-0XB0':'source','6ES7223-1BL32-0XB0':'source','6ES7223-0BD30-0XB0':'source',
  '6ES7222-1HF32-0XB0':'relay','6ES7222-1HH32-0XB0':'relay','6ES7223-1PH32-0XB0':'relay','6ES7223-1PL32-0XB0':'relay',
  '6ES7222-1BD30-0XB0':'pushpull',
  '6ES7231-4HD32-0XB0':'analog','6ES7231-4HF32-0XB0':'analog','6ES7231-5ND32-0XB0':'analog','6ES7232-4HB32-0XB0':'analog','6ES7232-4HD32-0XB0':'analog','6ES7234-4HE32-0XB0':'analog','6ES7231-4HA30-0XB0':'analog','6ES7232-4HA30-0XB0':'analog'
 };
 const SERIAL_REF={G1:{rs232:'6ES7241-1AH32-0XB0',rs485:'6ES7241-1CH32-0XB0'},S71500:{rs232:'6ES7541-1AD01-0AB0',rs485:'6ES7541-1AB01-0AB0'}};
 function settings(raw={}){
  const family=FAMILIES.includes(raw.family)||raw.family==='auto'?raw.family:'G2';
  const base=settingsG2(raw);
  let pref=raw.preferredCpu??'auto';
  if(family!=='auto'&&FAMILY_MODELS[family]?.includes(pref))pref=family+':'+pref;
  if(!FAMILIES.some(f=>FAMILY_MODELS[f].some(m=>pref===f+':'+m)))pref='auto';
  return {...base,family,preferredCpu:pref,aiMode:raw.aiMode==='voltage'?'voltage':'universal',aoMode:raw.aoMode==='current'?'current':'universal',serialType:raw.serialType==='rs232'?'rs232':'rs485'};
 }
 const refFind=(data,ref)=>data.find(p=>p.manufacturer==='Siemens'&&p.ref===ref);
 const outputKind=config=>config.variant==='DC/DC/DC'?'source':'relay';
 const validPower=v=>Number.isFinite(v)&&v>=0;
 const excess=(tot,needed)=>tot.reduce((v,n,i)=>v+n-needed[i],0);
 function candidateBase(family,cpu,items,modules,comms,tot,base,needed,extra){
  return {family,cpu,modules:sumRows(modules),comms:sumRows(comms),capacity:tot,spare:tot.map((v,i)=>v-base[i]),small:FAMILY_MODELS[family].indexOf(cpu.model),excess:excess(tot,needed),signature:items.map(p=>p.ref).join('|'),items:sumRows(items),priceEUR:null,...extra};
 }
 function selectG1(data,base,needed,config,pn){
  if(pn>16)return [];
  const output=outputKind(config);
  const cpus=data.filter(p=>p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1200 G1'&&p.category==='plc'&&FAMILY_MODELS.G1.includes(p.model)&&p.variant===config.variant&&validInt(p.smMax,8)&&validInt(p.frontBoards,1)&&validInt(p.cmMax,3)&&validPower(p.bus5VmA)&&allValid([p.standardDI,p.standardDO,p.aiVoltageOnly,p.aqCurrentOnly])&&p.pnDevicesMax===16);
  const pool=data.filter(p=>p.manufacturer==='Siemens'&&p.generation==='G1'&&p.category==='modul-plc'&&['SM','SB'].includes(p.moduleType)&&validPower(p.bus5VmA)&&allValid(vector(p))&&vector(p).some(v=>v>0)&&(['input','analog',output].includes(G1_TYPES[p.ref])||(G1_TYPES[p.ref]==='pushpull'&&config.pushPull&&output==='source'))).map(p=>({p,vec:vector(p),front:p.moduleType==='SB',bus:p.bus5VmA})).sort((a,b)=>a.p.ref.localeCompare(b.p.ref));
  const cm=refFind(data,SERIAL_REF.G1[config.serialType]);
  if(!cpus.length||!pool.length||(config.serialPorts>0&&(!cm||!validPower(cm.bus5VmA))))return [];
  const candidates=[];
  for(const cpu of cpus){
   const initial=[cpu.standardDI,cpu.standardDO,config.aiMode==='voltage'?cpu.aiVoltageOnly:0,config.aoMode==='current'?cpu.aqCurrentOnly:0];
   const maxSide=cpu.smMax,maxFront=cpu.frontBoards,cmBus=(cm?.bus5VmA??0)*config.serialPorts;
   if(config.serialPorts>cpu.cmMax||cmBus>cpu.bus5VmA)continue;
   const maxPer=xs=>CHANNELS.map((_,i)=>Math.max(0,...xs.map(m=>m.vec[i])));
   const maxSM=maxPer(pool.filter(x=>!x.front)),maxSB=maxPer(pool.filter(x=>x.front));
   if(initial.some((v,i)=>v+maxSide*maxSM[i]+maxFront*maxSB[i]<needed[i]))continue;
   let best=null,chosen=[];
   function visit(start,left,tot,bus,sm,sb){
    if(bus>cpu.bus5VmA||sm>maxSide||sb>maxFront||left>maxSide-sm+maxFront-sb)return;
    if(tot.some((v,i)=>v+(maxSide-sm)*maxSM[i]+(maxFront-sb)*maxSB[i]<needed[i]))return;
    if(covers(tot,needed)){
     if(left!==0)return;
     const modules=chosen.map(m=>m.p),comms=Array.from({length:config.serialPorts},()=>cm);
     const c=candidateBase('G1',cpu,[cpu,...modules,...comms],modules,comms,tot,base,needed,{bus,busMax:cpu.bus5VmA,busUnit:'mA',sm,sb,cm:config.serialPorts,sideUsed:sm,sideMax:maxSide,frontMax:maxFront,maxComm:cpu.cmMax,count:modules.length+config.serialPorts,pnLimit:16,integrated:initial,note:'G1: AI integrades només 0–10 V, AO integrades 1215C/1217C només 0–20 mA. El 1217C no compta els punts diferencials com a E/S ordinàries. Alguns SB analògics requereixen escalat; comprova grups de canals i rangs.'});
     if(!best||rank(c,best,['count','excess','bus','sm'])<0)best=c;
     return;
    }
    if(!left||tot.some((v,i)=>v+left*Math.max(maxSM[i],maxSB[i])<needed[i]))return;
    for(let i=start;i<pool.length;i++){const m=pool[i];if((m.front?sb>=maxFront:sm>=maxSide)||bus+m.bus>cpu.bus5VmA||!m.vec.some((v,j)=>v>0&&tot[j]<needed[j]))continue;
     chosen.push(m);visit(i,left-1,add(tot,m.vec),bus+m.bus,sm+(m.front?0:1),sb+(m.front?1:0));chosen.pop();
    }
   }
   for(let n=0;n<=maxSide+maxFront&&!best;n++)visit(0,n,initial,cmBus,0,0);
   if(best)candidates.push(best);
  }
  return candidates.sort((a,b)=>rank(a,b,['count','small','excess','bus']));
 }
 // Groups only contain ordinary digital or analogue modules. For each
 // number of modules retain the least-power feasible multiset; another
 // multiset with that count and more bus power cannot improve feasibility.
 function groupOptions(pool,target,indices,maxSlots,maxMilliW){
  const needed=indices.map(i=>target[i]);
  if(needed.every(v=>v<=0))return [{count:0,milliW:0,vec:[0,0,0,0],modules:[],extra:0,signature:''}];
  const types=pool.filter(x=>indices.some(i=>x.vec[i]>0));
  const maxEach=indices.map(i=>Math.max(0,...types.map(m=>m.vec[i])));
  if(needed.some((v,i)=>v>maxEach[i]*maxSlots))return [];
  const opts=new Map(),chosen=[];
  const mem=new Map();
  function visit(start,tot,milliW){
   const count=chosen.length,remain=maxSlots-count;
   if(milliW>maxMilliW||indices.some((k,i)=>tot[k]+remain*maxEach[i]<needed[i]))return;
   const key=start+'|'+count+'|'+indices.map((k,i)=>Math.min(tot[k],needed[i])).join(',');
   const over=indices.reduce((v,k,i)=>v+Math.max(0,tot[k]-needed[i]),0);
   const seen=mem.get(key);
   if(seen&&(seen.milliW<milliW||(seen.milliW===milliW&&seen.over<=over)))return;
   mem.set(key,{milliW,over});
   if(indices.every((k,i)=>tot[k]>=needed[i])){
    const signature=chosen.map(m=>m.p.ref).join('|');
    const r={count,milliW,vec:tot,modules:chosen.map(m=>m.p),extra:over,signature};
    const old=opts.get(count);
    if(!old||rank(r,old,['milliW','extra'])<0)opts.set(count,r);
    return;
   }
   if(!remain)return;
   for(let i=start;i<types.length;i++){
    const m=types[i];if(!indices.some((k,j)=>m.vec[k]>0&&tot[k]<needed[j]))continue;
    chosen.push(m);visit(i,add(tot,m.vec),milliW+m.milliW);chosen.pop();
   }
  }
  visit(0,[0,0,0,0],0);
  return [...opts.values()];
 }
 function select1500(data,base,needed,config,pn){
  if(config.variant==='AC/DC/RLY')return [];
  const cpus=data.filter(p=>p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1500'&&p.category==='plc'&&FAMILY_MODELS.S71500.includes(p.model)&&p.failSafeCPU===false&&validPower(p.backplaneInfeedW)&&validInt(p.localSlotsMax,30)&&validInt(p.pnDevicesMaxX1,512)&&allValid([p.di,p.dq,p.aiGeneric,p.aq]));
  const output=outputKind(config);
  const pool=data.filter(p=>p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1500 / ET 200MP'&&p.category==='modul-plc'&&p.moduleType==='SM'&&validPower(p.backplaneW)&&typeof p.frontConnectorIncluded==='boolean'&&allValid(vector(p))&&vector(p).some(v=>v>0)&&['input','analog',output].includes(p.selectorSignal)).map(p=>({p,vec:vector(p),milliW:Math.round(p.backplaneW*1000)})).sort((a,b)=>a.p.ref.localeCompare(b.p.ref));
  const cm=refFind(data,SERIAL_REF.S71500[config.serialType]),ps25=refFind(data,'6ES7505-0KA01-0AB0'),ps60=refFind(data,'6ES7505-0RA00-0AB0'),connector=refFind(data,'6ES7592-1BM00-0XB0');
  if(!cpus.length||!pool.length||(config.serialPorts>0&&(!cm||!validPower(cm.backplaneW))))return [];
  const candidates=[];
  for(const cpu of cpus){
   if(pn>cpu.pnDevicesMaxX1)continue;
   const initial=[cpu.di,output==='source'?cpu.dq:0,cpu.aiGeneric,cpu.aq];
   const gap=needed.map((n,i)=>Math.max(0,n-initial[i]));
   const maxSlot=cpu.localSlotsMax-config.serialPorts;const cmMilli=Math.round((cm?.backplaneW??0)*1000)*config.serialPorts,cpuMilli=Math.round(cpu.backplaneInfeedW*1000);
   if(maxSlot<0||cmMilli>cpuMilli)continue;
   const ds=groupOptions(pool,gap,[0,1],maxSlot,60000),as=groupOptions(pool,gap,[2,3],maxSlot,60000);
   let best=null;
   for(const d of ds)for(const a of as){
    const modules=[...d.modules,...a.modules],ioMilli=d.milliW+a.milliW;
    let ps=null;
    if(ioMilli+cmMilli>cpuMilli){
     // CM(s) immediately after CPU, then the new segment PS followed by all
     // selected I/O. Do not treat 25/60 W as additive in the I/O segment.
     ps=[ps25,ps60].find(p=>p&&validPower(p.backplaneInfeedW)&&Math.round(p.backplaneInfeedW*1000)>=ioMilli);
     if(!ps)continue;
    }
    const slots=modules.length+config.serialPorts+(ps?1:0);
    if(slots>cpu.localSlotsMax)continue;
    const connectors=modules.filter(p=>!p.frontConnectorIncluded).length;
    if(connectors&&!connector)continue;
    const comms=Array.from({length:config.serialPorts},()=>cm),accessories=Array.from({length:connectors},()=>connector);
    const all=[cpu,...comms,...(ps?[ps]:[]),...modules,...accessories];
    const c=candidateBase('S71500',cpu,all,modules,comms,add(initial,add(d.vec,a.vec)),base,needed,{bus:(ioMilli+cmMilli)/1000,busMax:ps?cpu.backplaneInfeedW+ps.backplaneInfeedW:cpu.backplaneInfeedW,busUnit:'W',sm:modules.length,sb:0,cm:config.serialPorts,sideUsed:slots,sideMax:cpu.localSlotsMax,frontMax:0,maxComm:3,count:slots,pnLimit:cpu.pnDevicesMaxX1,integrated:initial,ps,connectors,segmentCPU:ps?cmMilli/1000:(cmMilli+ioMilli)/1000,segmentCPUMax:cpu.backplaneInfeedW,segmentPS:ps?ioMilli/1000:0,segmentPSMax:ps?.backplaneInfeedW??0,note:'SIMATIC Memory Card i carril de muntatge obligatoris: capacitat/llargada pendents. Alimentació exterior 24 V, corrents de càrrega, accessoris de comunicació i projecte TIA pendents de validar. Les CPU C tenen 4 AI U/I més 1 RTD que no s’utilitza aquí; les DO integrades són transistor, no relé.'});
    if(!best||rank(c,best,['count','bus','excess'])<0)best=c;
   }
   if(best)candidates.push(best);
  }
  return candidates.sort((a,b)=>rank(a,b,['count','small','bus','excess']));
 }
 function select(data,requirements,rawSettings={},driveCount=0){
  const config=settings(rawSettings),base=CHANNELS.map(k=>Number(requirements[k]));
  if(!allValid(base)||base.some(v=>v>100000)||!validInt(driveCount,100000)||!validInt(config.pnExtra,100000)||!validInt(config.serialPorts,3))return {error:'Revisa les E/S i les comunicacions (valors enters no negatius; màxim 3 ports sèrie en aquest selector).',candidates:[]};
  const needed=base.map(v=>Math.ceil(v*(100+config.reserve)/100)),pn=driveCount+config.pnExtra;
  const result={base,needed,pn,driveCount,settings:config,candidates:[],selected:null};
  const families=config.family==='auto'?FAMILIES:[config.family];
  const problems=[];
  for(const family of families){
   let rows=[];
   if(family==='G2'){
    const sub=selectG2(data,requirements,{...config,preferredCpu:'auto'},driveCount);
    rows=sub.candidates.map(c=>({...c,family:'G2',pnLimit:31,busUnit:'mA',integrated:vector(c.cpu,true)}));
    if(!rows.length&&sub.error)problems.push('G2: '+sub.error);
   }else if(family==='G1'){
    rows=selectG1(data,base,needed,config,pn);
    if(!rows.length)problems.push(pn>16?'G1: màxim 16 dispositius PROFINET IO.':'G1: cap configuració verificada amb aquests requisits i límits.');
   }else{
    rows=select1500(data,base,needed,config,pn);
    if(!rows.length)problems.push(config.variant==='AC/DC/RLY'?'S7-1500: CPU alimentades a 24 V DC, no AC.':'S7-1500: cap configuració local verificada amb aquests requisits i límits.');
   }
   result.candidates.push(...rows);
  }
  result.problems=problems;
  result.selected=config.preferredCpu==='auto'?result.candidates[0]??null:result.candidates.find(c=>config.preferredCpu===c.family+':'+c.cpu.model)??null;
  if(!result.selected)result.error=result.candidates.length?'La CPU fixada no cobreix les necessitats amb els límits indicats. Pots triar una alternativa.':'Cap combinació de les famílies seleccionades cobreix els requisits amb les dades verificades.';
  return result;
 }
 return {CHANNELS,VALID_VARIANTS,MODELS,FAMILY_MODELS,FAMILIES,familyLabel,LIMIT_PN,defaults,settings,select};
});