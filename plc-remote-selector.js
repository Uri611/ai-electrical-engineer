/* Standard distributed I/O preselection. See PLC-REMOTE.md. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEERemotePLC=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const keys=['DI','DO','AI','AO'];
const files={
 Siemens:[['siemens-et200sp-interface.json',19],['siemens-et200sp-io.json',37]],
 Schneider:[['schneider-tm3-accessoris.json',6],['schneider-tm3.json',47]],
 Omron:[['omron-nx-io.json',73],['omron-plc-selector-accessoris.json',24]]
};
const profiles={
 Siemens:{label:'ET 200SP',network:'PROFINET',head:'6ES7155-6AU30-0CN0',max:16,source:'https://docs.tia.siemens.cloud/r/simatic_et_200sp_manual_collection_enus_21/device-specific-information/interface-modules/interface-module-im-155-6-pn/3-hf-6es7155-6au30-0cn0/product-overview/properties'},
 Schneider:{label:'Modicon TM3',network:'EtherNet/IP',head:'TM3BCEIP',max:7,source:'https://www.se.com/es/es/faqs/FA402498/'},
 Omron:{label:'NX I/O',network:'EtherCAT',head:'NX-ECC203',max:8,source:'https://www.ia.omron.com/products/family/3650/lineup.html'}
};
const maker={Siemens:'Siemens',Schneider:'Schneider Electric',Omron:'Omron'};
const sum=a=>a.reduce((n,x)=>n+x,0), valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=512;
const vec=o=>keys.map(k=>Number(o?.[k]??0)), obj=a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]]));
const reserve=(a,r)=>a.map(n=>Math.ceil(n*(100+r)/100));
const caps=p=>[p.di,p.dq,p.aiGeneric,p.aq];
const error=message=>({error:message});
function allowedFamily(brand,family){return family==='auto'||(brand==='Siemens'?['G1','G2','S71500'].includes(family):brand==='Schneider'?['M241','M251','M262'].includes(family):brand==='Omron'&&family==='NX1P2');}
function station(data,brand,base,s){
 const p=profiles[brand];if(!Array.isArray(data)||new Set(data.map(p=>p.ref)).size!==data.length)return error('Catàleg remot no vàlid.');if(!p)return error('Fabricant no disponible.');
 if(base.length!==4||!base.every(valid)||!sum(base))return error('Cada estació necessita almenys una E/S vàlida.');
 if(![0,10,20,30].includes(Number(s.reserve??0)))return error('Reserva no vàlida.');
 const needed=reserve(base,Number(s.reserve??0)),pn=s.variant==='DC/DC/DC';
 if(brand!=='Schneider'&&!pn&&needed[1])return error('El subconjunt remot només admet sortides transistor PNP; no s’han substituït relés.');
 if(brand==='Omron'&&(needed[2]&&!['voltage','current'].includes(s.aiMode)||needed[3]&&!['voltage','current'].includes(s.aoMode)))return error('NX remot: tria tensió o corrent explícitament.');
 let specs,aux=[],notes=[],budget=null;
 // ref, channel count, conservative module bus current (mA) or NX bus W
 if(brand==='Siemens'){
  specs=[['6ES7131-6BH01-0BA0',16,0],['6ES7132-6BH01-0BA0',16,0],['6ES7134-6HD01-0BA1',4,0],['6ES7135-6HD00-0BA1',4,0]];
  aux.push(['6ES7193-6AR00-0AA0',1]);
  notes.push('IM PN/3 HF inclou mòdul servidor; no es compra un segon. Una BaseUnit A0 clara per mòdul, grup de potencial individual: alimentar i protegir cada grup segons càrrega real. Cablejat de camp, temperatura, submòduls i firmware a verificar.');
 }else if(brand==='Schneider'){
  specs=[['TM3DI16',16,40],pn?['TM3DQ16T',16,55]:['TM3DQ16R',16,150],['TM3AI8',8,45],['TM3AQ4',4,50]];
  notes.push('EtherNet/IP: M241/M251 amb firmware ≥5.0.7.23 o M262. Màxim conservador de 7 TM3 per acoblador, sense extensió; 64 paraules d’entrada i sortida. Verificar càrregues analògiques externes, EDS i RPI.');
 }else{
  specs=[['NX-ID5142-1',16,.85],['NX-OD5256-1',16,.95],s.aiMode==='voltage'?['NX-AD3604',4,1.35]:['NX-AD3204',4,1.25],s.aoMode==='voltage'?['NX-DA3603',4,1.35]:['NX-DA3203',4,2.1]];
  if(needed[3])aux.push(['NX-PF0630',1]);
  notes.push('EtherCAT separat d’EtherNet/IP: connexió al port EtherCAT de NX1P2, no al switch Ethernet ordinari. NX-END01 inclosa. Verificar alimentació de camp; NX-PF0630 precedeix les sortides analògiques. Muntatge i versió a verificar.');
 }
 const qty=needed.map((n,i)=>Math.ceil(n/specs[i][1])),moduleCount=sum(qty),capacity=qty.map((n,i)=>n*specs[i][1]);
 if(moduleCount+(brand==='Omron'&&needed[3]?1:0)>p.max)return error(p.label+': supera '+p.max+' mòduls per estació en el subconjunt verificat. Reparteix les E/S.');
 if(brand==='Siemens')aux.push(['6ES7193-6BP00-0DA0',moduleCount]);
 if(brand==='Schneider'){
  budget=sum(qty.map((n,i)=>{const q=data.find(x=>x.ref===specs[i][0]);return n*Math.max(specs[i][2],Math.max(q?.bus5VmA??0,q?.bus5VmAFullLoad??0)+(q?.bus24VmA??0));}));
  if(budget>600)return error('TM3: supera els 600 mA conservadors de bus (suma dels dos rails).');
  // Conservative overestimate: one word per digital point, one word plus status per analog
  if(capacity[0]+2*capacity[2]>64||capacity[1]+2*capacity[3]>64)return error('TM3: supera la comprovació conservadora de 64 paraules per direcció.');
  notes.push('Bus intern (suma conservadora de 5 V i 24 V): '+budget+' / 600 mA. Consum de capçalera amb màx. 7 mòduls: 0,8 A a 24 V, càrregues de camp a part.');
 }
 if(brand==='Omron'){
  budget=Math.round((sum(qty.map((n,i)=>n*specs[i][2]))+(needed[3]?.85:0))*100)/100;
  if(budget>10)return error('NX: supera 10 W del bus de la capçalera.');
  notes.push('Bus NX: '+budget+' / 10 W; la font de camp no està dimensionada.');
 }
 const byRef=new Map(data.map(x=>[x.ref,x])),items=[];
 function add(ref,n,role,expected){
  if(!n)return true;const product=byRef.get(ref);if(!product||product.manufacturer!==maker[brand]||product.lifecycle||expected&&caps(product).some((c,i)=>c!==expected[i]))return false;
  items.push({product,qty:n,role});return true;
 }
 if(!add(p.head,1,'Capçalera'))return error('Capçalera de catàleg no disponible.');
 // Keep physical order: head, adapter/bases, input, output, analog input, then field power and AO.
 for(const [ref,n] of aux.filter(([r])=>r!=='NX-PF0630'))if(!add(ref,n,'Accessori'))return error('Accessori necessari no disponible: '+ref);
 for(let i=0;i<4;i++){
  if(i===3&&brand==='Omron'&&needed[3]&&!add('NX-PF0630',1,'Alimentació de camp'))return error('NX-PF0630 no disponible.');
  if(!add(specs[i][0],qty[i],keys[i],keys.map((_,j)=>i===j?specs[i][1]:0)))return error('Mòdul no verificat: '+specs[i][0]);
 }
 return {brand,label:p.label,network:p.network,source:p.source,base,needed,capacity,items,moduleCount,budget,notes};
}
// A user may allocate only the machine's own E/S to remote I/O; motor signals remain local.
function split(own,total,groups){
 if(!own.every(valid)||!total.every(valid)||!Array.isArray(groups)||!groups.length||groups.length>4)return error('Revisa les quantitats i el nombre d’estacions (1–4).');
 const rr=groups.map(g=>vec(g)),remote=keys.map((k,i)=>sum(rr.map(r=>r[i])));
 if(rr.some(r=>!r.every(valid)||!sum(r))||remote.some((n,i)=>n>own[i]||n>total[i]))return error('Les E/S remotes no poden superar les E/S pròpies declarades; cada estació ha de tenir punts.');
 return {remote,local:total.map((n,i)=>n-remote[i]),groups:rr};
}
// Prefer local-only; if not feasible, try balanced single-island assignments, then up to four.
function autoGroups(own){
 const variants=[],seen=new Set();
 for(const count of [1,2,3,4])for(const fraction of [.25,.33,.5,.67,.75,1]){
  const assigned=own.map(n=>Math.round(n*fraction)),groups=Array.from({length:count},(_,j)=>obj(assigned.map(n=>Math.floor(n/count)+(j<n%count?1:0))));
  if(groups.some(g=>!sum(vec(g))))continue;
  const id=JSON.stringify(groups);if(!seen.has(id)){seen.add(id);variants.push(groups);}
 }
 return variants;
}
// selectLocal runs existing, tested manufacturer selector; never mutate saved settings or IO.
function choose(data,brand,ownIO,totalIO,s,selectLocal){
 const mode=s.remoteMode??'local',own=vec(ownIO),total=vec(totalIO);
 if(!['local','auto','manual'].includes(mode))return error('Mode E/S remotes no vàlid.');
 if(mode==='local')return {localResult:selectLocal(totalIO,s),stations:[],network:{pn:0,eip:0,ethercat:0}};
 if(mode==='auto'){
  const localResult=selectLocal(totalIO,s);
  if(localResult.selected)return {localResult,stations:[],network:{pn:0,eip:0,ethercat:0}};
 }
 if(!profiles[brand]||!allowedFamily(brand,s.family??'auto'))return error('La família escollida no té cap estació remota verificada en aquest selector.');
 if(!own.every(valid)||!total.every(valid)||own.some((n,i)=>n>total[i]))return error('Quantitats d’E/S no vàlides.');
 let last='No hi ha una combinació local + remota verificada.';
 for(const groups of mode==='manual'?[s.remoteStations??[]]:autoGroups(own)){
  const a=split(own,total,groups);if(a.error){last=a.error;continue;}
  const stations=a.groups.map(g=>station(data,brand,g,s)),bad=stations.find(x=>x.error);
  if(bad){last=bad.error;continue;}
  // Schneider catalogue documents seven distributed modules in addition to the seven local;
  // keep this conservative project-wide bound, even with separate network stations.
  if(brand==='Schneider'&&sum(stations.map(x=>x.moduleCount))>7){last='TM3: més de set mòduls distribuïts en el subconjunt verificat.';continue;}
  const n=stations.length,network={pn:brand==='Siemens'?n:0,eip:brand==='Schneider'?n:0,ethercat:brand==='Omron'?n:0};
  const adjusted={...s,pnExtra:Number(s.pnExtra??0)+network.pn,ethernetExtra:Number(s.ethernetExtra??0)+network.eip};
  if(brand==='Omron'&&adjusted.family==='auto')adjusted.family='NX1P2';
  const localResult=selectLocal(obj(a.local),adjusted);
  if(!localResult.selected){last=localResult.error??'CPU o E/S locals sense candidat.';continue;}
  return {localResult,stations,network,localBase:a.local,remoteBase:a.remote,adjusted};
 }
 return error(last);
}
return {files,profiles,station,split,choose,autoGroups};
});
