(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEEPower=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const catalogFiles=[['siemens-sitop6200.json',18],['siemens-sitop-altres.json',18],['schneider-phaseo.json',23],['schneider-phaseo-altres.json',19],['omron-psu.json',97]];
const brands=['Siemens','Schneider Electric','Omron'];
const cpu1212='https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/technical-specifications/cpu-1212c/power-supply-and-sensor-power';
const cpu1214='https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/technical-specifications/cpu-1214c/power-supply-and-sensor-power';
const coilSource='https://simplicityhub.siemens.com/id/en/products/sirius-power-contactor-ac-3eac-3-7-a-3-kw-400-v-3-pole-24-v-dc-auxiliary-contacts-1-prod0000096081';
const g1root='https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/technical-specifications/';
const cpuBudget={
 '6ES7212-1AG50-0XB0':[700,cpu1212],'6ES7212-1HG50-0XB0':[765,cpu1212],
 '6ES7214-1AH50-0XB0':[1000,cpu1214],'6ES7214-1HH50-0XB0':[1100,cpu1214]
};
for(const [model,ma,refs,tail] of [
 ['1211c',900,['6ES7211-1AE40-0XB0','6ES7211-1HE40-0XB0'],'power-supply-and-sensor-power'],
 ['1212c',1200,['6ES7212-1AE40-0XB0','6ES7212-1HE40-0XB0'],'power-supply-and-sensor-power'],
 ['1214c',1500,['6ES7214-1AG40-0XB0','6ES7214-1HG40-0XB0'],'power-supply-and-power-sensor'],
 ['1215c',1500,['6ES7215-1AG40-0XB0','6ES7215-1HG40-0XB0'],'power-supply-and-sensor-power-cpu-1215c'],
 ['1217c',1600,['6ES7217-1AG40-0XB0'],'power-supply-and-sensor-power-cpu-1217c']
])for(const ref of refs)cpuBudget[ref]=[ma,g1root+'cpu-'+model+'/'+tail];
const blank=v=>v==null||String(v).trim()==='';
const val=v=>blank(v)?null:Number(v);
const valid=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const ceilmA=a=>Math.ceil(a*1000-1e-8)/1000;
const sePowers={
 TM221CE16T:[11,'https://download.se.com/files?p_Doc_Ref=TM221CE16T_DATASHEET_WW_en-WW'],
 TM221CE24T:[14,'https://www.se.com/uk/en/product/TM221CE24T/controller-m221-24-io-transistor-pnp-ethernet/'],
 TM221CE40T:[17,'https://www.se.com/uk/en/product/TM221CE40T/controller-m221-40-io-transistor-pnp-ethernet/'],
 TM221M16T:[22,'https://shop.se.com/pro/ae/en/product/tm221m16t-logic-controller-modicon-m221-16-io-8-di-8-do-transistor-pnp/'],
 TM221M16R:[22.5,'https://shop.se.com/pro/ae/en/product/tm221m16r-logic-controller-modicon-m221-16-io-relay/'],
 TM221ME16TG:[22.9,'https://shop.se.com/pro/ae/en/product/tm221me16tg-logic-controller-modicon-m221-16-io-transistor-pnp-ethernet-spring/'],
 TM241CE24T:[40.4,'https://shop.se.com/pro/ae/en/product/tm241ce24t-logic-controller-modicon-m241-24-io-transistor-pnp-ethernet/'],
 TM241C24T:[40.4,'https://shop.se.com/pro/ae/en/product/tm241c24t-logic-controller-modicon-m241-24-io-transistor-pnp/'],
 TM241CE40T:[40.4,'https://download.se.com/files?p_Doc_Ref=TM241CE40T_DATASHEET_WW_en-WW'],
 TM241CEC24T:[40.4,'https://download.se.com/files?p_Doc_Ref=TM241CEC24T_DATASHEET_WW_en-WW'],
 TM251MESE:[40.4,'https://download.se.com/files?p_Doc_Ref=TM251MESE_DATASHEET_WW_en-WW'],
 TM251MESC:[40.4,'https://download.se.com/files?p_Doc_Ref=TM251MESC_DATASHEET_WW_en-WW']
};
const nxPowers={'NX1P2-1140DT':7.05,'NX1P2-1140DT1':6.85,'NX1P2-1040DT':7.05,'NX1P2-1040DT1':6.85,'NX1P2-9024DT':6.7,'NX1P2-9024DT1':6.4};
const cpSource='https://assets.omron.eu/downloads/latest/datasheet/en/p145_cp2e_datasheet_en.pdf#page=10';
const nxSource='https://assets.omron.eu/downloads/latest/datasheet/en/i179e_nx1p-series_machine_controller_datasheet_en.pdf#page=2';
function plcLoad(ref){
 const b=cpuBudget[ref];
 if(b)return {label:'PLC '+ref+' (CPU i tots els accessoris del bus; pressupost de manual)',amps:b[0]/1000,source:b[1]};
 const se=sePowers[ref];if(se)return {label:'PLC '+ref+' · '+se[0]+' W amb el màxim d’ampliacions, a 24 V',amps:ceilmA(se[0]/24),source:se[1]};
 const cp=/^CP2E-(?:N(?:14|20|30|40|60)D(?:R|T|T1)|S(?:30|40|60)DT1?)-D$/.exec(ref??'');
 if(cp){const w=/CP2E-N(?:14|20)/.test(ref)?13:20;return {label:'PLC '+ref+' · '+w+' W màxim amb configuració d’ampliacions, a 24 V',amps:ceilmA(w/24),source:cpSource};}
 if(Object.hasOwn(nxPowers,ref)){const w=nxPowers[ref]+10/.8;return {label:'PLC '+ref+' · CPU '+nxPowers[ref]+' W + bus màx. 10 W / 80% eficiència; no inclou alimentació de camp',amps:ceilmA(w/24),source:nxSource};}
 return {label:ref?'PLC '+ref+' · consum extern pendent de fitxa':'PLC · selecció pendent',amps:null};
}
function coilLoad(rows,expected){
 if(!Number.isInteger(expected)||expected<0||!Array.isArray(rows)||rows.length!==expected)return {label:'Bobines dels motors directes · pendent de seleccionar',amps:null};
 if(expected===0)return {label:'Bobines dels motors directes · cap',amps:0};
 const refs=rows.map(r=>r?.contactor?.ref);
 if(refs.every(ref=>ref==='3RT2015-1BB41'))return {label:expected+' × 3RT2015-1BB41 · 4 W/bobina a 24 V, totes simultànies',amps:ceilmA(expected*4/24),source:coilSource};
 const coils=rows.map(r=>{const c=r?.contactor;if(c?.ref==='3RT2015-1BB41')return {ref:c.ref,w:4,source:coilSource};if(!c||!valid(c.coilPowerW24V,0.01,10000)||typeof c.coilPowerSourceUrl!=='string'||!/^https:\/\/(?:www\.se\.com|download\.se\.com|productinfo\.se\.com|industrial\.omron\.eu|assets\.omron\.eu|files\.omron\.eu|www\.ia\.omron\.com|sieportal\.siemens\.com|cache\.industry\.siemens\.com|simplicityhub\.siemens\.com)\//.test(c.coilPowerSourceUrl))return null;return {ref:c.ref,w:c.coilPowerW24V,source:c.coilPowerSourceUrl};});
 if(coils.some(c=>!c))return {label:'Bobines directes ('+refs.map(r=>r||'pendent').join(', ')+') · consum pendent de fitxa',amps:null};
 const groups={};for(const c of coils){groups[c.ref]??={w:c.w,n:0};groups[c.ref].n++;}
 const watts=coils.reduce((n,c)=>n+c.w,0),sources=[...new Set(coils.map(c=>c.source))];
 return {label:'Bobines directes · '+Object.entries(groups).map(([ref,c])=>c.n+' × '+ref+' ('+c.w+' W)').join('; ')+' · tancament/manteniment declarat, totes simultànies a 24 V',amps:ceilmA(watts/24),source:sources.length===1?sources[0]:undefined};
}
function allowed(product,feed,brand){
 if(!product||product.category!=='font'||product.outputVDC!==24||!brands.includes(product.manufacturer)||brand!=='auto'&&brand!==product.manufacturer||!valid(product.outputA,0.01,1000)||product.lifecycle)return false;
 const phases=feed==='230-1'?1:feed==='400-3'?3:0,volts=phases===1?230:400;
 if(product.phases!==phases||!Number.isFinite(product.nominalACmin)||!Number.isFinite(product.nominalACmax)||volts<product.nominalACmin||volts>product.nominalACmax)return false;
 // Limit the automatic preselection to standard industrial DIN-rail families with explicit nominal AC range.
 if(product.manufacturer==='Siemens')return (product.family==='SITOP PSU6200'&&['standard','standard diagnostics'].includes(product.variant))||product.family==='SITOP PSU100C';
 if(product.manufacturer==='Schneider Electric')return ['Modicon ABLM','Modicon ABLS','Modicon ABLS E','Modicon ABLU'].includes(product.family);
 return ['S8VK-G','S8VK-S','S8VK-T'].includes(product.family)&&!product.variant;
}
function choose(products,config={},ctx={}){
 const missing=[],lines=[],notes=[];let hmiConflict=false;
 const mode=config.mode??(!blank(config.total)?'total':'budget');
 const feed=config.feed??'',brand=config.brand??'auto',reserve=val(config.reserve??20),available=val(config.available??100);
 const add=(label,amps,source)=>{lines.push({label,amps,source});if(amps===null)missing.push(label);};
 if(!['budget','total'].includes(mode))missing.push('Mode de càlcul no vàlid.');
 if(mode==='total'){
  const total=val(config.total);add('Consum total declarat (totes les càrregues de la font)',valid(total,0.001,10000)?total:null);
  if(ctx.soft?.active){notes.push('El consum total declarat ha d’incloure comandaments d’arrencadors suaus i interfícies a 24 V; no se sumen dues vegades.');if(!valid(ctx.soft.amps,0,10000))missing.push('Consum de comandament dels arrencadors suaus pendent; declara’l a Motors.');else if(total!==null&&total<ctx.soft.amps+(ctx.hmi?.amps??0)+(ctx.safety?.amps??0)+(ctx.network?.amps??0))missing.push('Consum total inferior al subtotal conegut de comandaments i altres equips.');}
  if(ctx.hmi?.enabled){notes.push('El mode total ha d’incloure la HMI seleccionada; no s’hi suma dues vegades.');if(ctx.hmi.amps!=null&&total!==null&&total<ctx.hmi.amps)missing.push('El consum total declarat és inferior al consum conegut de la HMI.');}
  if(ctx.safety?.active){notes.push('El consum total declarat ha d’incloure els equips de seguretat i la HMI, si n’hi ha; no se sumen dues vegades.');if(!valid(ctx.safety.amps,0.001,10000))missing.push('Consum de seguretat pendent.');else if(total!==null&&total<ctx.safety.amps+(ctx.hmi?.amps??0))missing.push('El consum total és inferior al subtotal conegut de seguretat i HMI.');}
  if(ctx.relay?.active){notes.push('El consum total declarat ha d’incloure les bobines dels relés d’interfície; no se sumen dues vegades.');if(!valid(ctx.relay.amps,0.001,10000))missing.push('Consum dels relés d’interfície pendent.');else if(total!==null&&total<ctx.relay.amps+(ctx.hmi?.amps??0)+(ctx.safety?.amps??0)+(ctx.network?.amps??0)+(ctx.soft?.amps??0))missing.push('Consum total inferior al subtotal conegut, incloses les bobines dels relés d’interfície.');}
  if(ctx.network?.active){notes.push('El consum total declarat ha d’incloure el switch de xarxa, si n’hi ha. No se suma dues vegades.');if(!valid(ctx.network.amps,0.001,10000))missing.push('Consum del switch pendent.');else if(total!==null&&total<ctx.network.amps+(ctx.hmi?.enabled?ctx.hmi.amps??0:0)+(ctx.safety?.active?ctx.safety.amps??0:0))missing.push('El consum total és inferior al subtotal conegut de switch, seguretat i HMI.');}


 }else{
  const plc=plcLoad(ctx.cpuRef),coils=coilLoad(ctx.directRows,ctx.directCount);
  for(const [auto,override,title] of [[plc,config.plcManual,'PLC i mòduls (valor manual)'],[coils,config.coilManual,'Bobines dels motors directes (valor manual)']]){
   const n=val(override);
   if(blank(override))add(auto.label,auto.amps,auto.source);
   else add(title,valid(n,0,10000)?n:null);
  }
  if(!Array.isArray(config.loads)||!config.loads.length)missing.push('Revisa les càrregues externes; declara explícitament les que no existeixen.');
  if(ctx.hmi?.enabled){add(ctx.hmi.label??'HMI del projecte',ctx.hmi.amps??null,ctx.hmi.source);}
  if(ctx.safety?.active)add(ctx.safety.label??'Equips de seguretat · consum declarat',valid(ctx.safety.amps,0.001,10000)?ctx.safety.amps:null);
  if(ctx.soft?.active){add('Comandament dels arrencadors suaus i interfícies (declarat a Motors)',valid(ctx.soft.amps,0,10000)?ctx.soft.amps:null);notes.push('Aquest consum ja és a la línia automàtica; no el dupliquis en càrregues manuals.');}
  if(ctx.network?.active)add(ctx.network.label??'Switch del projecte',valid(ctx.network.amps,0.001,10000)?ctx.network.amps:null,ctx.network.source);
  if(ctx.relay?.active){add('Relés d’interfície · totes les bobines a 24 V (consum nominal)',valid(ctx.relay.amps,0.001,10000)?ctx.relay.amps:null);notes.push('No dupliquis les bobines en les càrregues manuals. Les càrregues externes als contactes s’han de declarar a part.');}
  for(const row of Array.isArray(config.loads)?config.loads:[]){
   if(ctx.relay?.active&&/^(relés i seguretat|relés d’interfície|reles de interfaz|relés)$/.test(String(row?.name??'').trim().toLowerCase())){if(!blank(row?.qty)&&Number(row.qty)!==0){hmiConflict=true;missing.push('La fila manual de relés pot duplicar les bobines seleccionades. Deixa-la buida o a 0; altres càrregues en una fila separada.');}continue;}
   if(ctx.network?.active&&String(row?.name??'').trim().toLowerCase()==='switches i comunicacions'){if(!blank(row?.qty)&&Number(row.qty)!==0){hmiConflict=true;missing.push('La fila manual Switches i comunicacions pot duplicar el switch seleccionat. Deixa-la buida o a 0; afegeix altres equips de comunicació en una altra fila.');}continue;}
   if(ctx.safety?.active&&String(row?.name??'').trim().toLowerCase()==='relés i seguretat'){if(!blank(row?.qty)&&Number(row.qty)!==0){hmiConflict=true;missing.push('La fila manual Relés i seguretat duplica el consum declarat al selector Seguretat. Deixa-la buida o a 0; afegeix relés normals en una altra fila.');}continue;}
   if(ctx.hmi?.enabled&&String(row?.name??'').trim().toLowerCase()==='pantalles hmi'){if(!blank(row?.qty)&&Number(row.qty)!==0){hmiConflict=true;missing.push('La fila manual Pantalles HMI duplica el selector HMI. Deixa-la buida o a 0; la pantalla ja es compta.');}continue;}
   const label=String(row?.name??'').trim()||'Càrrega sense nom',q=val(row?.qty),mA=val(row?.mA);
   const correct=Number.isInteger(q)&&valid(q,0,100000)&&(q===0||String(row?.name??'').trim().length>0)&& (q===0 ? blank(row?.mA)||valid(mA,0,1000000) : valid(mA,0.001,1000000));
   add(label+(correct?' · '+q+' × '+(q===0?'0':mA)+' mA':''),correct?ceilmA((q||0)*(mA||0)/1000):null);
  }
  if(config.confirmed!==true)missing.push('Confirma que totes les càrregues de 24 V estan incloses, també les alimentades externament dels mòduls i variadors.');
 }
 if(!['230-1','400-3'].includes(feed))missing.push('Tensió i fases disponibles a l’entrada de la font.');
 if(!['auto',...brands].includes(brand))missing.push('Fabricant no vàlid.');
 if(!valid(reserve,0,100))missing.push('Reserva entre 0 i 100%.');
 if(!valid(available,1,100))missing.push('Capacitat disponible entre 1 i 100% després de desclassificació.');
 const known=ceilmA(lines.reduce((sum,row)=>sum+(row.amps??0),0));
 const loadComplete=(!ctx.relay?.active||valid(ctx.relay.amps,0.001,10000))&&(!ctx.soft?.active||valid(ctx.soft.amps,0,10000))&&(!ctx.network?.active||valid(ctx.network.amps,0.001,10000))&&(!ctx.safety?.active||valid(ctx.safety.amps,0.001,10000))&&!hmiConflict&&lines.length>0&&lines.every(r=>r.amps!==null)&& (mode==='total'||config.confirmed===true)&&!(mode==='budget'&&(!Array.isArray(config.loads)||!config.loads.length));
 const load=loadComplete?known:null;
 if(load===0)missing.push('El consum declarat és zero; no es proposa cap font.');
 const required=load!==null&&valid(reserve,0,100)?ceilmA(load*(1+reserve/100)):null;
 const nominal=required!==null&&valid(available,1,100)?ceilmA(required*100/available):null;
 let candidates=[];
 const readyForCatalogue=!missing.length&&nominal>0;
 if(readyForCatalogue){
  candidates=(Array.isArray(products)?products:[]).filter(p=>allowed(p,feed,brand)&&p.outputA+1e-9>=nominal).sort((a,b)=>a.outputA-b.outputA||brands.indexOf(a.manufacturer)-brands.indexOf(b.manufacturer)||a.ref.localeCompare(b.ref));
  if(!candidates.length)missing.push('Cap font individual prou gran i compatible en les famílies automàtiques. No es pressuposa una connexió en paral·lel.');
 }
 const selected=candidates[0]??null;
 const alternatives=brands.filter(b=>b!==selected?.manufacturer).map(b=>candidates.find(p=>p.manufacturer===b)).filter(Boolean);
 notes.push('Reserva = consum × (1 + percentatge/100). Es compara amb la capacitat disponible després de la desclassificació declarada; no s’utilitza el boost temporal.');
 notes.push('No es dimensionen transitoris, pic d’arrencada, vida útil, proteccions primàries/secundàries, selectivitat, redundància, temps de manteniment ni condicions ambientals. Consulta corbes de desclassificació, ventilació, muntatge i manuals del candidat.');
 notes.push('El bus intern de 5 V i la potència dels motors de 400 V no són càrrega directa de la font. Si la CPU alimenta sensors, no els comptis dos cops; afegeix els consums de camp externs i les pèrdues pertinents.');
 return {mode,lines,known,load,required,nominal,selected,alternatives,missing,notes,reserve,available,complete:!!selected,readyForCatalogue,feed};
}
return {catalogFiles,brands,choose,plcLoad,coilLoad,allowed};
});
