/* AI Electrical Engineer: preliminary, documented 400 V inline soft-starter subset. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEESoftStarter=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const brands=['auto','Siemens','Schneider Electric'];
const number=v=>v===null||v===undefined||String(v).trim()===''?null:Number(String(v).trim().replace(',','.'));
const finite=v=>v!==null&&Number.isFinite(v);
function recommend(cfg,catalog){
 cfg=cfg||{};
 const products=Array.isArray(catalog)?catalog:catalog?.products;
 const out={selected:null,candidates:[],pending:[],notes:[],complete:false,protection:null,protectionOption:null,source:null,motorA:null,estimated:false};
 const pending=(...t)=>{out.pending.push(...t);return out};
 const manufacturer=cfg.softManufacturer??cfg.softBrand??'auto';
 const duty=cfg.softDuty;
 const A=number(cfg.plate??cfg.motorA),kw=number(cfg.kw),seconds=number(cfg.softStartSeconds??cfg.softSeconds),mult=number(cfg.softStartMultiplier??cfg.softMultiplier),starts=number(cfg.softStartsPerHour??cfg.softStarts),on=number(cfg.softOnPercent),ambient=number(cfg.softAmbientC),altitude=number(cfg.softAltitudeM);
 const service=cfg.softService??'S4';
 const supply=cfg.softControlSupply??'auto';
 const check=(v,lo,hi,label)=>{if(!finite(v)||v<lo||v>hi)out.pending.push(label)};
 if(!Array.isArray(products)||!products.length)return pending('No s’ha pogut carregar el catàleg d’arrencadors suaus.');
 if(!brands.includes(manufacturer))return pending('Marca o gamma sense dades verificades d’arrencador suau.');
 if(!['normal','heavy'].includes(duty))return pending('Defineix si l’arrencada és normal (classe 10) o exigent.');
 if(duty!=='normal')return pending('Arrencada exigent: dimensionament específic amb les corbes o el simulador oficial del fabricant; no es proposa una referència de classe 10.');
 if(!['S1','S4'].includes(service))return pending('Selecciona el servei del motor (S1 o S4).');
 if(!['auto','24dc','230ac'].includes(supply))return pending('Alimentació de control no reconeguda.');
 check(A,0.1,10000,'Introdueix la intensitat nominal de placa del motor (A). No es dimensiona l’arrencador a partir d’una estimació.');
 check(kw,0.01,10000,'Introdueix la potència nominal del motor (kW).');
 check(seconds,0.1,180,'Indica la durada màxima d’arrencada (s).');
 check(mult,1,10,'Indica el corrent màxim d’arrencada com a múltiple del corrent de placa (× In).');
 check(ambient,-25,40,'Temperatura de l’armari fora del rang verificat (−25…40 °C), o pendent d’indicar.');
 check(altitude,0,1000,'Altura d’instal·lació fora del rang verificat (≤ 1000 m), o pendent d’indicar.');
 if(service==='S4'){
  check(starts,1,1000,'Indica les arrencades màximes per hora.');
  check(on,0.1,100,'Indica el percentatge de temps en servei (S4).');
 }else{
  if(cfg.softSingleStart!==true&&cfg.softSingleStart!=='true')out.pending.push('S1: confirma una arrencada des de fred i funcionament continu posterior, sense arrencades repetitives.');
 }
 if(out.pending.length)return out;
 out.motorA=A;
 function compatible(p){
  if(p.category!=='arrencador-suau'||p.phases!==3||p.connection!=='inline'||p.duty!=='normal'||p.supplyMinVAC>400||p.supplyMaxVAC<400)return false;
  if(manufacturer!=='auto'&&p.manufacturer!==manufacturer)return false;
  if(![p.minMotorA,p.ratedA,p.ratedKW].every(v=>Number.isFinite(v)&&v>0))return false;
  if(A+1e-8<p.minMotorA||A>p.ratedA+1e-8||kw>p.ratedKW+1e-8)return false;
  if(supply==='24dc'&&p.controlSupply!=='24 V AC/DC'||supply==='230ac'&&p.controlSupply!=='110…230 V AC')return false;
  // 3RW40 manufacturer's normal-starting envelope: stand-alone, vertical, S4 30%, <=5/h.
  // No interpolation or extrapolation of class/duty ratings.
  if(p.manufacturer==='Siemens'&&p.family==='SIRIUS 3RW30')return service==='S4'&&mult<=3&&seconds<=3&&starts<=20&&on<=30&&cfg.softStopRequired!==true&&cfg.softStopRequired!=='true';
  if(p.manufacturer==='Siemens'&&p.family==='SIRIUS 3RW40')return service==='S4'&&mult<=3&&seconds<=10&&starts<=5&&on<=30;
  // ATS430 manufacturer's normal duty S1 and S4 cycle tables.
  if(p.manufacturer==='Schneider Electric'&&p.family==='Altivar Soft Starter ATS430'){
   if(service==='S1')return (mult<=3&&seconds<=46)||(mult<=4&&seconds<=23);
   return starts<=p.maxStartsS4&&on<=50&&((mult<=3&&seconds<=23)||(mult<=4&&seconds<=13));
  }
  return false;
 }
 out.candidates=products.filter(compatible).sort((a,b)=>a.ratedA-b.ratedA||a.ratedKW-b.ratedKW||a.ref.localeCompare(b.ref));
 // If auto, prioritize smallest adequate current rating, not a purported price.
 out.selected=out.candidates[0]??null;
 if(!out.selected)return pending('Cap referència al subconjunt del catàleg compleix simultàniament placa, potència, servei, corrent/temps d’arrencada i alimentació. Cal simulació o una altra gamma.');
 const p=out.selected;
 out.source=p.source;
 out.notes.push('Candidat preliminar de classe 10, 400 V trifàsic, connexió en línia, motor asíncron; no és un variador de freqüència.');
 out.notes.push('En el projecte real, comprova corba de parell i inèrcia, arrencada efectiva, temperatura i muntatge/ventilació indicats pel fabricant.');
 out.notes.push('El PLC necessita com a mínim una ordre de marxa i un retorn d’estat/fallada cablejats; comprovacions de senyals, permisos i seguretat pendents.');
 if(p.externalOverloadRequired){
  out.pending.push('3RW30: protecció tèrmica externa obligatòria, ajustada a la placa del motor. No disposa de limitació activa de corrent ni parada suau; confirma que l’arrencada real compleix 3× In / 3 s i càrrega mínima '+p.minMotorA+' A.');
 }
 if(supply==='auto')out.pending.push('Confirma que hi ha l’alimentació de control '+p.controlSupply+'.');
 // A documented coordination combination is informational only, not a fully selected protection.
 if(p.protectionOption){
  out.protectionOption=p.protectionOption;
  out.pending.push('Protecció de línia: la taula del fabricant documenta '+p.protectionOption.ref+' (coordinació tipus 1 a 400 V, Iq '+p.protectionOption.iqKA+' kA); verificar calibre/ajust, cable, Ik mín./màxim i aplicació abans d’incorporar-la.');
 }else out.pending.push('Protecció de línia i accessoris: seleccionar la combinació de coordinació del fabricant (tipus 1 o 2) segons Ik i cable.');
 out.pending.push('Validar contactor de línia si l’aplicació el requereix; no s’afegeix automàticament.');
 return out;
}
return {recommend,brands};
});
