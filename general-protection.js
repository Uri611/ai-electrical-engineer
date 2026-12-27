/* Multibrand general-incomer preselector, 400 V AC three-phase only.
 * Not a fault study, cable calculation, coordination study or setting tool.
 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AEEGeneralProtection=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const catalogFiles=[['siemens-3va1.json',8],['siemens-3va1-general-extra.json',24],['siemens-5sy4.json',424],['siemens-5sy6.json',179],['siemens-3ld2.json',57],['siemens-5sv3.json',104],['siemens-5sv-ac-f.json',71]];
 const schneiderCatalogFiles=[['schneider-ic60.json',141],['schneider-iid.json',74],['schneider-general-extra.json',18]];
 const manufacturers=['Siemens','Schneider Electric'];
 const catalogFilesForManufacturer=(manufacturer='Siemens')=>manufacturer==='Siemens'?catalogFiles:manufacturer==='Schneider Electric'?schneiderCatalogFiles:[];
 const sources={
  schneiderMcb:'https://download.se.com/files?p_Doc_Ref=AENOR-iC60H-iC60N-Radinovo#page=3',
  schneiderMccb:'https://www.se.com/nl/en/product/C10N3TM100/',
  schneiderSwitch:'https://download.se.com/files?p_Doc_Ref=VBF3_DATASHEET_WW_en-WW',
  schneiderRcd:'https://www.se.com/uk/en/product/A9R21463/',
  sizing:'https://www.se.com/es/es/faqs/FAQ000283711/',
  mcb:'https://cache.industry.siemens.com/dl/files/638/109750638/att_1344156/v1/03_MiniatureCircuitBreakers_LV10_2025_EN_202412200158525809.pdf#page=12',
  mccb:'https://cache.industry.siemens.com/dl/files/637/109750637/att_959094/v1/LV10_042018_Chap02_EN_web_201808061237372074.pdf#page=33',
  switch:'https://cache.industry.siemens.com/dl/files/643/109750643/att_1309211/v1/08_SwitchDisconnectors_LV10_2025_EN_202412200212262800.pdf#page=28',
  rcd:'https://cache.industry.siemens.com/dl/files/639/109750639/att_1314886/v1/04_ResidualCurrentProtectiveDevices_LV10_2025_EN_202502101816178705.pdf#page=18',
  driveRcd:'https://support.industry.siemens.com/cs/attachments/109818116/G120C_op_instr_0725_en-US.pdf#page=85'
 };
 const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
 const readNumber=x=>(x===''||x==null)?null:Number(x);
 const refCmp=(a,b)=>a.ref.localeCompare(b.ref);
 function estimate(motorRows,expectedCount){
  if(!Array.isArray(motorRows)||motorRows.length!==expectedCount)return {known:false,amps:null,knownMotors:0,totalMotors:expectedCount,estimated:true};
  const amps=motorRows.map(r=>r.type==='directe'?r.motorA:r.type==='soft'?(r.softStarter&&!r.estimated?r.motorA:null):r.drive?.inputA);
  const known=amps.filter(positive).length;
  return {known:known===expectedCount,amps:known===expectedCount?amps.reduce((a,b)=>a+b,0):null,knownMotors:known,totalMotors:expectedCount,estimated:motorRows.some(r=>r.estimated||r.type!=='directe')};
 }
 function settings(raw={}){
  return {manufacturer:'Siemens',ib:'',iz:'',ikMax:'',ikMin:'',poles:'',breakerType:'auto',curve:'',switchMode:'pending',switchKW:'',rcdMode:'pending',rcdType:'',rcdSensitivity:'',rcdTrip:'',rcdDesign:false,...raw};
 }
 const obsolete=p=>/discontinued|obsolete|historical|legacy|end.of.life|descatalog/i.test(String(p.lifecycle??''));
 function breakerFits(p,s,ib,iz,ikMax){
  if(p.manufacturer!==s.manufacturer||obsolete(p)||!positive(p.ratedA)||p.ratedA<ib||p.ratedA>iz)return false;
  if(p.category==='magnetotermic'){
   if(s.breakerType==='mccb'||!['B','C','D'].includes(s.curve)||p.curve!==s.curve)return false;
   if(s.manufacturer==='Schneider Electric')return ['Acti9 iC60N','Acti9 iC60H'].includes(p.family)&&['3P','4P'].includes(s.poles)&&p.poles===s.poles&&p.icuVoltageVac==='380–415'&&positive(p.breakingCapacityIcnKA)&&p.breakingCapacityIcnKA>=ikMax;
   if(!['SENTRON 5SY4','SENTRON 5SY6'].includes(p.family))return false;
   return p.poles===s.poles&&['400','230/400'].includes(p.voltageVac)&&positive(p.breakingCapacityIcnKA)&&p.breakingCapacityIcnKA>=ikMax;
  }
  if(p.category==='mccb'){
   if(s.breakerType==='mcb'||(s.manufacturer==='Siemens'?p.family!=='SENTRON 3VA1':p.family!=='ComPacT NSX'||p.completeDevice!==true||p.tripUnit!=='TM-D')||!positive(p.breakingCapacity415VacIcuKA)||p.breakingCapacity415VacIcuKA<ikMax)return false;
   if(s.poles==='3P')return p.poles===3;
   if(s.poles==='3P+N')return p.poles===4&&p.neutralProtection==='unprotected';
   if(s.poles==='4P')return p.poles===4&&p.neutralProtection==='100%';
  }
  return false;
 }
 function choice(data,raw={},context={}){
  const s=settings(raw),ib=readNumber(s.ib),iz=readNumber(s.iz),ikMax=readNumber(s.ikMax),ikMin=readNumber(s.ikMin),switchKW=readNumber(s.switchKW),driveCount=context.driveCount??0,softCount=context.softCount??0;
  const r={breaker:null,breakerAlternatives:[],isolator:null,rcd:null,missing:[],notes:[],complete:false,settings:s,ib,iz,ikMax,ikMin};
  const finish=()=>{r.complete=!!r.breaker&&r.missing.length===0;return r};
  if(!manufacturers.includes(s.manufacturer)){r.missing.push('Fabricant sense cobertura verificada al selector de proteccions generals; no es substitueix automàticament per una altra marca.');return finish()}
  if(!positive(ib))r.missing.push('Corrent de disseny Ib verificat (A).');
  if(!positive(iz))r.missing.push('Intensitat admissible corregida del conductor Iz (A).');
  if(!positive(ikMax))r.missing.push('Corrent de curtcircuit prospectiu màxim Ik (kA) al punt de protecció.');
  if(ikMin!==null&&!positive(ikMin))r.missing.push('Ik mínima ha de ser positiva si s’indica.');
  if(positive(ib)&&positive(iz)&&ib>iz)r.missing.push('Ib supera Iz: cal revisar el disseny del conductor.');
  if(positive(ikMin)&&positive(ikMax)&&ikMin>ikMax)r.missing.push('Ik mínima no pot superar Ik màxima.');
  if(!['3P','3P+N','4P'].includes(s.poles))r.missing.push('Pols i protecció del neutre segons esquema verificat.');
  if(!['auto','mcb','mccb'].includes(s.breakerType))r.missing.push('Tipus d’interruptor no vàlid.');
  if(s.breakerType==='mcb'&&!['B','C','D'].includes(s.curve))r.missing.push('Corba B/C/D del magnetotèrmic, definida segons estudi.');
  if(r.missing.length)return finish();
  if(!Array.isArray(data)||data.some(p=>!p?.ref)||new Set(data.map(p=>p.ref)).size!==data.length){r.missing.push('Catàleg no vàlid o no disponible.');return finish()}
  // Conservative rating screening uses In rather than a guessed adjustable Ir.
  const sorted=data.filter(p=>breakerFits(p,s,ib,iz,ikMax)).sort((a,b)=>a.ratedA-b.ratedA||Number(b.category==='magnetotermic')-Number(a.category==='magnetotermic')||(b.breakingCapacityIcnKA??b.breakingCapacity415VacIcuKA)-(a.breakingCapacityIcnKA??a.breakingCapacity415VacIcuKA)||Number(b.tripUnit==='TM240 ATAM')-Number(a.tripUnit==='TM240 ATAM')||refCmp(a,b));
  r.breaker=sorted[0]??null;
  r.breakerAlternatives=sorted.slice(1,4);
  if(!r.breaker)r.missing.push('Cap interruptor del subconjunt compleix Ib ≤ In ≤ Iz, pols, corba seleccionada i poder de tall.');
  else{
   r.notes.push('Filtre de calibre conservador: Ib ≤ In ≤ Iz i poder de tall ≥ Ik màxima. No s’ha calculat I₂, energia passant, selectivitat, corrent d’arrencada, temperatura o desconnexió per defecte a terra.');
   if(r.breaker.category==='mccb')r.notes.push(r.breaker.family+': Icu a 415 V; verificar Ics, corba, regulacions Ir/Ii, posició de muntatge i desclassificació. No s’ha proposat cap consigna d’ajust.');
   else r.notes.push(r.breaker.family+': Icn segons IEC/EN 60898-1. Confirmar que la norma i la corba seleccionada són adequades per al quadre industrial i l’ús previst. No es compara Icn amb Icu com a equivalents.');
   if(s.manufacturer==='Schneider Electric')r.notes.push('Verificar l’estat comercial local de les referències Schneider; no s’afirma disponibilitat ni s’ha comprovat la coordinació de tots els dispositius.');
   if(s.poles==='3P+N')r.notes.push('Neutre seccionat, sense protecció pròpia de sobrecorrent. Només si l’estudi ho permet; no tallar mai PEN ni PE.');
   else if(s.poles==='4P')r.notes.push('Quatre pols protegits; verificar el dimensionament i el règim del neutre. No tallar mai PEN ni PE.');
  }
  if(ikMin===null)r.notes.push('Ik mínima i temps de desconnexió no comprovats; cal estudi del circuit.');
  else r.notes.push('Ik mínima declarada '+ikMin+' kA: no s’ha verificat contra la corba temps-corrent o el bucle de defecte.');
  if(s.switchMode==='pending')r.missing.push('Confirmar si cal seccionador general separat.');
  else if(['front','floor'].includes(s.switchMode)){
   if(!r.breaker)r.missing.push('Seccionador pendent del calibre de protecció general.');
   else if(!positive(switchKW))r.missing.push('Potència de maniobra AC-23A a 400 V verificada (kW) per seleccionar seccionador.');
   else{
    const poles=s.poles==='3P'?'3P':'3P+N';
    r.isolator=data.filter(p=>!obsolete(p)&&p.manufacturer===s.manufacturer&&p.category==='seccionador'&&(s.manufacturer==='Siemens'?p.family==='SENTRON 3LD2'&&p.voltageVac==='380–440':p.family==='TeSys Vario'&&p.lockable===true&&p.voltageVac==='400–415'&&positive(p.ac23aCurrentA)&&p.ac23aCurrentA>=r.breaker.ratedA&&positive(p.enclosedThermalA)&&p.enclosedThermalA>=r.breaker.ratedA)&&p.poles===poles&&p.mount===s.switchMode&&p.handleColor==='black'&&positive(p.ratedA)&&p.ratedA>=r.breaker.ratedA&&positive(p.ac23aKW)&&p.ac23aKW>=switchKW).sort((a,b)=>a.ratedA-b.ratedA||a.ac23aKW-b.ac23aKW||(a.auxiliaryContacts??0)-(b.auxiliaryContacts??0)||refCmp(a,b))[0]??null;
    if(!r.isolator)r.missing.push('Cap seccionador de '+s.manufacturer+' compleix pols, muntatge, intensitat i potència AC-23A indicats.');
    else r.notes.push(r.isolator.family+': Iu/AC-21A i potència nominal AC-23A són magnituds diferents. Candidat de maniobra, no protecció contra curtcircuit. Verificar Ie de l’ús real, Icw/Icm, coordinació amb protecció i muntatge amb bloqueig.');
   }
  }else if(s.switchMode==='not-required')r.notes.push('No es demana seccionador separat. Verificar que la funció d’aïllament i bloqueig està resolta.');
  else r.missing.push('Opció de seccionament no vàlida.');
  if(s.rcdMode==='pending')r.missing.push('Necessitat del diferencial general pendent de l’estudi de xarxa i defecte a terra.');
  else if(s.rcdMode==='not-required')r.notes.push('Diferencial general no requerit segons la declaració del projecte; no s’ha validat l’esquema de terra ni els circuits que requereixen diferencial.');
  else if(s.rcdMode==='specified'){
   if(driveCount>0)r.missing.push('Variadors presents: no es dimensiona automàticament un diferencial general compartit. Cal validar el tipus, dispositiu recomanat, corrents de fuga i agrupació segons fabricant (G120C: tipus B quan el manual ho exigeix).');
   else if(softCount>0)r.missing.push('Arrencadors suaus presents: cal verificar condicions i tipus de diferencial amb els manuals i l’estudi de terra abans de seleccionar-lo.');
   else if(!r.breaker)r.missing.push('Diferencial pendent de la protecció de sobrecorrent.');
   else if(s.poles==='3P')r.missing.push('Alimentació sense neutre: connexió i circuit de prova del diferencial no verificats en aquest selector.');
   else if(!s.rcdDesign||!['A','F','B','B+'].includes(s.rcdType)||!positive(readNumber(s.rcdSensitivity))||!['instantaneous','short-time delayed (K)','super-resistant K','SIGRES K','selective (S)','selective S'].includes(s.rcdTrip))r.missing.push('Cal declarar tipus, sensibilitat, retard i haver verificat els requisits del diferencial.');
   else{
    const sensitivity=readNumber(s.rcdSensitivity);
    r.rcd=data.filter(p=>!obsolete(p)&&p.manufacturer===s.manufacturer&&(s.manufacturer==='Siemens'?p.family==='SENTRON 5SV3'&&p.poles==='3P+N'&&['400','230–400'].includes(p.voltageVac):p.family==='Acti9 iID'&&p.poles===4&&p.voltageVac==='400'&&p.selectorVerified===true)&&p.category==='diferencial'&&p.overcurrentProtection===false&&p.type===s.rcdType&&p.trip===s.rcdTrip&&p.residualmA===sensitivity&&positive(p.ratedA)&&p.ratedA>=r.breaker.ratedA).sort((a,b)=>a.ratedA-b.ratedA||refCmp(a,b))[0]??null;
    if(!r.rcd)r.missing.push('Cap diferencial de '+s.manufacturer+' del catàleg coincideix amb tipus, retard, sensibilitat i calibre requerits.');
    else r.notes.push(r.rcd.family+' RCCB: no incorpora protecció de sobrecorrent. Verificar protecció assignada i poder condicional de curtcircuit amb la combinació exacta, corrent de fuga, IΔn, temps i selectivitat. No és una validació del diferencial.');
   }
  }else r.missing.push('Opció de diferencial no vàlida.');
  if(softCount>0)r.notes.push('Els arrencadors suaus requereixen verificar la protecció de línia i la coordinació a l’arrencada. La suma nominal de corrent no inclou el pic d’arrencada.');
  if(driveCount>0)r.notes.push('Els variadors conserven la seva protecció individual d’entrada. No s’ha verificat la coordinació de l’interruptor general amb aquests dispositius; consultar els manuals de cada fabricant.');
  return finish();
 }
 return {settings,choice,estimate,catalogFiles,schneiderCatalogFiles,catalogFilesForManufacturer,manufacturers,sources};
});
