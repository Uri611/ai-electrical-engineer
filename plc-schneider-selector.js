/* Schneider Electric local standard I/O preselection; see PLC-SCHNEIDER.md. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AEEPlcSchneider=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const families=['M221','M241','M251','M262'];
 const catalogFiles=[['schneider-m221.json',28],['schneider-m241.json',16],['schneider-m251-m262.json',9],['schneider-tm3.json',47]];
 const cpuOptions=[{"family":"M221","ref":"TM221C16R","label":"TM221C16R"},{"family":"M221","ref":"TM221C16T","label":"TM221C16T"},{"family":"M221","ref":"TM221C24R","label":"TM221C24R"},{"family":"M221","ref":"TM221C24T","label":"TM221C24T"},{"family":"M221","ref":"TM221C40R","label":"TM221C40R"},{"family":"M221","ref":"TM221C40T","label":"TM221C40T"},{"family":"M221","ref":"TM221CE16R","label":"TM221CE16R"},{"family":"M221","ref":"TM221CE16T","label":"TM221CE16T"},{"family":"M221","ref":"TM221CE24R","label":"TM221CE24R"},{"family":"M221","ref":"TM221CE24T","label":"TM221CE24T"},{"family":"M221","ref":"TM221CE40R","label":"TM221CE40R"},{"family":"M221","ref":"TM221CE40T","label":"TM221CE40T"},{"family":"M221","ref":"TM221M16R","label":"TM221M16R"},{"family":"M221","ref":"TM221M16RG","label":"TM221M16RG"},{"family":"M221","ref":"TM221M16T","label":"TM221M16T"},{"family":"M221","ref":"TM221M16TG","label":"TM221M16TG"},{"family":"M221","ref":"TM221ME16R","label":"TM221ME16R"},{"family":"M221","ref":"TM221ME16RG","label":"TM221ME16RG"},{"family":"M221","ref":"TM221ME16T","label":"TM221ME16T"},{"family":"M221","ref":"TM221ME16TG","label":"TM221ME16TG"},{"family":"M241","ref":"TM241C24R","label":"TM241C24R"},{"family":"M241","ref":"TM241C24T","label":"TM241C24T"},{"family":"M241","ref":"TM241CE24R","label":"TM241CE24R"},{"family":"M241","ref":"TM241CE24T","label":"TM241CE24T"},{"family":"M241","ref":"TM241CEC24R","label":"TM241CEC24R"},{"family":"M241","ref":"TM241CEC24T","label":"TM241CEC24T"},{"family":"M241","ref":"TM241C40R","label":"TM241C40R"},{"family":"M241","ref":"TM241C40T","label":"TM241C40T"},{"family":"M241","ref":"TM241CE40R","label":"TM241CE40R"},{"family":"M241","ref":"TM241CE40T","label":"TM241CE40T"},{"family":"M251","ref":"TM251MESE","label":"TM251MESE"},{"family":"M251","ref":"TM251MESC","label":"TM251MESC"},{"family":"M262","ref":"TM262L01MESE8T","label":"TM262L01MESE8T"},{"family":"M262","ref":"TM262L10MESE8T","label":"TM262L10MESE8T"},{"family":"M262","ref":"TM262L20MESE8T","label":"TM262L20MESE8T"}];
 const CPU_REFS=new Set(cpuOptions.map(x=>x.ref));
 const keys=['DI','DO','AI','AO'];
 const int=x=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
 const sum=a=>a.reduce((x,y)=>x+y,0);
 const add=(a,b)=>a.map((v,i)=>v+b[i]);
 const covers=(a,b)=>a.every((v,i)=>v>=b[i]);
 const remaining=(need,has)=>need.map((v,i)=>Math.max(0,v-has[i]));
 const order=(a,b)=>a.localeCompare(b);
 // M221 guide EIO0000003297.04 p94 and manufacturer catalogue DIA3ED2140109EN PDF p12.
 // Limits from the colour matrix: green, light-green (without 16R), blue (calculate),
 // and grey (not possible). Use both the rail budgets and these conservative restrictions.
 const railsM221={
  C16R:[325,120,4,1,3],C16T:[325,148,4,1,3],
  C24R:[520,160,7,2,4],C24T:[520,200,7,2,5],
  C40R:[520,240,7,3,6],C40T:[520,304,7,3,7],
  M16R:[520,460,7,5,7],M16T:[520,492,7,6,7]
 };
 function rails(cpu){
  return railsM221[cpu.ref.slice(5).replace(/^CE/,'C').replace(/^ME/,'M').replace(/G$/,'')];
 }
 // Bus draw, full load or conservative published rating, max of the current
 // catalogue/hardware and CSA certificate 2684938 values. Analog 24 V is external.
 // Entries: ref -> [DI,DO,AI,AO,5Vbus mA,24Vbus mA, external analogue 24V mA,output type].
 const specs={
  TM3DI8:[8,0,0,0,30,0,0,'any'],TM3DI16:[16,0,0,0,40,0,0,'any'],
  TM3DQ8T:[0,8,0,0,20,25,0,'PNP'],TM3DQ16T:[0,16,0,0,30,25,0,'PNP'],
  TM3DQ8R:[0,8,0,0,40,50,0,'relay'],TM3DQ16R:[0,16,0,0,50,100,0,'relay'],
  TM3DM8R:[4,4,0,0,65,25,0,'relay'],TM3DM24R:[16,8,0,0,65,50,0,'relay'],
  TM3AI2H:[0,0,2,0,40,0,25,'any'],TM3AI4:[0,0,4,0,45,0,30,'any'],
  TM3AI8:[0,0,8,0,45,0,40,'any'],
  TM3AQ2:[0,0,0,2,40,0,70,'any'],TM3AQ4:[0,0,0,4,50,0,125,'any'],
  TM3AM6:[0,0,4,2,55,0,100,'any'],TM3TM3:[0,0,2,1,60,0,80,'any']
 };
 const outputType=variant=>variant==='DC/DC/DC'?'PNP':'relay';
 function availableModules(data,s){
  return data.filter(p=>p.manufacturer==='Schneider Electric'&&p.family==='Modicon TM3'&&p.category==='modul-plc'&&specs[p.ref])
    .filter(p=>{const x=specs[p.ref];return (x[7]==='any'||x[7]===outputType(s.variant))&&[p.di,p.dq,p.aiGeneric,p.aq].every((v,i)=>v===x[i]);})
    .map(p=>{const x=specs[p.ref];return {product:p,io:x.slice(0,4),m5:Math.max(x[4],Number.isFinite(p.bus5VmA)?p.bus5VmA:0,Number.isFinite(p.bus5VmAFullLoad)?p.bus5VmAFullLoad:0),m24:Math.max(x[5],Number.isFinite(p.bus24VmA)?p.bus24VmA:0),external:x[6]};})
    .sort((a,b)=>order(a.product.ref,b.product.ref));
 }
 function familyOf(cpu){return cpu.ref.slice(1,5)}
 function cpuCompatible(cpu,s,devices){
  if(!CPU_REFS.has(cpu.ref)||cpu.manufacturer!=='Schneider Electric'||cpu.category!=='plc')return false;
  const f=familyOf(cpu);
  if(s.family!=='auto'&&f!==s.family)return false;
  if(s.preferredCpu!=='auto'&&cpu.ref!==s.preferredCpu)return false;
  const ac=String(cpu.supplyType).includes('VAC'),dc=/24\s*VDC/.test(cpu.supplyType||'');
  if(s.variant==='AC/DC/RLY'?!ac:!dc)return false;
  if(f==='M221'||f==='M241'){
   if(outputType(s.variant)==='PNP'&&cpu.variant!=='PNP sourcing')return false;
   if(outputType(s.variant)==='relay'&&!/relay/.test(cpu.variant||''))return false;
  }
  if(s.serialPorts>0&&(!int(cpu.serialPorts)||s.serialPorts>Math.min(s.serialType==='rs232'?1:Infinity,cpu.serialPorts)))return false;
  if(s.hmiEthernet===true&&!(cpu.ethernetPorts>0))return false;
  if(devices>scannerLimit(cpu))return false;
  return [cpu.di,cpu.dq,cpu.ai,cpu.aq].every(int);
 }
 function scannerLimit(cpu){
  const f=familyOf(cpu);
  if(f==='M241'&&/^TM241CE/.test(cpu.ref)&&cpu.ethernetPorts>=1)return 16;
  if(cpu.ref==='TM251MESE'&&cpu.ethernetPorts>=3)return 16;
  if(f==='M262'&&/^TM262L/.test(cpu.ref)&&cpu.ethernetPorts>=3)return 64;
  return 0;
 }
 function integrated(cpu,s){
  const f=familyOf(cpu),relay=outputType(s.variant)==='relay';
  let dq=cpu.dq;
  if(relay&&f==='M241')dq=Math.max(0,cpu.dq-4);
  if(relay&&f==='M262')dq=0; // external relay modules only, leave native transistors unused
  return [cpu.di,dq,(s.aiMode==='voltage'&&f==='M221')?cpu.ai:0,0];
 }
 function findModules(cpu,io,need,mods){
  const f=familyOf(cpu),r=f==='M221'?rails(cpu):null;
  if(f==='M221'&&!r)return null;
  const max=r?r[2]:7;
  const deficit=remaining(need,io);
  const maxByType=keys.map((_,i)=>Math.max(0,...mods.map(m=>m.io[i])));
  if(deficit.some((v,i)=>v>max*maxByType[i]))return null;
  let best=null, chosen=[];
  function walk(start,cap,m5,m24,ext,dq16r){
   const count=chosen.length;
   if(r){
    if(m5>r[0]||m24>r[1])return;
    if(dq16r&&count>r[3]&&count<=r[4])return; // conservatively avoid light-green special case
   }
   if(covers(cap,need)){
    const spare=cap.map((v,i)=>v-need[i]),score=[count,sum(spare),m24,m5,ext,chosen.map(x=>x.product.ref).join('|')];
    if(!best||cmp(score,best.score)<0)best={count,capacity:cap,spare,m5,m24,ext,chosen:chosen.slice(),score};
    return;
   }
   if(count===max||best&&count>=best.count)return;
   const d=remaining(need,cap),left=max-count;
   if(d.some((v,i)=>v>left*maxByType[i]))return;
   for(let j=start;j<mods.length;j++){
    const m=mods[j];
    if(!m.io.some((v,i)=>v&&d[i]>0))continue;
    chosen.push(m);walk(j,add(cap,m.io),m5+m.m5,m24+m.m24,ext+m.external,dq16r||m.product.ref==='TM3DQ16R');chosen.pop();
   }
  }
  walk(0,io,0,0,0,false);return best;
 }
 function cmp(a,b){for(let i=0;i<a.length;i++){if(a[i]!==b[i])return typeof a[i]==='string'?order(a[i],b[i]):a[i]-b[i]}return 0}
 function candidate(cpu,s,need,mods,devices){
  const f=familyOf(cpu),io=integrated(cpu,s),m=findModules(cpu,io,need,mods);
  if(!m)return null;
  const groups=new Map();
  for(const x of m.chosen){const q=groups.get(x.product.ref);if(q)q.qty++;else groups.set(x.product.ref,{product:x.product,qty:1})}
  const items=[{product:cpu,qty:1},...groups.values()];
  const r=f==='M221'?rails(cpu):null;
  const notes=[`Ampliacions TM3 locals: ${m.count}/${r?r[2]:7}. Sense E/S remota, accessoris ni mòduls de seguretat.`,
    r?`Consum bus conservador: ${m.m5}/${r[0]} mA (5 V), ${m.m24}/${r[1]} mA (24 V). Límit del manual i matriu del fabricant.`:`Matriu TM3 del fabricant: fins a 7 mòduls locals per ${f}. Consum bus estimat: ${m.m5} mA (5 V), ${m.m24} mA (24 V); sense inventar un límit en mA.`,
    'Cal validar la configuració a '+(f==='M221'?'EcoStruxure Machine Expert Basic':'EcoStruxure Machine Expert')+' i comprovar corrent de càrrega, comuns, protecció, cablejat, fonts 24 V, memòria i prestacions de CPU.'];
  if(m.ext)notes.push(`Mòduls analògics: ${m.ext} mA de font externa 24 V a plena càrrega; sensors/actuadors i càrregues digitals no inclosos.`);
  if(f==='M221'&&s.aiMode!=='voltage')notes.push('Les 2 AI integrades són només 0–10 V: no es compten per entrades de corrent o universals.');
  if(f==='M221'&&io[2])notes.push('AI integrades només 0–10 V, 10 bits, cable propietari subministrat; no aïllades.');
  if(f==='M241'&&outputType(s.variant)==='relay')notes.push('De les sortides de CPU només compten les de relé; les quatre de transistor ràpid s’exclouen.');
  if(f==='M262'&&outputType(s.variant)==='relay')notes.push('Les 4 sortides PNP integrades no es compten en mode relé; relés només via TM3.');
  if(s.serialPorts)notes.push(`Ports sèrie integrats requerits: ${s.serialPorts} ${s.serialType.toUpperCase()}. Només el primer port admet RS232; cable i terminació pendents.`);
  if(devices)notes.push(`EtherNet/IP: ${devices}/${scannerLimit(cpu)} connexions/dispositius de camp (1 per dispositiu). ${f==='M251'?'Utilitza Ethernet 2. ':f==='M262'?'Utilitza la xarxa Ethernet 2. ':''}Cal importar EDS, comprovar paraules E/S i límits de connexions/RPI, confirmar que cada variador i la seva targeta admeten EtherNet/IP i validar bus i funcionament. No s’ha configurat físicament cap variador.`);
  return {family:f,cpu,items,integrated:io,capacity:m.capacity,spare:m.spare,count:m.count,notes,bus5mA:m.m5,bus24mA:m.m24,bus5Max:r?r[0]:null,bus24Max:r?r[1]:null,external24mA:m.ext,deviceCount:devices,deviceLimit:scannerLimit(cpu),score:[m.count,sum(io),sum(m.spare),cpu.ethernetPorts>0?0:1,cpu.canopen?1:0,cpu.ref]};
 }
 function select(data,req,settings={},context={}){
  const s={family:'auto',variant:'DC/DC/DC',preferredCpu:'auto',aiMode:'universal',aoMode:'universal',reserve:0,serialPorts:0,serialType:'rs485',pnExtra:0,...settings};
  const c={driveCount:0,driveNetwork:'profinet',ethernetExtra:0,...context};
  const base=keys.map(k=>req&&req[k]);let needed=base.slice();
  const fail=(error,problems=[])=>({base,needed,candidates:[],selected:null,error,problems});
  if(!base.every(int))return fail('Nombre d’E/S no vàlid.');
  if(![0,10,20,30].includes(s.reserve))return fail('Reserva d’E/S no vàlida.');
  needed=base.map(n=>Math.ceil(n*(100+s.reserve)/100));
  if(!needed.every(int))return fail('Nombre d’E/S massa gran.');
  if(!['auto',...families].includes(s.family)||!['DC/DC/DC','DC/DC/RLY','AC/DC/RLY'].includes(s.variant))return fail('Família o tipus d’alimentació/sortides no suportat.');
  if(!['voltage','current','universal'].includes(s.aiMode)||!['voltage','current','universal'].includes(s.aoMode))return fail('Tipus de senyal analògic no suportat.');
  if(!int(s.serialPorts)||s.serialPorts>3||!['rs232','rs485'].includes(s.serialType)||!int(s.pnExtra)||!int(c.driveCount)||!int(c.ethernetExtra))return fail('Requisits de comunicació no vàlids.');
  if(!['profinet','ethernet-ip'].includes(c.driveNetwork))return fail('Protocol de variadors no suportat.');
  if(s.pnExtra||c.driveCount&&c.driveNetwork==='profinet')return fail('PROFINET no està verificat per a aquestes CPU Schneider. Revisa els variadors i els altres equips: canvia a EtherNet/IP només si el maquinari i la targeta ho admeten; no es proposarà CPU incompatible.');
  const devices=c.driveCount+c.ethernetExtra;
  if(!int(devices)||devices>64)return fail('Màxim de 64 dispositius EtherNet/IP en el subconjunt verificat.');
  if(s.preferredCpu!=='auto'&&(typeof s.preferredCpu!=='string'||!CPU_REFS.has(s.preferredCpu)))return fail('Referència de CPU preferida no suportada.');
  if(!Array.isArray(data))return fail('Catàleg Schneider no disponible.');
  const refs=new Set();for(const p of data){if(!p||typeof p.ref!=='string'||refs.has(p.ref))return fail('Catàleg Schneider invàlid o amb referències duplicades.');refs.add(p.ref)}
  const mods=availableModules(data,s);
  const cpus=data.filter(p=>cpuCompatible(p,s,devices));
  const candidates=[],problems=[];
  for(const family of families.filter(f=>s.family==='auto'||f===s.family)){
   const choices=cpus.filter(p=>familyOf(p)===family).map(cpu=>candidate(cpu,s,needed,mods,devices)).filter(Boolean).sort((a,b)=>cmp(a.score,b.score));
   if(choices.length)candidates.push(choices[0]);
   else problems.push(family+': cap CPU/ampliació local verificada que compleixi E/S, alimentació, bus i comunicacions.');
  }
  candidates.sort((a,b)=>a.count-b.count||families.indexOf(a.family)-families.indexOf(b.family)||cmp(a.score,b.score));
  const selected=candidates[0]??null;
  return {base,needed,candidates,selected,error:selected?null:s.preferredCpu!=='auto'?'La CPU preferida '+s.preferredCpu+' no compleix els requisits verificats; no s’ha substituït automàticament.':'No hi ha una combinació Schneider completa verificada per aquests requisits.',problems};
 }
 return {select,families,cpuOptions,catalogFiles};
});
