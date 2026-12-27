(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEEHMI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const catalogFiles=[['siemens-hmi.json',29],['schneider-harmony-st6.json',5],['omron-hmi.json',15],['weintek-current-hmi.json',34],['weintek-legacy-hmi.json',18]];
const brands=['Siemens','Schneider Electric','Omron','Weintek'];
const driverRoot='https://dl.weintek.com/public/PLC_Connect_Guide/';
const sources={
 Siemens:'https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/communication/profinet/hmi-to-plc-communication',
 s7plus:driverRoot+'Siemens_S7_1200_S7_1500_S7CommPlus_Symbolic_Addressing_Ethernet.pdf',
 m221:driverRoot+'Schneider_MODBUS_TCP_IP.pdf',
 modbus:driverRoot+'MODBUS_TCP_IP.pdf',
 machineExpert:driverRoot+'Schneider_SoMachine_M_Series_Ethernet.pdf',
 harmony:'https://www.se.com/es/es/product-range/62621-ecostruxure-operator-terminal-expert/',
 schneiderServer:'https://download.se.com/files?p_Doc_Ref=EIO0000004401&p_enDocType=User+guide#page=39',
 cp2e:driverRoot+'OMRON_CJ_CS_CP_Ethernet_FINS_TCP.pdf',
 cp2eNative:'https://assets.omron.eu/downloads/latest/datasheet/en/p145_cp2e_datasheet_en.pdf#page=26',
 nx:driverRoot+'OMRON_EtherNet_IP_NJ_NX_Series.pdf',
 nb:'https://assets.omron.eu/downloads/latest/manual/en/v107_nb-series_setup_manual_en.pdf#page=111',
 na:'https://assets.omron.eu/downloads/latest/manual/en/v119_na_series_programmable_terminal_device_connection_users_manual_en.pdf#page=58'
};
const blank=v=>v==null||String(v).trim()==='';
const ver=v=>/^\d+\.\d+(?:\.\d+)?$/.test(String(v??''))?String(v).split('.').map(Number).reduce((a,b,i)=>a+b*[1e6,1e3,1][i],0):null;
function plcKind(cpu){
 const ref=cpu?.ref??'';
 if(cpu?.manufacturer==='Siemens'&&/^6ES7/.test(ref)){
  if(cpu.generation==='G2'||/6ES72(?:11|12|14)-.+50-/.test(ref))return 'G2';
  if(cpu.generation==='G1'||/6ES72(?:11|12|14|15|17)-.+40-/.test(ref))return 'G1';
  if(cpu.family?.includes('S7-1500')||/^6ES751/.test(ref))return 'S71500';
 }
 if(cpu?.manufacturer==='Schneider Electric'&&cpu.ethernetPorts>0){for(const x of ['221','241','251','262'])if(ref.startsWith('TM'+x))return 'M'+x;}
 if(cpu?.manufacturer==='Omron'){if(/^CP2E-N/.test(ref)&&cpu.ethernetPorts>0)return 'CP2E';if(/^NX1P2-/.test(ref)&&cpu.ethernetIPPorts>0)return 'NX1P2';}
 return null;
}
function isEligible(p,cfg={}){
 if(!p||p.category!=='hmi'||!brands.includes(p.manufacturer)||Number(p.supplyVDC??p.nominalVDC)!==24||!Number.isFinite(p.displaySizeIn))return false;
 if(cfg.brand&&cfg.brand!=='auto'&&cfg.brand!==p.manufacturer)return false;
 if(cfg.family&&cfg.family!=='auto'&&cfg.family!==p.family)return false;
 if(p.manufacturer==='Siemens'){
  if(p.network!=='PN')return false;
  if(p.lifecycle){if(!/retirement announced/.test(p.lifecycle)||!cfg.allowRetirement)return false;}
  if(p.family.includes('Unified Comfort')&&p.variant==='neutral'&&cfg.preferred!==p.ref)return false;
  return true;
 }
 if(p.manufacturer==='Weintek'){
  if(!['cMT X Basic','cMT X Standard','cMT X Advanced','iP Series'].includes(p.family)||p.ethernetPorts<1||p.lifecycle?.includes('announced')||!/^Panel mount(?:,|$)/i.test(p.mount??''))return false;
  if(/\s\([LR]\)$/.test(p.ref)&&cfg.preferred!==p.ref)return false;
  return true;
 }
 if(p.lifecycle||!Number.isInteger(p.ethernetPorts)||p.ethernetPorts<1)return false;
 // Native NB/NA and Harmony panel catalogue, no web-only or headless models.
 return p.manufacturer==='Omron'?['NA5-V2','NB-V1'].includes(p.family):p.family==='Harmony ST6';
}
function drivers(panel,cpu,firmware){
 const kind=plcKind(cpu),maker=panel?.manufacturer,rows=[],add=(id,label,link,note,other)=>rows.push({id,label,source:link,note,otherSource:other});
 if(['G1','G2','S71500'].includes(kind)){
  if(maker==='Siemens')add('s7-native',kind==='G2'?(panel.family.includes('Unified')?'SIMATIC S7-1200/1500 (Unified)':'SIMATIC S7-1500 (Basic clàssic)'):'SIMATIC S7 Ethernet',(kind==='G2'?sources.Siemens:'https://docs.tia.siemens.cloud/r/en-us/v21/editing-devices-and-networks/configure-networks/secure-communication-s7-1200-s7-1500-s7-1500t-s7-1200-g2/secure-pg/hmi-communication-s7-1200-s7-1500-s7-1500t-s7-1200-g2/pg/hmi-communication-based-on-standardized-security-mechanisms-s7-1200-s7-1500-s7-1500t-s7-1200-g2'),'Validar TIA Portal, WinCC, firmware, certificats i recursos HMI; no és un dispositiu PROFINET IO.');
  if(maker==='Weintek'&&panel.family.startsWith('cMT X')){
   const v=ver(firmware),max=ver(kind==='G1'?'4.7.0':'4.1.2'),min=kind==='S71500'?ver('1.8.0'):0;
   if(blank(firmware)||v!==null&&v>=min&&v<=max)add('s7plus','S7CommPlus · adreçament simbòlic',sources.s7plus,'Guia Weintek: '+kind+' '+(kind==='S71500'?'FW 1.8–4.1.2':kind==='G1'?'FW fins a 4.7.0':'FW fins a 4.1.2')+'. cMT X; comprovar firmware i versió EasyBuilder Pro amb connexió segura.');
  }
 }
 if(['M221','M241','M251','M262'].includes(kind)){
  const seSource=kind==='M221'?'https://www.se.com/es/es/faqs/FAQ000272144/':sources.schneiderServer;
  if(maker==='Weintek'){
   add('modbus-tcp',kind==='M221'?'Schneider Modbus TCP/IP':'Modbus TCP/IP (registres declarats)',kind==='M221'?sources.m221:sources.modbus,'PLC amb servidor Modbus i HMI client. Validar mapatge de registres, permisos, tipus de dades i connexions.',seSource);
   if(kind!=='M221')add('machine-expert','Schneider SoMachine M Series (Ethernet)',sources.machineExpert,'Driver documentat que requereix validar versió, permisos i política de seguretat. No es canvien ni es relaxen les proteccions del PLC.');
  }
  if(maker==='Schneider Electric'){
   if(kind!=='M221')add('machine-expert','Machine Expert Network (Ethernet)',sources.harmony,'Verificar llicència, versió, símbols i permisos.');
   add('modbus-tcp','Modbus TCP (registres declarats)',sources.harmony,'PLC servidor i HMI client. Validar mapatge, permisos i recursos de comunicació.',seSource);
  }
 }
 if(kind==='CP2E'){
  if(maker==='Weintek')add('fins-tcp','Omron CJ/CS/CP · FINS/TCP',sources.cp2e,'CP2E-N amb Ethernet; validar adreces, node, IP i connexions.',sources.cp2eNative);
  if(maker==='Omron'&&panel.family==='NB-V1')add('fins-udp','Omron CP Series Ethernet (UDP)',sources.nb,'CP2E-N i NB-Designer. Verificar versions, adreces i configuració FINS.',sources.cp2eNative);
 }
 if(kind==='NX1P2'){
  if(maker==='Weintek')add('omron-eip','Omron NJ/NX · EtherNet/IP (tags)',sources.nx,'Validar tags publicats, versions i recursos del port EtherNet/IP. No es compta com a variador o E/S cíclica.');
  if(maker==='Omron'&&panel.family==='NB-V1')add('omron-eip','NB-Designer · NJ/NX EtherNet/IP (tags)',sources.nb,'Validar adreçament, versions i recursos EtherNet/IP.');
  if(maker==='Omron'&&panel.family==='NA5-V2')add('sysmac','Sysmac · comunicació NA i NX1P2',sources.na,'Port EtherNet/IP integrat. Verificar versions Sysmac Studio/Runtime i accés a variables.');
 }
 return rows;
}
function consumption(p){
 if(!p)return {mA:null,source:null,basis:'Consum pendent'};
 if(Number.isFinite(p.powerConsumptionmA)&&p.powerConsumptionmA>0)return {mA:p.powerConsumptionmA,source:p.powerSourceUrl??p.source?.url,basis:p.powerConsumptionText??'Consum declarat pel fabricant a 24 V'};
 if(Number.isFinite(p.powerConsumptionW)&&p.powerConsumptionW>0)return {mA:Math.ceil(p.powerConsumptionW/24*1000-1e-8),source:p.powerSourceUrl??p.source?.url,basis:p.powerConsumptionW+' W declarats / 24 V, arrodonit a mA; verificar màxim del projecte'};
 if(Number.isFinite(p.maxPowerW)&&p.maxPowerW>0)return {mA:Math.ceil(p.maxPowerW/24*1000-1e-8),source:p.powerSourceUrl??p.source?.url,basis:p.maxPowerW+' W màxim / 24 V, arrodonit a mA'};
 return {mA:null,source:null,basis:'Consum pendent de fitxa'};
}
function choose(data,cfg={},cpu){
 const missing=[],notes=[],enabled=cfg.enabled===true;
 if(!enabled)return {enabled:false,candidates:[],selected:null,qty:0,amps:0,complete:true,missing,notes};
 const size=Number(cfg.size??7),qty=Number(cfg.qty??1),mode=cfg.sizeMode??'exact',protocol=cfg.protocol??'auto',pref=String(cfg.preferred??'').trim();
 const kind=plcKind(cpu);if(!kind)missing.push('PLC sense candidat Ethernet compatible. Tria una CPU amb connexió Ethernet o revisa els requisits. No es pressuposen passarel·les.');
 if(!['auto','s7-native','s7plus','modbus-tcp','machine-expert','fins-tcp','fins-udp','omron-eip','sysmac','other'].includes(protocol))missing.push('Protocol no vàlid.');
 if(protocol==='other')missing.push('Altres protocols o comunicació sèrie: pendent de verificar; no es proposa HMI automàticament.');
 if(!Number.isFinite(size)||size<3||size>22||!['exact','min'].includes(mode))missing.push('Mida de pantalla no vàlida.');
 if(!Number.isInteger(qty)||qty<1||qty>20)missing.push('Quantitat entre 1 i 20.');
 if(cfg.brand&&!['auto',...brands].includes(cfg.brand))missing.push('Fabricant no vàlid.');
 if(!blank(cfg.firmware)&&ver(cfg.firmware)===null)missing.push('Firmware: escriu versió numèrica (p. ex. 4.1.2).');
 let candidates=[];
 if(!missing.length){
  candidates=(data??[]).filter(p=>isEligible(p,{...cfg,preferred:pref})&&(mode==='exact'?Math.abs(p.displaySizeIn-size)<1e-6:p.displaySizeIn>=size)).map(p=>({product:p,...consumption(p),drivers:drivers(p,cpu,cfg.firmware)})).map(c=>({...c,driver:protocol==='auto'?c.drivers[0]:c.drivers.find(d=>d.id===protocol)})).filter(c=>c.driver&&!(kind==='CP2E'&&c.driver.id==='fins-tcp'&&qty>3)&&!(['M241','M251','M262'].includes(kind)&&c.driver.id==='modbus-tcp'&&qty>16));
  const native=cpu?.manufacturer,rank=c=>c.product.manufacturer===native?0:c.product.manufacturer==='Weintek'?1:2;
  const familyRank=p=>p.family==='SIMATIC HMI Unified Basic'?0:p.family.includes('Basic 2nd')?1:p.family==='cMT X Basic'?0:p.family==='cMT X Standard'?1:p.family==='iP Series'?0:p.family==='NB-V1'?1:p.family==='NA5-V2'?0:2;
  candidates.sort((a,b)=>a.product.displaySizeIn-b.product.displaySizeIn||rank(a)-rank(b)||familyRank(a.product)-familyRank(b.product)||(a.mA==null)-(b.mA==null)||(a.mA??0)-(b.mA??0)||a.product.ref.localeCompare(b.product.ref));
 }
 const selected=missing.length?null:pref?candidates.find(c=>c.product.ref===pref)??null:candidates[0]??null;
 if(!missing.length&&!selected)missing.push(pref?'La referència preferida no compleix els filtres, el protocol o l’estat de disponibilitat.':'No hi ha cap pantalla compatible amb aquests criteris i les combinacions de protocol verificades.');
 let amps=null,unitmA=selected?.mA??null,basis=selected?.basis??'Pendent',source=selected?.source??null;
 if(selected&&!blank(cfg.manualmA)){
  const n=Number(cfg.manualmA);
  if(!pref||pref!==selected.product.ref||!Number.isFinite(n)||n<=0||n>100000||selected.mA!=null&&n<selected.mA){missing.push('El consum manual requereix una referència exacta i un valor positiu almenys igual al de catàleg quan existeix.');unitmA=null;}
  else{unitmA=n;basis='Consum manual verificat declarat';source=null;}
 }
 if(selected&&unitmA!==null)amps=Math.ceil(unitmA*qty-1e-8)/1000;
 else if(selected&&!missing.some(x=>x.startsWith('El consum manual')))missing.push('Consum de la pantalla pendent de verificar per a la font de 24 V.');
 if(selected?.product.lifecycle?.includes('retirement'))notes.push('Relleu de gamma anunciat: verificar disponibilitat i data abans de comprar. No s’assumeix el successor anunciat.');
 if(kind==='CP2E'&&qty>3)notes.push('CP2E-N: FINS/TCP només admet 3 connexions d’usuari; no es proposa aquesta configuració amb més de 3 HMI. FINS/UDP requereix validació dels recursos.');
 if(['M241','M251','M262'].includes(kind)&&qty>16)notes.push('M241/M251/M262: màxim documentat de 16 clients al servidor Modbus TCP; no es proposa aquest protocol amb més de 16 HMI.');
 notes.push('Proposta preliminar: confirmar firmware, software/llicència, nombre de tags i connexions, IP, switch, seguretat, temperatura, muntatge i accessoris. Només s’han comprovat combinacions documentades; no hi ha connexió real provada.');
 notes.push('La comunicació HMI no es suma com a dispositiu PROFINET IO ni variador EtherNet/IP. Els consums declarats a 24 V no inclouen tots els possibles accessoris o càrregues transitòries.');
 return {enabled,kind,selected,candidates,qty,amps,unitmA,basis,source,missing,notes,complete:!!selected&&amps!==null&&missing.length===0};
}
return {catalogFiles,brands,sources,plcKind,isEligible,drivers,consumption,choose};
});
