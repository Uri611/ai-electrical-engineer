(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEESwitch=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const catalogFiles=[['siemens-switches.json',11],['schneider-switches.json',7],['omron-switches.json',1]];
const brands=['Siemens','Schneider Electric','Omron'];
const profiles={ethernet:'Ethernet TCP/IP estàndard','pn-rt':'PROFINET RT · Classe A/B','pn-managed':'PROFINET IO · gestionable / classe B','eip-unicast':'EtherNet/IP unicast declarat · QoS','eip-managed':'EtherNet/IP · IGMP snooping gestionable'};
const notes=[
 'Topologia estrella de coure: un switch únic, una connexió RJ45 per dispositiu físic i per uplink. No se sumen ports integrats del PLC com a ports del switch.',
 'Els dispositius addicionals PROFINET/EtherNet/IP del PLC només equivalen a ports si són equips físics diferents en aquesta mateixa xarxa; confirmar que no dupliquen variadors o HMI. Els mòduls locals no ocupen ports.',
 'PROFINET RT: el selector distingeix classe A de classe B gestionable; no dimensiona IRT. Si el switch es configura com a dispositiu PROFINET IO de diagnòstic, cal afegir-lo als recursos de comunicació del PLC, però no ocupa un port propi.',
 'EtherNet/IP: l’opció automàtica exigeix IGMP snooping i perfil industrial documentats. Omron W4S1 només unicast explícitament declarat; no es considera un switch EtherCAT.',
 'La capacitat és per nombre de ports, no amplada de banda, temps de resposta, redundància, compatibilitat de firmware, cablejat, configuració, adreçament, ciberseguretat o càrrega multicast. Verificar condicions i fitxes abans de comprar.',
 'No es compten SFP, ports de consola, ni simultàniament ambdós connectors d’un port combo. Es pressuposa exclusivament RJ45 (sense PoE, fibra, anell o connexió a EtherCAT). No s’inventa una cascada si no hi ha capacitat.'
];
const blank=v=>v==null||String(v).trim()==='';
const int=(v,min,max)=>!blank(v)&&Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
const number=(v,min,max)=>!blank(v)&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;
function ethernetCPU(cpu){
 if(!cpu||!cpu.ref)return false;
 return cpu.manufacturer==='Siemens'&&/^6ES7/.test(cpu.ref)&&(cpu.family?.includes('S7-1200')||cpu.family?.includes('S7-1500'))
 ||cpu.manufacturer==='Schneider Electric'&&Number(cpu.ethernetPorts)>0
 ||cpu.manufacturer==='Omron'&&(/^CP2E-N/.test(cpu.ref)&&Number(cpu.ethernetPorts)>0||/^NX1P2-/.test(cpu.ref)&&Number(cpu.ethernetIPPorts)>0);
}
function count(cfg,ctx={}){
 const lines=[],issues=[];let pn=0,eip=0,base=0;
 const add=(label,n)=>{lines.push({label,ports:n});if(n!==null)base+=n;};
 if(cfg.mode==='project'){
  const cpu=ethernetCPU(ctx.cpu);
  add(ctx.cpu?.ref?'PLC '+ctx.cpu.ref:'PLC · candidat Ethernet pendent',cpu?1:null);
  if(!cpu)issues.push('No hi ha una CPU amb Ethernet verificada. Resol el PLC o declara manualment la xarxa.');
  const d=ctx.driveNeeds;
  if(!d||!int(d.pn,0,1000)||!int(d.eip,0,1000)||!int(d.pending,0,1000))issues.push('Comunicació dels variadors pendent de revisar.');
  else{
   pn=Number(d.pn);eip=Number(d.eip);add('Variadors PROFINET',pn);add('Variadors EtherNet/IP',eip);
   if(d.pending>0)issues.push(d.pending+' variadors amb comunicació pendent: no es pressuposa una connexió.');
  }
  const s=ctx.plcConfig??{};
  if(!int(s.pnExtra??0,0,1000)||!int(s.ethernetExtra??0,0,1000))issues.push('Dispositius addicionals del PLC no vàlids.');
  else{pn+=Number(s.pnExtra??0);eip+=Number(s.ethernetExtra??0);add('Equips físics PROFINET addicionals del PLC',Number(s.pnExtra??0));add('Equips físics EtherNet/IP addicionals del PLC',Number(s.ethernetExtra??0));}
  if(ctx.remoteNetwork){
   const r=ctx.remoteNetwork;
   if(![r.pn,r.eip,r.ethercat].every(n=>int(n,0,4)))issues.push('Recompte d’estacions remotes no vàlid.');
   else{pn+=r.pn;eip+=r.eip;add('Estacions remotes PROFINET',r.pn);add('Estacions remotes EtherNet/IP',r.eip);}
  }
  if(ctx.hmi?.enabled){
   if(ctx.hmi.ref&&int(ctx.hmi.qty,1,20)){add('HMI '+ctx.hmi.ref,Number(ctx.hmi.qty));if(ctx.hmi.driver==='omron-eip')eip+=Number(ctx.hmi.qty);}
   else{add('HMI · selecció/protocol pendent',null);issues.push('Acaba la selecció HMI compatible abans de dimensionar la xarxa del projecte.');}
  }else add('HMI del projecte',0);
  if(!int(cfg.other,0,1000))issues.push('Declara altres equips Ethernet físics, encara que siguin zero.');
  else add('Altres equips (PC, passarel·les, E/S no declarades)',Number(cfg.other));
 }else if(cfg.mode==='manual'){
  if(!int(cfg.endpoints,1,1000))issues.push('Indica el nombre total de dispositius físics RJ45, incloent PLC/HMI/variadors.');
  else add('Dispositius Ethernet físics declarats (total)',Number(cfg.endpoints));
  if(ctx.remoteNetwork){
   const r=ctx.remoteNetwork;
   if(![r.pn,r.eip,r.ethercat].every(n=>int(n,0,4)))issues.push('Recompte d’estacions remotes no vàlid.');
   else{pn=r.pn;eip=r.eip;if(Number(cfg.endpoints)<1+pn+eip)issues.push('El total manual ha d’incloure almenys el PLC i les estacions remotes Ethernet.');}
  }
 }else issues.push('Mode de recompte desconegut.');
 if(!int(cfg.uplinks,0,1000))issues.push('Declara les connexions RJ45 d’enllaç, encara que siguin zero.');
 else add('Uplinks / connexions a altres xarxes',Number(cfg.uplinks));
 return {lines,issues,pn,eip,used:base};
}
function choose(products,cfg={},ctx={}){
 const out={enabled:cfg.enabled===true,lines:[],issues:[],used:null,spare:null,required:null,profile:null,selected:null,alternatives:[],notes};
 if(!out.enabled)return out;
 const c=count(cfg,ctx);Object.assign(out,{lines:c.lines,issues:[...c.issues],used:c.used});
 const issue=s=>out.issues.push(s),brand=cfg.brand??'auto',management=cfg.management??'auto',speed=Number(cfg.speed),pct=Number(cfg.reservePct),min=Number(cfg.minSpare);
 if(cfg.confirmed!==true)issue('Confirma que tots els equips es connecten a un switch de coure, amb un port físic cadascun i sense duplicats.');
 if(cfg.topology!=='star')issue('Aquesta versió només dimensiona una estrella amb un switch RJ45, sense PoE ni fibra.');
 if(!['auto',...brands].includes(brand))issue('Fabricant no vàlid.');
 if(!['auto','managed','unmanaged'].includes(management))issue('Tipus de gestió no vàlid.');
 if(![100,1000].includes(speed))issue('Tria la velocitat mínima per a tots els ports comptats.');
 if(!number(cfg.reservePct,0,100)||!int(cfg.minSpare,0,100))issue('Reserva: percentatge entre 0 i 100 i ports mínims enters.');
 else{out.spare=Math.max(min,Math.ceil(c.used*pct/100));out.required=c.used+out.spare;}
 if(c.used<2)issue('Calen com a mínim dues connexions físiques. Amb una de sola no es proposa cap switch.');
 let profile=cfg.profile??'auto';
 if(c.pn>0&&c.eip>0)issue('PROFINET i EtherNet/IP declarats al mateix projecte: cal dissenyar xarxes i recursos separadament.');
 if(profile==='auto'){
  if(cfg.mode==='manual')issue('En mode manual, declara explícitament el protocol industrial.');
  else profile=c.pn>0?'pn-rt':c.eip>0?'eip-managed':'ethernet';
 }
 if(profile==='pn-rt'&&management==='managed')profile='pn-managed';
 if(!Object.hasOwn(profiles,profile))issue('Protocol o arquitectura no verificats: EtherCAT, IRT i altres queden pendents.');
 if(c.pn>0&&!['pn-rt','pn-managed'].includes(profile))issue('No es pot degradar una xarxa PROFINET del projecte a Ethernet genèric.');
 if(c.eip>0&&!['eip-unicast','eip-managed'].includes(profile))issue('La xarxa del projecte requereix EtherNet/IP.');
 out.profile=profile;
 const fits=p=>{
  if(!p||p.category!=='switch-industrial'||p.verification!=='manufacturer_catalog_or_manual'||!brands.includes(p.manufacturer)||brand!=='auto'&&p.manufacturer!==brand||p.supplyVDC!==24||p.poe!==false||p.lifecycle||typeof p.managed!=='boolean'||!int(p.rj45Ports,1,100)||!int(p.gigabitRJ45Ports,0,p.rj45Ports))return false;
  if(management==='managed'&&!p.managed||management==='unmanaged'&&p.managed)return false;
  if(profile==='pn-rt'&&!['A','B'].includes(p.profinetClass)||profile==='pn-managed'&&!(p.managed&&p.profinetClass==='B'&&p.profinetDiagnostics)||profile==='eip-managed'&&!(p.managed&&p.igmpSnooping&&p.ethernetIPProfile)||profile==='eip-unicast'&&!(p.ethernetIPProfile&&p.ethernetIPQoS))return false;
  const usable=speed===1000?p.gigabitRJ45Ports:p.rj45Ports;return usable>=out.required;
 };
 if(out.issues.length)return out;
 const candidates=(products??[]).filter(fits).map(p=>({product:p,usable:speed===1000?p.gigabitRJ45Ports:p.rj45Ports,amps:number(p.switchCurrent24mA,1,100000)?Math.ceil(p.switchCurrent24mA)/1000:null}))
 .sort((a,b)=>a.product.rj45Ports-b.product.rj45Ports||Number(a.product.managed)-Number(b.product.managed)||a.usable-b.usable||(a.amps??Infinity)-(b.amps??Infinity)||brands.indexOf(a.product.manufacturer)-brands.indexOf(b.product.manufacturer)||a.product.ref.localeCompare(b.product.ref));
 const preferred=String(cfg.preferred??'').trim();
 out.selected=preferred?candidates.find(c=>c.product.ref===preferred)??null:candidates[0]??null;
 out.alternatives=candidates.filter(c=>c.product.ref!==out.selected?.product.ref);
 if(!out.selected)issue(preferred?'La referència preferida no compleix els filtres.':'Cap switch únic del catàleg cobreix els ports, protocol i criteris declarats. No es pressuposen dos switches ni una cascada.');
 return out;
}
return {catalogFiles,brands,profiles,count,choose,ethernetCPU};
});
