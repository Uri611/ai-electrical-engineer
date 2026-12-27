/* Omron local PLC selector, source-verified bounded subset.
 * CP2E: Omron W613 §2-3, §2-4 (power budget), official lineup/specifications.
 * NX1P2: Omron P116, W578 and NX digital/analog module specs.
 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AEEPlcOmron=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const families=['CP2E','NX1P2'];
const catalogFiles=[['omron-cp2e-nx-cpu.json',58],['omron-nx-io.json',73],['omron-plc-selector-accessoris.json',24]];
const keys=['DI','DO','AI','AO'];
const CP_CPU={
 'CP2E-E14DR-A':[8,6,60,40,'AC/DC/RLY'],'CP2E-E20DR-A':[12,8,80,60,'AC/DC/RLY'],
 'CP2E-E30DR-A':[18,12,120,70,'AC/DC/RLY'],'CP2E-E40DR-A':[24,16,130,90,'AC/DC/RLY'],'CP2E-E60DR-A':[36,24,160,130,'AC/DC/RLY'],
 'CP2E-S30DR-A':[18,12,120,70,'AC/DC/RLY'],'CP2E-S40DR-A':[24,16,130,90,'AC/DC/RLY'],'CP2E-S60DR-A':[36,24,160,130,'AC/DC/RLY'],
 'CP2E-S30DT1-D':[18,12,280,20,'DC/DC/DC'],'CP2E-S40DT1-D':[24,16,340,20,'DC/DC/DC'],'CP2E-S60DT1-D':[36,24,480,20,'DC/DC/DC'],
 'CP2E-N14DR-A':[8,6,150,50,'AC/DC/RLY'],'CP2E-N14DR-D':[8,6,150,50,'DC/DC/RLY'],'CP2E-N14DT1-D':[8,6,220,20,'DC/DC/DC'],
 'CP2E-N20DR-A':[12,8,170,60,'AC/DC/RLY'],'CP2E-N20DR-D':[12,8,170,60,'DC/DC/RLY'],'CP2E-N20DT1-D':[12,8,260,20,'DC/DC/DC'],
 'CP2E-N30DR-A':[18,12,410,70,'AC/DC/RLY'],'CP2E-N30DR-D':[18,12,370,70,'DC/DC/RLY'],'CP2E-N30DT1-D':[18,12,510,30,'DC/DC/DC'],
 'CP2E-N40DR-A':[24,16,390,90,'AC/DC/RLY'],'CP2E-N40DR-D':[24,16,390,90,'DC/DC/RLY'],'CP2E-N40DT1-D':[24,16,590,30,'DC/DC/DC'],
 'CP2E-N60DR-A':[36,24,440,130,'AC/DC/RLY'],'CP2E-N60DR-D':[36,24,410,130,'DC/DC/RLY'],'CP2E-N60DT1-D':[36,24,710,30,'DC/DC/DC']
};
const NX_CPU={'NX1P2-9024DT1':[14,10,1],'NX1P2-1040DT1':[24,16,2],'NX1P2-1140DT1':[24,16,2]};
const cpuOptions=[...Object.keys(CP_CPU).map(ref=>({family:'CP2E',ref,label:ref})),...Object.keys(NX_CPU).map(ref=>({family:'NX1P2',ref,label:ref}))];
const CP_MODULES={
 'CP1W-8ED':[8,0,0,0,18,0,'any'],
 'CP1W-8ER':[0,8,0,0,26,44,'relay'],'CP1W-8ET1':[0,8,0,0,75,0,'PNP'],
 'CP1W-16ER':[0,16,0,0,42,90,'relay'],'CP1W-16ET1':[0,16,0,0,76,0,'PNP'],
 'CP1W-20EDR1':[12,8,0,0,103,44,'relay'],'CP1W-20EDT1':[12,8,0,0,130,0,'PNP'],
 'CP1W-40EDR':[24,16,0,0,80,90,'relay'],'CP1W-40EDT1':[24,16,0,0,160,0,'PNP'],
 'CP1W-AD041':[0,0,4,0,100,90,'any'],'CP1W-AD042':[0,0,4,0,100,50,'any'],
 'CP1W-DA021':[0,0,0,2,40,95,'any'],'CP1W-DA041':[0,0,0,4,80,124,'any'],'CP1W-DA042':[0,0,0,4,70,160,'any'],
 'CP1W-MAD11':[0,0,2,1,83,110,'any'],'CP1W-MAD42':[0,0,4,2,120,120,'any'],'CP1W-MAD44':[0,0,4,4,120,170,'any']
};
const CP_SERIAL={'CP1W-CIF01':[1,40,'rs232'],'CP1W-CIF12-V1':[1,40,'rs485'],'CP2W-CIFD1':[2,40,'rs232'],'CP2W-CIFD3':[2,80,'rs485']};
// Bus power values are the upper limits with direct CPU attachment (not coupler figures).
// Digital refs use independent field supply and screw terminals, avoiding MIL cabling and unverified field current.
// Analog differential inputs need no NX-PF; analog outputs need NX-PF0630 before the outputs.
const NX_MODULES={
 'NX-ID5142-1':[16,0,0,0,.85,'any',false],
 'NX-OD5256-1':[0,16,0,0,.95,'any',false],
 'NX-AD3604':[0,0,4,0,1.35,'voltage',false],
 'NX-AD3204':[0,0,4,0,1.25,'current',false],
 'NX-DA3603':[0,0,0,4,1.35,'voltage',true],
 'NX-DA3203':[0,0,0,4,2.1,'current',true]
};
const sum=a=>a.reduce((x,y)=>x+y,0);
const validInt=n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const fits=(cap,need)=>cap.every((x,i)=>x>=need[i]);
const remaining=(a,b)=>a.map((v,i)=>v-b[i]);
const asQty=(rows)=>{const a=[];for(const p of rows){let x=a.find(x=>x.product.ref===p.ref);if(x)x.qty++;else a.push({product:p,qty:1})}return a};
const eqCap=(p,x)=>p.di===x[0]&&p.dq===x[1]&&(p.aiGeneric??p.ai)===x[2]&&p.aq===x[3];
function cpuProduct(p,info,family){return p&&p.category==='plc'&&p.manufacturer==='Omron'&&p.family==='SYSMAC '+family&&eqCap(p,[info[0],info[1],0,0])}
function evaluateCPBoard(cpu,size,num,serialType,byRef){
 let series=cpu.ref[5];
 if(!num)return {rows:[],draw:0,portCount:0};
 if(series==='E'||series==='S'){
  if(num===1&&(serialType==='rs232'||series==='S'&&serialType==='rs485'))return {rows:[],draw:0,portCount:1};
  return null;
 }
 if(series!=='N')return null;
 const nSlots=size<=20?1:2;
 if(num>nSlots+1)return null;
 const single=serialType==='rs232'?'CP1W-CIF01':'CP1W-CIF12-V1';
 const dual=serialType==='rs232'?'CP2W-CIFD1':'CP2W-CIFD3';
 const desired=num===1?[single]:num===2?[dual]:[dual,single];
 let rows=desired.map(r=>byRef.get(r));
 if(rows.some((p,i)=>!p||p.category!=='accessori-plc'||p.serialType!==serialType||p.serialPorts!==CP_SERIAL[desired[i]][0]||p.bus5VmA!==CP_SERIAL[desired[i]][1]||p.bus24VmA!==0))return null;
 return {rows,draw:sum(rows.map(p=>p.bus5VmA)),portCount:num};
}
function cpCandidate(cpu,need,byRef,s,network){
 const info=CP_CPU[cpu.ref];
 if(!info||!cpuProduct(cpu,info,'CP2E')||s.variant!==info[4]||network.total>0)return null;
 const [di,dq,own5,own24]=info;
 const size=di+dq,integrated=[di,dq,0,0],max=size<=20?0:3;
 const serial=evaluateCPBoard(cpu,size,s.serialPorts,s.serialType,byRef);if(!serial)return null;
 const variant=s.variant==='DC/DC/DC'?'PNP':'relay', mods=[];
 for(const [ref,q] of Object.entries(CP_MODULES)){const p=byRef.get(ref);if(p&&p.category==='modul-plc'&&p.family==='SYSMAC CP1W'&&eqCap(p,q)&&p.bus5VmA===q[4]&&p.bus24VmA===q[5]&&(q[6]==='any'||q[6]===variant))mods.push({p,q})}
 const feasible=(a,b)=>a<=1200&&b<=700&&5*a+24*b<=18500;
 let best=null;
 function dfs(start,cap,rows,a,b){
  if(max>0&&!feasible(a,b))return;
  if(fits(cap,need)){
   const score=[rows.length,sum(remaining(cap,need)),5*a+24*b,rows.map(x=>x.ref).join('|')];
   if(!best||cmp(score,best.score)<0)best={rows:rows.slice(),cap,a,b,score};
   return;
  }
  if(rows.length>=max||best&&rows.length>=best.rows.length)return;
  for(let i=start;i<mods.length;i++){const {p,q}=mods[i];if(!q.slice(0,4).some((n,j)=>n>0&&cap[j]<need[j]))continue;dfs(i,add(cap,q.slice(0,4)),[...rows,p],a+q[4],b+q[5])}
 }
 dfs(0,integrated,[],own5+serial.draw,own24);
 if(!best)return null;
 const notes=[
  cpu.ref.includes('-N')?'Ethernet FINS/socket; no EtherNet/IP scanner ni PROFINET.':'Sense Ethernet natiu; RS-232C i, en sèrie S, RS-485.',
  'Expansions locals CP1W: '+best.rows.length+'/'+max+'; '+(max===0?'aquest format no admet expansió.':'bus intern incl. CPU i targetes: '+best.a+'/1200 mA (5 V), '+best.b+'/700 mA (24 V), '+((5*best.a+24*best.b)/1000).toFixed(2)+'/18,5 W.'),
  'Ports sèrie pressupostats: '+serial.portCount+'. Cal validar protocol, cables i slots de les plaques.',
  'Alimenta sensors i càrregues externament; no es pressuposa corrent disponible de la sortida auxiliar del PLC. Verifica temperatura, corrents per canal/grup i règim de treball.',
  'Només DI 24 V, DO estàndard i analògic U/I configurable per canal segons manual. No es dimensionen sortides ràpides, seguretat ni llicències.'];
 if(s.variant==='AC/DC/RLY'&&best.rows.length)notes.push('Muntatge AC: deixa espai d’uns 10 mm entre CPU i primera ampliació (o limitació de temperatura indicada al W613).');
 return {family:'CP2E',cpu,items:asQty([cpu,...best.rows,...serial.rows]),integrated,capacity:best.cap,spare:remaining(best.cap,need),count:best.rows.length+serial.rows.length,notes,localSlotsUsed:best.rows.length,localSlotsMax:max,boardSlotsUsed:serial.rows.length,bus5VmA:best.a,bus24VmA:best.b,busW:(5*best.a+24*best.b)/1000};
}
function nxCandidate(cpu,need,byRef,s,network){
 const info=NX_CPU[cpu.ref];
 if(!info||!cpuProduct(cpu,info,'NX1P2')||s.variant!=='DC/DC/DC'||s.serialPorts>info[2]||network.total*2>32)return null;
 if(need[2]>0&&!['voltage','current'].includes(s.aiMode)||need[3]>0&&!['voltage','current'].includes(s.aoMode))return null;
 const integrated=[info[0],info[1],0,0],rows=[],boards=[];
 let cap=integrated.slice(),watts=0;
 const refFor=['NX-ID5142-1','NX-OD5256-1',s.aiMode==='voltage'?'NX-AD3604':'NX-AD3204',s.aoMode==='voltage'?'NX-DA3603':'NX-DA3203'];
 for(let i=0;i<4;i++){let missing=Math.max(0,need[i]-cap[i]);if(!missing)continue;
  const ref=refFor[i],meta=NX_MODULES[ref],p=byRef.get(ref);
  if(!p||p.category!=='modul-distribuit'||p.family!=='SYSMAC NX I/O'||!eqCap(p,meta))return null;
  const qty=Math.ceil(missing/meta[i]);if(qty>8||rows.length+qty>8)return null;
  for(let n=0;n<qty;n++){cap=add(cap,meta.slice(0,4));watts+=meta[4];rows.push(p)}
 }
 let pf=0;
 if(need[3]>0){const p=byRef.get('NX-PF0630');if(!p||p.category!=='accessori-plc'||p.ioPowerA!==4||p.ownPowerW!==.85)return null;pf=1;watts+=p.ownPowerW;rows.splice(rows.findIndex(p=>NX_MODULES[p.ref]?.[6]),0,p)}
 if(rows.length>8||watts>10+1e-8||!fits(cap,need))return null;
 if(s.serialPorts){const p=byRef.get(s.serialType==='rs232'?'NX1W-CIF01':'NX1W-CIF12');if(!p||p.category!=='accessori-plc'||p.serialType!==s.serialType||p.serialPorts!==1||p.powerIncludedInCPU!==true)return null;for(let i=0;i<s.serialPorts;i++)boards.push(p)}
 const notes=[
  'NX1P2: 24 VDC i DO PNP. Adaptació de càrregues, protecció de grups i dimensionament tèrmic pendents.',
  'Bus NX local: '+rows.length+'/8 unitats incl. sistema; '+watts.toFixed(2)+'/10 W (màxims de consum connectats a CPU). No s’inclou alimentació de sensors i actuadors.',
  'NX-END02 ja inclosa amb la CPU. Muntatge vertical, comprovar temperatura, firmware i connectors. No s’inclouen esclaus EtherCAT ni seguretat.',
  'Entrades digitals NX-ID5142-1 i sortides NX-OD5256-1: alimentació de camp externa. No carregar el bus NX amb actuadors externs.',
  'AI: '+(s.aiMode==='voltage'?'±10 V diferencial':s.aiMode==='current'?'4–20 mA diferencial':'sense rang confirmat')+'; AO: '+(s.aoMode==='voltage'?'±10 V':s.aoMode==='current'?'4–20 mA':'sense rang confirmat')+'. Valida rangs, resistència de càrrega i aïllament.'];
 if(pf)notes.push('NX-PF0630: alimentació de camp de 24 VDC abans de les NX-DA (4 A màxim); ocupa una ranura i consumeix 0,85 W del bus NX; no augmenta els 10 W del bus de CPU. No alimentar altres càrregues des del PF sense recalcular.')
 if(boards.length)notes.push('Plaques sèrie: '+boards.length+'/'+info[2]+'; el consum propi està inclòs en el de CPU segons fitxa. Verifica modes de protocol.');
 if(network.total>0)notes.push('EtherNet/IP originator: '+network.total+' dispositius, '+network.total*2+'/32 connexions reservades (2 per dispositiu com a pressupost conservador). Confirmar EDS, mida d’assemblatges, RPI, càrrega de xarxa, firmware i posada en marxa. Cada variador s’ha de configurar explícitament per EtherNet/IP; no es valida la comunicació efectiva.');
 else notes.push('EtherNet/IP integrat (32 connexions) i EtherCAT; no PROFINET natiu.');
 return {family:'NX1P2',cpu,items:asQty([cpu,...rows,...boards]),integrated,capacity:cap,spare:remaining(cap,need),count:rows.length+boards.length,notes,localSlotsUsed:rows.length,localSlotsMax:8,boardSlotsUsed:boards.length,busW:Math.round(watts*100)/100,ethernetConnections:network.total*2,ethernetConnectionLimit:32};
}
function cmp(a,b){for(let i=0;i<a.length;i++){if(a[i]<b[i])return -1;if(a[i]>b[i])return 1}return 0}
function rank(c){return [c.count,sum(c.integrated),sum(c.spare),c.family==='CP2E'&&!c.cpu.ref.startsWith('CP2E-N')?1:0,c.busW??99,c.cpu.ref]}
function select(data,requirements,settings={},context={}){
 const fail=(error,base=[],needed=[],problems=[])=>({base,needed,candidates:[],selected:null,error,problems});
 const base=keys.map(k=>requirements?.[k]);
 if(!settings||typeof settings!=='object'||Array.isArray(settings)||!context||typeof context!=='object'||Array.isArray(context))return fail('Configuració o context de comunicació no vàlids.',base);
 const s={family:'auto',variant:'DC/DC/DC',preferredCpu:'auto',aiMode:'universal',aoMode:'universal',reserve:0,serialPorts:0,serialType:'rs485',pnExtra:0,...settings};
 if(!base.every(validInt)||![0,10,20,30].includes(s.reserve))return fail('Requisits E/S o reserva no vàlids.');
 const needed=base.map(x=>Math.ceil(x*(100+s.reserve)/100));
 if(!needed.every(validInt)||!validInt(s.serialPorts)||s.serialPorts>3||!['rs232','rs485'].includes(s.serialType)||!validInt(s.pnExtra)||!['auto',...families].includes(s.family)||!['DC/DC/DC','DC/DC/RLY','AC/DC/RLY'].includes(s.variant)||!['voltage','current','universal'].includes(s.aiMode)||!['voltage','current','universal'].includes(s.aoMode))return fail('Configuració Omron no vàlida.',base,needed);
 const driveCount=context.driveCount??0,ethernetExtra=context.ethernetExtra??0,driveNetwork=context.driveNetwork??'profinet';
 if(!validInt(driveCount)||!validInt(ethernetExtra)||!['profinet','ethernet-ip'].includes(driveNetwork)||!validInt(driveCount+ethernetExtra))return fail('Requisits de comunicació no vàlids.',base,needed);
 if(s.pnExtra>0||driveCount>0&&driveNetwork!=='ethernet-ip')return fail('Els PLC Omron inclosos no incorporen PROFINET. Canvia el protocol dels variadors a EtherNet/IP només si el maquinari ho admet o valida una passarel·la externa abans de seleccionar.',base,needed);
 const network={driveCount,ethernetExtra,total:driveCount+ethernetExtra};
 if(!Array.isArray(data))return fail('Catàleg Omron no disponible.',base,needed);
 const byRef=new Map();
 for(const p of data){if(!p||typeof p.ref!=='string'||p.manufacturer!=='Omron')continue;if(byRef.has(p.ref))return fail('Referència Omron duplicada al catàleg: '+p.ref,base,needed);byRef.set(p.ref,p)}
 const pref=s.preferredCpu??'auto',prefEntry=cpuOptions.find(x=>x.ref===pref);
 if(pref!=='auto'&&(!prefEntry||s.family!=='auto'&&s.family!==prefEntry.family))return fail('CPU preferida no vàlida per a la família Omron.',base,needed);
 const active=s.family==='auto'?families:[s.family],problems=[],candidates=[];
 for(const family of active){
  const pool=cpuOptions.filter(x=>x.family===family&&(pref==='auto'||pref===x.ref)).map(x=>byRef.get(x.ref)).filter(p=>p&&(s.hmiEthernet!==true||(p.ethernetPorts>0||p.ethernetIPPorts>0)));
  if(!pool.length){problems.push(family+': CPU no disponible al catàleg o no correspon a la preferència.');continue;}
  if(family==='CP2E'&&network.total){problems.push('CP2E: Ethernet FINS/TCP no és EtherNet/IP scanner; no controla els variadors EtherNet/IP d’aquesta xarxa.');continue;}
  if(family==='NX1P2'){
   if(s.variant!=='DC/DC/DC'){problems.push('NX1P2: el subconjunt verificat requereix CPU 24 VDC i sortides PNP.');continue;}
   if(network.total>16){problems.push('NX1P2: pressupost conservador de 2 connexions EtherNet/IP per dispositiu, màxim 16 dispositius (32 connexions).');continue;}
   if(needed[2]&&s.aiMode==='universal'||needed[3]&&s.aoMode==='universal'){problems.push('NX1P2: escull explícitament el tipus de cada grup analògic (tensió o 4–20 mA); els mòduls locals verificats no són universals.');continue;}
  }
  let options=pool.map(p=>family==='CP2E'?cpCandidate(p,needed,byRef,s,network):nxCandidate(p,needed,byRef,s,network)).filter(Boolean).sort((a,b)=>cmp(rank(a),rank(b)));
  if(options.length)candidates.push(options[0]);else problems.push(family+': cap combinació verificada cobreix E/S, variant, ranures, alimentació o ports sèrie sol·licitats.');
 }
 candidates.sort((a,b)=>cmp(rank(a),rank(b))||families.indexOf(a.family)-families.indexOf(b.family));
 return {base,needed,candidates,selected:candidates[0]??null,error:candidates.length?null:'No s’ha trobat una configuració Omron completa dins del subconjunt verificat.',problems};
}
return {select,families,cpuOptions,catalogFiles};
});
