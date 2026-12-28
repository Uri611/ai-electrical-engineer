(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEEAuxiliary=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const catalogFiles=[['siemens-5sy4.json',424],['siemens-5sy6.json',179],['schneider-ic60.json',141]];
const brands=['Siemens','Schneider Electric'];
const blank=v=>v==null||String(v).trim()==='';
const num=v=>blank(v)?null:Number(v);
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const si1='https://support.industry.siemens.com/cs/attachments/109765577/A5E44623264-2-76_MANUAL_SITOP-PSU6200-1AC_en-US.pdf';
const si3='https://cache.industry.siemens.com/dl/files/191/109990191/att_1333042/v1/A5E44623402-4-76_MANUAL_SITOP-PSU6200-3AC_en-US.pdf#page=44';
const se='https://download.se.com/files?p_Doc_Ref=DIA3ED2170401EN&p_File_name=Modicon+ABL+Power+supply+for+industrial+use_Rail+mounting.pdf';
const rules={};
function psu(refs,phase,allowed,source){for(const ref of refs)rules[ref]={phase,allowed,source}}
psu(['6EP3331-7SB00-0AX0','6EP3332-7SB00-0AX0'],1,[['C',6]],'https://support.industry.siemens.com/cs/attachments/109765578/A5E44397119-2-76_MANUAL_SITOP-PSU6200-1ph-30W-60W_en-US.pdf#page=26');
psu(['6EP3333-7LB00-0AX0','6EP3333-7SB00-0AX0','6EP3333-7SC00-0AX0'],1,[['C',6]],si1);
psu(['6EP3334-7SB00-3AX0','6EP3334-7SC00-3AX0','6EP3336-7SB00-3AX0','6EP3336-7SC00-3AX0'],1,[['C',10]],si1);
psu(['6EP3337-7SB00-3AX0'],1,[['C',10],['C',13],['C',16]],'https://sieportal.siemens.com/en-gb/products-services/10348690');
psu(['6EP3433-7SB00-0AX0','6EP3433-7SC00-0AX0'],3,[4,6,8,10].map(a=>['C',a]),si3);
psu(['6EP3434-7SB00-3AX0','6EP3436-7SB00-3AX0','6EP3437-7SB00-3AX0','6EP3434-7SC00-3AX0','6EP3436-7SC00-3AX0','6EP3437-7SC00-3AX0'],3,[4,6,8,10,13,16].map(a=>['C',a]),si3);
for(const [refs,allowed,page] of [
 [['ABLM1A24004','ABLM1A24006'],[['B',2],['C',2]],9],[['ABLM1A24012'],[['B',4],['C',4]],9],[['ABLM1A24025'],[['C',6],['B',10]],9],
 [['ABLS1A24021','ABLS1A24038'],[['C',6],['B',10]],11],[['ABLS1A24031'],[['C',10],['B',13]],11],
 [['ABLS1A24050'],[['C',13]],11],[['ABLS1A24100'],[['B',6],['C',6]],11],[['ABLS1A24200'],[['C',13],['B',16]],11]
])psu(refs,1,allowed,se+'#page='+page);
const dcRefs={
 '5SY4101-5':[1,'https://simplicityhub.siemens.com/vn/en/products/betagard-miniature-circuit-breaker-230400-v-10ka-1-pole-a-1-a-d70-mm-prod0000127513'],
 '5SY4102-5':[2,'https://support.industry.siemens.com/teddatasheet/?caller=SIOS&format=pdf&language=de&mlfbs=5SY4102-5#page=1'],
 '5SY4104-5':[4,'https://support.industry.siemens.com/teddatasheet/?caller=SIOS&format=pdf&language=en&mlfbs=5SY4104-5#page=1'],
 '5SY4106-5':[6,'https://support.industry.siemens.com/teddatasheet/?caller=SIOS&format=pdf&language=en&mlfbs=5SY4106-5#page=1'],
 '5SY4110-5':[10,'https://simplicityhub.siemens.com/vn/en/products/betagard-miniature-circuit-breaker-230400-v-10ka-1-pole-a-10-a-d70-mm-prod0000127528']
};
const dcGuide='https://cache.industry.siemens.com/dl/files/655/109745655/att_1292877/v1/SITOP_KT10_1_complete_English.pdf#page=440';
function acCompatible(p,brand,voltage,poles,curve,inA,ik){
 if(!p||p.manufacturer!==brand||p.category!=='magnetotermic'||p.poles!==poles||p.curve!==curve||p.ratedA!==inA||!finite(p.breakingCapacityIcnKA,ik,100)||p.lifecycle)return false;
 if(brand==='Siemens')return ['SENTRON 5SY4','SENTRON 5SY6'].includes(p.family)&&(voltage===230?['230','230/400'].includes(p.voltageVac)||p.poles==='2P'&&p.voltageVac==='400':p.voltageVac==='400');
 // The recorded Icn is used, not the higher Icu. For bipolar AC use the
 // industrial two-pole device whose documented AC rating covers 400 V.
 return ['Acti9 iC60N','Acti9 iC60H'].includes(p.family)&&(voltage===230?['1P+N','2P'].includes(p.poles)&&['220–240','380–415'].includes(p.icuVoltageVac):p.icuVoltageVac==='380–415');
}
function branch(products,brand,raw,voltage,limits={}){
 const b=raw??{},ib=limits.ib??num(b.ib),inA=num(b.inA),iz=num(b.iz),ik=num(b.ik),poles=b.poles,curve=b.curve;
 const errors=[];
 if(!['1P+N','2P','3P'].includes(poles)||voltage===230&&poles==='3P'||voltage===400&&poles!=='3P')errors.push('Pols compatibles amb el circuit pendents.');
 if(!['B','C'].includes(curve))errors.push('Corba B/C pendent de verificar.');
 if(!finite(ib,.001,1000)||!finite(inA,.001,1000)||!finite(iz,.001,1000)||ib>inA||inA>iz)errors.push('Cal complir Ib ≤ In ≤ Iz amb corrents verificats.');
 if(!finite(ik,.001,100))errors.push('Ik màxima al punt de protecció pendent.');
 if(b.confirmed!==true)errors.push('Cal verificar desconnexió, arrencada, cablejat, poder de tall i coordinació.');
 if(limits.maxA!=null&&inA>limits.maxA)errors.push('Calibre superior al límit documentat de l’equip.');
 if(limits.allowed&&!limits.allowed.some(([c,a])=>c===curve&&a===inA))errors.push('Calibre/corba no documentat en el subconjunt del fabricant.');
 if(errors.length)return {errors,selected:null};
 const selected=products.filter(p=>acCompatible(p,brand,voltage,poles,curve,inA,ik)).sort((a,b)=>a.breakingCapacityIcnKA-b.breakingCapacityIcnKA||a.ref.localeCompare(b.ref))[0]??null;
 if(!selected)errors.push('Cap magnetotèrmic AC verificat de la marca compleix els criteris declarats.');
 return {selected,errors};
}
function choose(products,config={},power=null){
 const c=config??{},items=[],groups=[],pending=[],notes=[];
 const add=(p,qty,group,usage,description)=>{if(p)items.push({product:p,qty,group,usage,description})};
 const group=(label,errors,notes=[])=>{groups.push({label,errors,notes});pending.push(...errors.map(e=>label+': '+e))};
 const byRef=ref=>products.find(p=>p.ref===ref);
 const brand=c.brand??'Siemens',validBrand=brands.includes(brand);
 const voltage230=c.ac230===true,ps=c.psu??{},so=c.socket??{},fa=c.fan??{},dc=c.dc??{};
 if(![ps,so,fa,dc].some(s=>s.enabled===true))return {enabled:false,items,groups,pending,notes,complete:true};
 if(ps.enabled){
  const e=[],n=[],f=power?.selected,rule=f?rules[f.ref]:null;
  if(!f)e.push('Primer cal seleccionar i dimensionar la font a l’apartat Font 24 V.');
  else if(!rule&&ps.manual!==true)e.push('No hi ha protecció d’entrada documentada per a '+f.ref+' al selector; declara una combinació verificada o deixa-ho pendent.');
  else{
   const volts=power.feed==='230-1'?230:power.feed==='400-3'?400:0;
   if(!volts||rule&&rule.phase!==(volts===230?1:3))e.push('Alimentació de la font incompatible amb la documentació.');
   else if(!validBrand)e.push('Fabricant de protecció no vàlid.');
   else{
    let b={...ps},allowed=rule?.allowed;
    if(rule){n.push('Font '+f.ref+' · combinacions contrastades: '+allowed.map(([curve,a])=>curve+a+' A').join(', ')+'.');n.push(rule.source);
     if(allowed.length===1&&blank(b.inA)&&blank(b.curve)){b.inA=allowed[0][1];b.curve=allowed[0][0];}
    }else n.push('Combinació manual declarada: comprova la fitxa exacta de '+f.ref+'.');
    const r=branch(products,brand,b,volts,allowed?{allowed}:{});
    e.push(...r.errors);if(r.selected)add(r.selected,1,'Serveis auxiliars AC','Protecció de font 24 V','Magnetotèrmic d’entrada de la font '+f.ref+' · candidat');
   }
  }
  group('Protecció de font',e,n);
 }
 if(so.enabled){
  const e=[],n=[];
  const socket=products.find(p=>p.category==='endoll-quadre'&&p.manufacturer===brand);
  if(!voltage230)e.push('Cal confirmar una alimentació de servei 230 V L–N amb PE.');
  if(!socket)e.push('Endoll de servei de la marca no verificat.');
  if(voltage230&&socket)add(socket,1,'Serveis auxiliars AC','Endoll de servei','Endoll de quadre 2P+T · 16 A');
  if(so.rcd==='covered'){
   if(so.rcdConfirmed!==true)e.push('Cal verificar cobertura i coordinació del diferencial de ≤30 mA del circuit de l’endoll.');
   else if(voltage230&&socket){const r=branch(products,brand,so,230,{maxA:socket.ratedA});e.push(...r.errors);if(r.selected)add(r.selected,1,'Serveis auxiliars AC','Endoll de servei','Magnetotèrmic dedicat a l’endoll · candidat');}
  }else if(so.rcd==='dedicated'){
   const inA=num(so.inA),iz=num(so.iz),ib=num(so.ib),ik=num(so.ik);
   if(!finite(ib,.001,16)||!finite(inA,.001,16)||!finite(iz,.001,1000)||ib>inA||inA>iz||!finite(ik,.001,100)||so.confirmed!==true||so.rcdConfirmed!==true||so.poles!=='1P+N'||!['B','C'].includes(so.curve))e.push('RCBO: declara Ib/In/Iz, Ik, 1P+N, corba i confirma tipus A 30 mA i coordinació.');
   else if(voltage230&&socket){
    const rcbo=products.find(p=>p.category==='rcbo-servei'&&p.manufacturer===brand&&p.poles===so.poles&&p.ratedA===inA&&p.curve===so.curve&&p.residualmA===30&&p.rcdType==='A'&&p.breakingCapacityIcnKA>=ik);
    if(rcbo)add(rcbo,1,'Serveis auxiliars AC','Endoll de servei','Magnetotèrmic diferencial RCBO · 30 mA, tipus A · candidat');
    else e.push('Cap RCBO verificat de la marca coincideix amb els requisits. No se substitueix per un MCB sense diferencial.');
   }
  }else e.push('Protecció diferencial de ≤30 mA de l’endoll pendent (circuit de servei de màquina, ≤20 A).');
  n.push('No es pressuposa una presa de 230 V en una xarxa trifàsica sense neutre. Cal validar PE, desconnexió i diferencial.');n.push('https://www.eaton.com/content/dam/eaton/markets/machinebuilding/service-and-support/documents/eaton-EN60204-1-whitepaper-wp800001-en.pdf#page=5');
  group('Endoll de servei',e,n);
 }
 if(fa.enabled){
  const e=[],n=[],qty=num(fa.qty),required=num(fa.flow),fans=products.filter(p=>p.category==='ventilador-quadre'&&p.supplyVAC===230);
  let fan=null;
  if(!voltage230)e.push('Alimentació de ventilació 230 V L–N pendent.');
  if(!Number.isInteger(qty)||!finite(qty,1,10))e.push('Quantitat de ventiladors (1–10) pendent.');
  if(fa.ref&&fa.ref!=='auto')fan=fans.find(p=>p.ref===fa.ref)??null;
  else if(finite(required,1,1000))fan=[...fans].filter(p=>p.pairedFlowM3h>=required).sort((a,b)=>a.pairedFlowM3h-b.pairedFlowM3h)[0]??null;
  if(!fan)e.push('Selecciona el model de ventilador o el cabal efectiu nominal requerit per parella.');
  const flowValid=required===null||finite(required,1,1000)&&!!fan&&fan.pairedFlowM3h>=required;
  if(fan&&!flowValid)e.push('El model no arriba al cabal per parella declarat.');
  const outlet=fan?byRef(fan.filterRef):null,thermo=byRef('3110000');
  if(fan&&outlet&&thermo&&voltage230&&Number.isInteger(qty)&&finite(qty,1,10)&&flowValid){
   add(fan,qty,'Ventilació','Ventilació de l’armari','Ventilador amb filtre · candidat');
   add(outlet,qty,'Ventilació','Ventilació de l’armari','Filtre de sortida compatible amb '+fan.ref);
   add(thermo,1,'Ventilació','Control de ventilació','Termòstat de control · contacte a verificar');
   n.push(fan.pairedFlowM3h+' m³/h per parella al punt de catàleg (50 Hz); no equival al cabal real del quadre.');
   const r=branch(products,brand,fa,230,{ib:fan.maxCurrentA*qty,maxA:fan.preFuseA});e.push(...r.errors);
   if(r.selected)add(r.selected,1,'Serveis auxiliars AC','Ventilació','Magnetotèrmic de ventilació · candidat');
   if(fa.switchConfirmed!==true)e.push('Comprova la maniobra del termòstat amb els pics, factor de potència i nombre de ventiladors; pot requerir relé/contactor.');
   if(fa.thermalConfirmed!==true)e.push('Cal validar la càrrega tèrmica, temperatura exterior, pressió, brutícia del filtre, mecanitzat i IP.');
   n.push('Per ara no es dibuixen ventiladors ni filtres sobre la placa: muntatge a l’envolupant i interferències pendents de disseny.');
  }else if(fan&&(!outlet||!thermo))e.push('Filtre de sortida o termòstat no verificats.');
  group('Ventilació del quadre',e,n);
 }
 if(dc.enabled){
  const e=[],n=[],rows=Array.isArray(dc.rows)?dc.rows:[],valid=rows.length>0&&rows.length<=8&&rows.every(r=>String(r.name??'').trim()&&finite(num(r.load),.001,100)&&finite(num(r.setting),.001,100)&&finite(num(r.iz),.001,100)&&num(r.load)<=num(r.setting)&&num(r.setting)<=num(r.iz));
  if(!valid)e.push('Declara 1–8 circuits amb nom i 0 < càrrega simultània ≤ calibre/llindar ≤ Iz verificats.');
  if(!power?.selected)e.push('Cal una font 24 V seleccionada i dimensionada.');
  if(dc.confirmed!==true)e.push('Cal verificar càrregues, caiguda de tensió, cablatge, pics i coordinació; no comptar els consums dues vegades a Font 24 V.');
  const sum=valid?rows.reduce((s,r)=>s+num(r.load),0):0,cap=power?.selected?.outputA*(power?.available??0)/100;
  if(valid&&power?.selected&&(!finite(power.load,.001,10000)||sum>power.load+1e-8||sum>cap+1e-8))e.push('La suma de càrregues dels circuits supera la càrrega declarada o capacitat disponible de la font.');
  if(!['electronic','mcb'].includes(dc.mode))e.push('Tipus de protecció de 24 V pendent.');
  if(valid&&dc.mode==='electronic'){
   const style=dc.style??'switch',compatible=products.filter(p=>p.category==='proteccio-electronica-24v'&&(style==='limiting'?p.tripMode==='limiting':p.tripMode==='switching')&&p.channels>=rows.length&&p.inputMaxA>=sum&&rows.every(r=>num(r.setting)>=p.thresholdMinA&&num(r.setting)<=p.thresholdMaxA&&(!p.stepA||Math.abs((num(r.setting)-p.thresholdMinA)/p.stepA-Math.round((num(r.setting)-p.thresholdMinA)/p.stepA))<1e-6))).sort((a,b)=>a.channels-b.channels||a.thresholdMaxA-b.thresholdMaxA||a.inputMaxA-b.inputMaxA);
   const p=compatible[0];
   if(!p)e.push('Cap mòdul electrònic verificat cobreix tots els canals i llindars indicats.');
   else{
    const overhead=num(dc.overheadA);
    if(!finite(overhead,.001,100)||!power?.selected||sum+overhead>power.load+1e-8||sum+overhead>cap+1e-8||sum+overhead>p.inputMaxA+1e-8)e.push('Declara consum propi verificat del mòdul (A), inclòs a la font, i comprova càrregues + consum propi.');
    n.push(p.ref+' · '+p.channels+' canals '+p.thresholdMinA+'–'+p.thresholdMaxA+' A, '+p.inputMaxA+' A totals màxims. No es pressuposen ponts en paral·lel.');
    if(p.typLossW)n.push('Pèrdues típiques nominals del mòdul: '+p.typLossW+' W (no és consum màxim garantit).');
    if(!e.length)add(p,1,'Distribució 24 V DC',rows.map(r=>String(r.name).trim()).join(', '),'Mòdul de protecció electrònica 24 V · candidat');
   }
  }else if(valid&&dc.mode==='mcb'){
   const globalOk=e.length===0;
   for(const r of rows){
    const inA=num(r.setting),min=num(r.faultMin),max=num(r.faultMax),ref=Object.keys(dcRefs).find(k=>dcRefs[k][0]===inA);
    const p=ref?byRef(ref):null,issues=[];
    if(!p)issues.push('Calibre DC corba A no verificat en el subconjunt Siemens (1, 2, 4, 6, 10 A).');
    if(!finite(min,5*inA,15000)||!finite(max,.001,15)||min>max*1000)issues.push('Corrent de defecte dinàmic mínim garantit ≥5×In i Ik màxima DC ≤15 kA pendents.');
    if(dc.tripConfirmed!==true)issues.push('Cal confirmar durada del corrent de defecte i corba de dispar DC real.');
    if(issues.length)e.push(...issues.map(x=>r.name+': '+x));
    else if(globalOk)add({...p,dcVoltageV:60,dcBreakingCapacityKA:15,dcSpecSource:dcRefs[ref][1]},1,'Distribució 24 V DC',String(r.name).trim(),'Magnetotèrmic unipolar 24 V DC · corba A '+inA+' A · candidat');
   }
   // Treat the group as incomplete rather than implying all branches protected.
   n.push('Siemens 5SY4 corba A, 60 V DC, 15 kA DC segons IEC 60947-2; no fer servir l’Icn AC per a DC. El llindar magnètic no prova la desconnexió amb una font limitada en corrent.');n.push(dcGuide);
  }
  n.push('Càrrega simultània declarada dels circuits: '+sum.toFixed(2)+' A. No és la suma nominal de calibres; comprova també el comportament en avaria.');
  group('Distribució +24 V DC',e,n);
 }
 return {enabled:true,items,groups,pending,notes,complete:pending.length===0};
}
return {catalogFiles,brands,choose,branch,rules,dcRefs,dcGuide};
});
