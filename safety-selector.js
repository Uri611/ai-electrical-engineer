(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEESafety=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const catalogFiles=[['siemens-3sk.json',26],['schneider-xpsu.json',20],['omron-safety.json',21],['schneider-mcm.json',1],['siemens-s71200g2-cpus.json',10],['siemens-s71200g2-accessoris.json',5],['siemens-s71500-cpus.json',26]];
const brands=['Siemens','Schneider Electric','Omron'];
const modes=['none','relay','controller','fplc'];
const devices={estop:'Parada d’emergència',guard:'Porta / final de cursa de seguretat',light:'Barrera òptica / escàner',other:'Altres / bloqueig / estora / comandament bimanual'};
const SRC={
 si:'https://sieportal.siemens.com/en-eg/products-services/10143262',
 si2:'https://sieportal.siemens.com/en-tw/products-services/10121742?tree=CatalogTree',
 se:'https://www.se.com/es/es/faqs/FAQ000240332/',
 seAF:'https://iportal.se.com/Contents/docs/SQD-XPSUAF13AP_DATASHEET.PDF',
 seAK:'https://shop.se.com/pro/ca/en/product/safety-module-harmony-xpsu-cat-4-features-xpsuaf-with-pnp-or-npn-safety-mat-24v-ac-or-dc-screw/',
 om:'https://files.omron.eu/downloads/latest/manual/en/4022078-4_g9se_instruction_instruction_manual_en.pdf?v=2',
 g9sp:'https://industrial.omron.eu/en/products/g9sp-n',
 mcm:'https://download.se.com/files?p_Doc_Ref=DIA3ED2140901EN&p_File_name=Modicon+MCM+Modular+Safety+Controller+Catalog.pdf#page=20',
 g2:'https://docs.tia.siemens.cloud/r/fail_safe_modules_manual_collection_enus_21/device-specific-information/s7-1200-fail-safe-modules/s7-1200-g2-f-io/sm-1226-f-di-4x/f-dq-2x-2a-ppm/di-2x-24vdc/properties'
};
const notes=[
 'Preselecció de material, no disseny ni verificació de la funció de seguretat. No s’ha calculat PL, SIL, PFHd, categoria, DCavg, CCF, MTTFd, temps de resposta o distància de seguretat.',
 'Cada funció requereix avaluació de riscos, especificació de la funció, esquema i validació segons les normes aplicables (p. ex. ISO 13849-1/-2 o IEC 62061). El PLr/SIL es registra com a requisit, no es verifica ni es compara amb un nivell de la funció. La tria filtra només dades de maquinari; el nivell màxim d’un dispositiu no certifica el conjunt.',
 'Cal verificar el sensor exacte, detecció de curtcircuits, polsos OSSD, reset supervisat i EDM, càrrega inductiva de sortida, contactors/contactes de mirall, STO, parada, distàncies, cablatge, protecció, accessoris, programari i prova real.',
 'No es proposen connexions en sèrie, ponts, reset automàtic, temporitzacions, paràmetres ni agrupacions de dispositius. Les sortides de diagnòstic o E/S estàndard mai es compten com a E/S segures.'
];
const blank=v=>v==null||String(v).trim()==='';
const int=(v,min,max)=>!blank(v)&&Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max;
const requirement=v=>['PLr a','PLr b','PLr c','PLr d','PLr e','SIL 1','SIL 2','SIL 3'].includes(v);
const validBrand=b=>b==='auto'||brands.includes(b);
const byRef=(data,ref)=>data.find(p=>p.ref===ref&&p.verification==='manufacturer_catalog_or_manual');
const relayRefs=[
 ['3SK1111-1AB30','Siemens',3,SRC.si],['3SK1111-2AB30','Siemens',3,SRC.si],['3SK1121-1AB40','Siemens',3,SRC.si],['3SK1121-2AB40','Siemens',3,SRC.si],
 ['XPSUAF13AP','Schneider Electric',3,SRC.seAF],['XPSUAF13AC','Schneider Electric',3,SRC.seAF],['XPSUAK12AP','Schneider Electric',2,SRC.seAK],['XPSUAK12AC','Schneider Electric',2,SRC.seAK],
 ['G9SE-201','Omron',2,SRC.om],['G9SE-401','Omron',4,SRC.om]
];
function relays(data,row){
 let issues=[];const brand=row.brand??'auto',device=row.device,signal=row.signal,outputs=Number(row.outputs),qty=Number(row.qty);
 if(!validBrand(brand))issues.push('Fabricant no vàlid.');
 if(!int(row.qty,1,100))issues.push('Quantitat: 1–100 funcions idèntiques però independents.');
 if(!int(row.outputs,1,20))issues.push('Indica contactes NO de seguretat instantanis requerits per funció.');
 if(!['estop','guard','light'].includes(device))issues.push('Aquesta funció requereix estudi específic, no hi ha selector verificat.');
 if(!['nc2','ossd'].includes(signal)||device==='estop'&&signal!=='nc2'||device==='light'&&signal!=='ossd')issues.push('Defineix interfície compatible: dos contactes NC o dos OSSD PNP de sensor tipus 4; altres pendents.');
 if(!requirement(row.level))issues.push('Introdueix el PLr o SIL requerit que consta a l’avaluació de riscos.');
 if(row.reset!=='manual-edm')issues.push('Només es preseleccionen aplicacions amb rearme manual i supervisió d’actuadors EDM declarats.');
 if(row.stop!=='instant')issues.push('Parada amb sortides retardades o altres funcions: dimensió i validació específica pendents.');
 if(issues.length)return {row,issues,candidates:[],selected:null};
 const candidates=relayRefs.map(([ref,b,n,source])=>({product:byRef(data,ref),brand:b,outputs:n,source})).filter(c=>c.product?.manufacturer===c.brand&&c.product.instantaneousSafetyOutputs===c.outputs&&c.product.delayedSafetyOutputs===0&&(brand==='auto'||c.brand===brand)&&c.outputs>=outputs).sort((a,b)=>a.outputs-b.outputs||brands.indexOf(a.brand)-brands.indexOf(b.brand)||relayRefs.findIndex(x=>x[0]===a.product.ref)-relayRefs.findIndex(x=>x[0]===b.product.ref));
 const selected=row.preferred?candidates.find(c=>c.product.ref===row.preferred):candidates[0];
 if(!selected)issues.push(row.preferred?'La referència fixada no compleix els criteris declarats.':'No hi ha cap relé verificat amb aquests criteris; estudiar controlador o altres referències.');
 return {row,issues,candidates,selected:selected??null,qty};
}
const controllers=[
 ['3SK2112-1AA10','Siemens',10,2,'dual',SRC.si2],['3SK2112-2AA10','Siemens',10,2,'dual',SRC.si2],['3SK2122-1AA10','Siemens',20,4,'dual',SRC.si2],['3SK2122-2AA10','Siemens',20,4,'dual',SRC.si2],
 ['XPSMCMCP0802','Schneider Electric',8,2,'ossd-pair',SRC.mcm],
 ['G9SP-N10S','Omron',10,4,'pnp-channel',SRC.g9sp],['G9SP-N10D','Omron',10,16,'pnp-channel',SRC.g9sp],['G9SP-N20S','Omron',20,8,'pnp-channel',SRC.g9sp]
];
const units={'dual':'F-DQ de doble canal (3SK2)','ossd-pair':'Parells OSSD (MCM)','pnp-channel':'Canals F-DQ PNP físics (G9SP)'};
function controller(data,cfg){
 const issues=[],brand=cfg.brand??'auto',unit=cfg.unit,di=Number(cfg.di),dq=Number(cfg.dq);
 if(!validBrand(brand))issues.push('Fabricant no vàlid.');
 if(!int(cfg.di,1,1000)||!int(cfg.dq,1,1000))issues.push('Indica les E/S requerides segons l’arquitectura: F-DI físics i unitats de sortida.');
 if(!Object.hasOwn(units,unit))issues.push('Tria la unitat de sortida segons l’arquitectura. No es converteixen canals individuals en parells.');
 if(!requirement(cfg.level))issues.push('Indica el PLr o SIL requerit de l’avaluació de riscos.');
 if(cfg.confirmed!==true)issues.push('Confirma que el recompte inclou les entrades de sensor, diagnòstic/EDM i rearme requerides segons el disseny.');
 if(issues.length)return {issues,candidates:[],selected:null};
 const candidates=controllers.map(([ref,b,i,o,u,source])=>({product:byRef(data,ref),brand:b,di:i,dq:o,unit:u,source})).filter(c=>c.product?.manufacturer===c.brand&&c.unit===unit&&(brand==='auto'||c.brand===brand)&&c.di>=di&&c.dq>=dq&&
 (c.brand==='Siemens'?c.product.singleInputs===c.di&&c.product.dualSafetyOutputs===c.dq:c.brand==='Omron'?c.product.fdi===c.di&&c.product.fdq===c.dq:c.product.fdi===c.di&&c.product.ossdPairs===c.dq))
 .sort((a,b)=>(a.di-di+a.dq-dq)-(b.di-di+b.dq-dq)||a.product.ref.localeCompare(b.product.ref));
 const selected=cfg.preferred?candidates.find(c=>c.product.ref===cfg.preferred):candidates[0];
 if(!selected)issues.push('Cap unitat base verificada amb la combinació demanada. Ampliacions, altres tecnologies i recursos de configuració pendents; no es pressuposa una segona unitat.');
 return {issues,candidates,selected:selected??null};
}
function fplc(data,cfg){
 const issues=['PLC F: proposta d’arquitectura i referències de CPU; no s’ha dimensionat el PLC estàndard i F conjuntament, ni el bus, la memòria, PROFIsafe, llicències o recursos de seguretat. No s’afegeix cap CPU ni mòdul F automàticament.'];
 const family=cfg.family,di=Number(cfg.di),dq=Number(cfg.dq),good=int(cfg.di,1,1000)&&int(cfg.dq,1,1000)&&requirement(cfg.level)&&cfg.confirmed===true;
 if(!good)issues.push('Completa F-DI físics, F-DQ i PLr/SIL, i confirma el recompte incloent EDM/rearme.');
 let cpus=[],module=null,minimum=null;
 if(good&&family==='G2'){
   cpus=data.filter(p=>p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1200 G2'&&p.failSafeCPU===true&&p.category==='plc');
   module=byRef(data,'6ES7226-6ME50-0XB0');
   if(module?.fdiPhysical===4&&module?.fdq===2){
    minimum=Math.max(Math.ceil(di/4),Math.ceil(dq/2));
    cpus=cpus.filter(p=>p.expansionMax>=minimum&&p.bus5VmA>=module.bus5VmA*minimum);
   }else{module=null;cpus=[];}
   if(!cpus.length)issues.push('La cota inferior de mòduls F supera els recursos documentats o falten dades. Cal una arquitectura diferent.');
   issues.push('La cota inferior de mòduls G2 no és un dimensionament: 4 F-DI físics (màxim 2 parells 1oo2), 2 F-DQ i 2 DI estàndard que no s’han comptat com a F-DI. Confirmar assignació de canals i cicle.');
 }else if(good&&family==='S71500'){
   cpus=data.filter(p=>p.manufacturer==='Siemens'&&p.family==='SIMATIC S7-1500'&&p.failSafeCPU===true&&p.category==='plc');
   issues.push('S7-1500: només llista de CPU F documentades; F-I/O locals/remotes i arquitectura pendents, sense filtre de capacitat.');
 }else if(good)issues.push('Família F no disponible en aquesta versió.');
 return {issues,cpus,module,minimum,selected:null};
}
function select(data,cfg={}){
 const mode=cfg.mode??'none',out={mode,issues:[],rows:[],controller:null,fplc:null,items:[],notes,active:mode!=='none',partial:mode!=='none'};
 if(mode==='none')return out;
 if(!modes.includes(mode)){out.issues.push('Mode desconegut. Revisa els requisits.');return out;}
 if(cfg.assessed!==true){out.issues.push('Cal declarar que els requisits provenen d’una avaluació de riscos i especificació de la funció. No es proposa material.');return out;}
 if(mode==='relay'){
   if(!Array.isArray(cfg.rows)||!cfg.rows.length||cfg.rows.length>100){out.issues.push('Afegeix almenys una funció (màxim 100).');return out;}
   out.rows=cfg.rows.map(row=>relays(data,row??{}));
   out.items=out.rows.filter(r=>r.selected).map(r=>({product:r.selected.product,qty:r.qty,desc:'Relé de seguretat candidat · '+r.selected.brand}));
 }else if(mode==='controller'){
   out.controller=controller(data,cfg);if(out.controller.selected)out.items=[{product:out.controller.selected.product,qty:1,desc:'Controlador de seguretat candidat · '+out.controller.selected.brand}];
 }else out.fplc=fplc(data,cfg);
 return out;
}
return {catalogFiles,brands,modes,devices,units,select,relays,controller,fplc,SRC};
});
