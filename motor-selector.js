/* Multi-manufacturer motor material preselection for 400 V three-phase motors.
 * Design candidates only: not a certified feeder, wiring, or protection setting.
 * Protective-device table: Siemens A5E42806155A AG, 02/2025 §1.3.1.
 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AEEMotor=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const PROTECTION_SOURCE='https://support.industry.siemens.com/cs/attachments/109750343/G120C_protective_devices_prod_info_0225_en-US.pdf#page=5';
 const frameRank={S00:0,S0:1,S2:2,S3:3};
 const rule=(prefix,ratedA,minIccKA,maxIccKA,volumeM3)=>({prefix,ratedA,minIccKA,maxIccKA,volumeM3});
 // The manufacturer table lists allowed families; only exact matching catalogue items are returned.
 const AA=[rule('3RV2011-1JA',10,.16,65,null),rule('3RV2021-1JA',10,.16,65,null)];
 const A=[rule('3RV2011-4AA',16,.25,55,.03),rule('3RV2021-4AA',16,.25,55,.03)];
 const B=[rule('3RV2021-4EA',32,.48,65,.06),rule('3RV2031-4EA',32,.5,65,.06)];
 const C=[rule('3RV2031-4WA',52,.89,65,.14),rule('3RV2041-4JA',63,.98,65,.14)];
 const D22=[rule('3RV2031-4KA',73,1.14,65,.6),rule('3RV2032-4KA',73,1.14,65,.6),rule('3RV2041-4KA',75,1.17,65,.6),rule('3RV2042-4KA',75,1.17,65,.6)];
 const D30=[rule('3RV2041-4YA',93,1.56,65,.6),rule('3RV2042-4YA',93,1.56,65,.6)];
 const D3745=[rule('3RV2041-4MA',100,1.56,65,.6),rule('3RV2042-4MA',100,1.56,65,.6)];
 const rulesByModel={'11-8':AA,'12-3':AA,'13-2':AA,'14-3':AA,'15-8':AA,'17-5':A,'18-8':A,'21-3':B,'21-7':B,'22-6':C,'23-2':C,'23-8':C,'24-4':D22,'26-0':D30,'27-0':D3745,'28-4':D3745};
 const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
 const refOrder=(a,b)=>a.ref.localeCompare(b.ref);
 const bySize=(a,b)=>(frameRank[a.frameSize]??99)-(frameRank[b.frameSize]??99);
 const rvOK=p=>p.manufacturer==='Siemens'&&p.category==='guardamotor'&&/^3RV20[1-4][12]-/.test(p.ref)&&p.tripClass===10&&p.terminals==='screw'&&positive(p.minA)&&positive(p.maxA)&&p.maxA>=p.minA&&positive(p.ratedA)&&positive(p.breakingCapacity400VacKA);
 const starterBrands=['Siemens','Schneider Electric','Omron'];
 const starterBrand=(m,key)=>m[key]||m.starterManufacturer||'Siemens';
 const ratedProtector=p=>p.category==='guardamotor'&&p.poles===3&&p.technology==='thermal-magnetic'&&p.terminals==='screw'&&positive(p.minA)&&positive(p.maxA)&&p.maxA>=p.minA&&positive(p.ratedA)&&positive(p.breakingCapacity400VacKA);
 function chooseDirectProtection(rows,a,brand='Siemens'){
  const valid=p=>brand==='Siemens'?rvOK(p):p.manufacturer===brand&&ratedProtector(p)&&(brand==='Schneider Electric'?/^GV(?:2ME|2P|3P)\d{2}$/.test(p.ref):brand==='Omron'&&/^J7MN-[36][PR]-/.test(p.ref));
  return (rows??[]).filter(p=>valid(p)&&p.minA<=a&&p.maxA>=a).sort((x,y)=>x.maxA-y.maxA||(brand==='Siemens'?bySize(x,y)||(x.auxiliaryContacts??0)-(y.auxiliaryContacts??0):y.breakingCapacity400VacKA-x.breakingCapacity400VacKA)||refOrder(x,y))[0]??null;
 }
 function chooseContactor(rows,kw,a,brand='Siemens'){
  const valid=p=>p.manufacturer===brand&&p.category==='contactor'&&p.poles===3&&p.terminals==='screw'&&['DC','AC/DC electronic','24VDC'].includes(p.coilType)&&p.coilMinV<=24&&p.coilMaxV>=24&&['AC-3','AC-3/AC-3e'].includes(p.utilization)&&p.auxNO>=1&&positive(p.ratedA400Vac)&&positive(p.ratedKW400Vac)&&p.ratedA400Vac>=a&&p.ratedKW400Vac>=kw&&!/reversing/i.test(p.variant??'')&&(brand==='Siemens'?p.utilization==='AC-3/AC-3e':brand==='Schneider Electric'?/^LC1D/.test(p.ref)&&p.lifecycle!=='replacement advisory':brand==='Omron'&&/^J7KN[UA]-/.test(p.ref));
  return (rows??[]).filter(valid).sort((x,y)=>x.ratedA400Vac-y.ratedA400Vac||x.ratedKW400Vac-y.ratedKW400Vac||bySize(x,y)||(x.auxNO+x.auxNC)-(y.auxNO+y.auxNC)||refOrder(x,y))[0]??null;
 }
 function chooseDrive(rows,kw,a,duty,filter){
  const prefix=duty==='HO'?'ho':'lo';
  const power=prefix+'KW',output=prefix+'OutputA',input=prefix+'InputA';
  const drive=rows.filter(p=>p.manufacturer==='Siemens'&&p.family==='SINAMICS G120C'&&p.category==='variador'&&p.supplyPhases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400&&p.network==='PROFINET / EtherNet/IP'&&p.lineFilter===filter&&positive(p[power])&&positive(p[output])&&positive(p[input])&&p[power]>=kw&&p[output]>=a).sort((x,y)=>x[power]-y[power]||x[output]-y[output]||x[input]-y[input]||refOrder(x,y))[0]??null;
  return drive?{product:drive,powerKW:drive[power],outputA:drive[output],inputA:drive[input]}:null;
 }
 function chooseDriveProtection(rows,drive){
  const key=drive.product.ref.match(/^6SL3210-1KE(\d{2}-\d)[AU]F[12]$/)?.[1];
  const options=rulesByModel[key]??[];
  const eligible=options.flatMap(r=>rows.filter(p=>rvOK(p)&&p.ref.startsWith(r.prefix)&&p.ratedA===r.ratedA&&p.maxA>=drive.inputA).map(p=>({product:p,...r,maxIccKA:Math.min(r.maxIccKA,p.breakingCapacity400VacKA)})));
  return eligible.sort((x,y)=>x.ratedA-y.ratedA||Number(y.product.minA<=drive.inputA)-Number(x.product.minA<=drive.inputA)||bySize(x.product,y.product)||y.maxIccKA-x.maxIccKA||refOrder(x.product,y.product))[0]??null;
 }
 const PM_SOURCE='https://cache.industry.siemens.com/dl/files/009/109486009/att_1144653/v1/G120_PM240-2_protective_device_prod_info_0721.pdf?download=true#page=11';
 const ATV_SOURCE='https://ckm-content.se.com/ckmContent/sfc/servlet.shepherd/document/download/0691H00000CqN1fQAF#page=2';
 const FAMILIES={G120C:'Siemens G120C',G120:'Siemens G120 modular (PM240-2 + CU)',ATV320:'Schneider Altivar ATV320',ATV340:'Schneider Altivar ATV340',ATV630:'Schneider Altivar ATV630',MX2:'Omron MX2 V2',RX2:'Omron RX2'};
 const types=['directe',...Object.keys(FAMILIES)];
 function controlModes(type){
  if(type==='G120C'||type==='G120')return ['network','wired','pending'];
  if(type==='ATV340')return ['ethernet-ip','wired','pending'];
  if(types.includes(type)&&type!=='directe')return ['wired','pending'];
  return [];
 }
 function controlMode(type,raw){
  const modes=controlModes(type);
  if(!modes.length)return 'directe';
  if(raw==null||raw==='')return modes[0];
  return modes.includes(raw)?raw:'pending';
 }
 function plcNeeds(motors,plcConfig={}){
  const n={direct:0,wired:0,pn:0,eip:0,pending:0};
  for(const m of motors){
   if(m.type==='directe'){n.direct++;continue;}
   const mode=controlMode(m.type,m.controlMode);
   if(mode==='wired')n.wired++;
   else if(mode==='ethernet-ip')n.eip++;
   else if(mode==='network'){if(plcConfig.driveNetwork==='ethernet-ip')n.eip++;else n.pn++;}
   else n.pending++;
  }
  return n;
 }
 const PM_AA=[rule('3RV2011-1JA',10,null,65,.03),rule('3RV2021-1JA',10,null,65,.03)];
 const PM_A=[rule('3RV2031-4SA',14,null,65,.03),rule('3RV2011-4AA',16,null,55,.03),rule('3RV2021-4AA',16,null,55,.03)];
 const PM_B=[rule('3RV2021-4EA',32,null,55,.06),rule('3RV2031-4EA',32,null,65,.06)];
 const PM_C=[rule('3RV2031-4VA',45,null,65,.144)];
 const PM_D18=[rule('3RV2031-4JA',65,null,65,null),rule('3RV2032-4JA',65,null,65,null),rule('3RV2041-4JA',63,null,65,null),rule('3RV2042-4JA',63,null,65,null)];
 const PM_D22=[rule('3RV2031-4KA',73,null,65,null),rule('3RV2032-4KA',73,null,65,null),rule('3RV2041-4KA',75,null,65,null),rule('3RV2042-4KA',75,null,65,null)];
 const PM_D30=[rule('3RV2041-4YA',93,null,65,null),rule('3RV2042-4YA',93,null,65,null)];
 const PM_D37=[rule('3RV2041-4MA',100,null,65,null),rule('3RV2042-4MA',100,null,65,null)];
 const pmRules={'11-8':PM_AA,'12-3':PM_AA,'13-2':PM_A,'14-3':PM_A,'16-1':PM_A,'18-0':PM_A,'21-1':PM_B,'21-4':PM_B,'21-8':PM_B,'22-7':PM_C,'23-3':PM_C,'23-8':PM_D18,'24-5':PM_D22,'26-0':PM_D30,'27-5':PM_D37};
 const atvRules={U04:'GV2L07',U06:'GV2L08',U07:'GV2L08',U11:'GV2L10',U15:'GV2L14',U22:'GV2L14',U30:'GV2L16',U40:'GV2L16',U55:'GV2L22',U75:'GV3L32',D11:'GV3L40',D15:'GV3L50'};
 function choosePMProtection(rows,drive){
  const key=drive.product.ref.match(/^6SL3210-1PE(\d{2}-\d)[AU]L[01]$/)?.[1];
  const options=pmRules[key]??[];
  const eligible=options.flatMap(r=>rows.filter(p=>rvOK(p)&&p.ref.startsWith(r.prefix)&&p.ratedA===r.ratedA&&p.maxA>=drive.inputA).map(p=>({product:p,...r,maxIccKA:Math.min(r.maxIccKA,p.breakingCapacity400VacKA),source:PM_SOURCE})));
  return eligible.sort((x,y)=>x.ratedA-y.ratedA||Number(y.product.minA<=drive.inputA)-Number(x.product.minA<=drive.inputA)||bySize(x.product,y.product)||y.maxIccKA-x.maxIccKA||refOrder(x.product,y.product))[0]??null;
 }
 function chooseATVProtection(rows,drive){
  const key=drive.product.ref.match(/^ATV320([UD]\d{2})N4([BC])$/);
  if(!key)return null;
  if(['U55','U75','D11','D15'].includes(key[1])&&key[2]!=='B')return null;
  const ref=atvRules[key[1]];
  const product=rows.find(p=>p.ref===ref&&p.manufacturer==='Schneider Electric'&&p.category==='proteccio-variador'&&positive(p.ratedA));
  return product?{product,source:ATV_SOURCE,kind:'magnetic'}:null;
 }
 function normalizeDrive(p,power,output,input,ratingLabel,inputLabel,filterLabel){
  return {product:p,powerKW:power,outputA:output,inputA:positive(input)?input:null,ratingLabel,inputLabel,filterLabel};
 }
 function fits(d,kw,a){return positive(d.powerKW)&&positive(d.outputA)&&d.powerKW>=kw&&d.outputA>=a}
 function chooseOtherDrive(data,type,kw,a,duty,filter,formFactor){
  const lo=duty!=='HO';let rows=[];
  if(type==='G120'){
   const cu=(data.g120??[]).find(p=>p.ref==='6SL3244-0BB12-1FA0'&&p.category==='control-unit'&&p.network==='PROFINET / EtherNet/IP');
   if(!cu)return null;
   rows=(data.g120??[]).filter(p=>p.family==='SINAMICS G120 PM240-2'&&p.category==='power-module'&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400&&p.lineFilter===filter&&p.frameSize!=='FSG').map(p=>({...normalizeDrive(p,p[lo?'loKW':'hoKW'],p[lo?'loOutputA':'hoOutputA'],p[lo?'loInputA':'hoInputA'],lo?'LO':'HO','nominal entrada',filter==='class A'?'filtre classe A':'sense filtre'),controlUnit:cu}));
  }else if(type==='ATV320'){
   rows=(data.atv320??[]).filter(p=>p.family==='Altivar ATV320'&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400&&['book','compact'].includes(p.variant)&&(formFactor==='auto'||p.variant===formFactor)).map(p=>normalizeDrive(p,p.ratedKW,p.ratedOutputA,p.maximumInputA380V,'nominal · 150%/60 s','màxima entrada a 380 V','EMC integrat; '+p.variant));
  }else if(type==='ATV340'||type==='ATV630'){
   rows=(data.atv340??[]).filter(p=>p.family==='Altivar '+type&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400).map(p=>normalizeDrive(p,p[lo?'ndKW':'hdKW'],p[lo?'ndOutputA':'hdOutputA'],p[lo?'ndInputA380V':'hdInputA380V'],lo?'ND':'HD','entrada a 380 V segons catàleg','EMC a verificar'));
  }else if(type==='MX2'){
   rows=(data.omron??[]).filter(p=>p.family==='MX2 V2'&&p.phases===3&&p.voltageClassVAC===400).map(p=>normalizeDrive(p,p[lo?'ldKW':'ndKW'],p[lo?'ldOutputA':'ndOutputA'],null,lo?'LD':'ND','entrada pendent','sense filtre integrat'));
  }else if(type==='RX2'){
   rows=(data.omron??[]).filter(p=>p.family==='RX2'&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400).map(p=>normalizeDrive(p,p[lo?'ldKW':'ndKW'],p[lo?'ldOutputA':'ndOutputA'],p[lo?'ldInputA':'ndInputA'],lo?'LD':'ND','entrada segons catàleg',p.lineFilter==='integrated'?'filtre integrat':'EMC a verificar'));
  }
  return rows.filter(d=>fits(d,kw,a)).sort((x,y)=>x.powerKW-y.powerKW||x.outputA-y.outputA||Number(y.product.variant==='book')-Number(x.product.variant==='book')||(x.inputA??Infinity)-(y.inputA??Infinity)||refOrder(x.product,y.product))[0]??null;
 }
 function select(data,m){
  const kw=Number(m.kw),estimated=m.plate===''||m.plate==null,motorA=estimated?kw*1000/(Math.sqrt(3)*400*.90*.85):Number(m.plate);
  if(!positive(kw)||!positive(motorA)||!types.includes(m.type))throw Error('Dades de motor no vàlides');
  const result={name:String(m.name??''),kw,type:m.type,motorA,estimated,drive:null,protection:null,contactor:null,notes:[],missing:[],duty:m.duty==='HO'?'HO':'LO',filter:m.filter==='none'?'none':'class A',controlMode:controlMode(m.type,m.controlMode),formFactor:['book','compact'].includes(m.formFactor)?m.formFactor:'auto'};
  if(estimated)result.notes.push('Corrent estimat (cos φ 0,85, η 0,90); cal el valor real de placa.');
  if(m.type==='directe'){
   result.protectionManufacturer=starterBrand(m,'protectionManufacturer');
   result.contactorManufacturer=starterBrand(m,'contactorManufacturer');
   result.protection=chooseDirectProtection(data.protectors,motorA,result.protectionManufacturer);
   result.contactor=chooseContactor(data.contactors,kw,motorA,result.contactorManufacturer);
   if(!result.protection)result.missing.push('Guardamotor obligatori pendent ('+result.protectionManufacturer+'): cap rang magnetotèrmic verificat del catàleg cobreix el corrent.');
   if(!result.contactor)result.missing.push('Contactor pendent ('+result.contactorManufacturer+'): cap candidat AC-3/AC-3e amb bobina 24 V DC i 1 NA cobreix kW i A.');
   result.notes.push('Arrencada directa, servei AC-3/AC-3e i bobina 24 V DC. Verificar coordinació de curtcircuit, classe de dispar, corrent d’arrencada, cablejat i comandament; no es certifica la combinació de guardamotor i contactor.');
   if(result.protectionManufacturer!==result.contactorManufacturer)result.notes.push('Marques diferents: coordinació entre dispositius no demostrada; cal verificar combinació i protecció de curtcircuit amb documentació o assaig aplicable.');
   if(result.protection?.manufacturer==='Schneider Electric')result.notes.push('Equivalència de dispar tèrmic segons Schneider: GV2ME/GV2P classe 10A, GV3P classe 10; verificar cicle d’arrencada i poder de tall per al quadre.');
   if(result.protection?.manufacturer==='Omron')result.notes.push('J7MN: rang tèrmic i poder de tall de la referència de catàleg; verificar corba de dispar, condicions de muntatge i curtcircuit real.');
   result.notes.push('Els contactes de senyalització del guardamotor i accessoris es dimensionen a part.');
  }else{
   if(m.type==='G120C'){
    result.drive=chooseDrive(data.drives,kw,motorA,result.duty,result.filter);
    if(result.drive){
     Object.assign(result.drive,{ratingLabel:result.duty,inputLabel:'nominal entrada',filterLabel:result.filter==='class A'?'filtre classe A':'sense filtre'});
     result.protectionRule=chooseDriveProtection(data.protectors,result.drive);
     if(result.protectionRule)result.protectionRule.source=PROTECTION_SOURCE;
    }
   }else{
    result.drive=chooseOtherDrive(data,m.type,kw,motorA,result.duty,result.filter,result.formFactor);
    if(result.drive&&m.type==='G120'){result.controlUnit=result.drive.controlUnit;result.protectionRule=choosePMProtection(data.protectors,result.drive);result.notes.push('PM240-2 + CU240E-2 PN: verificar firmware compatible amb bastidor i versió exacta; FSA–FSC mínim V4.4, FSD–FSF mínim V4.7 HF8. Altres accessoris pendents.');}
    if(result.drive&&m.type==='ATV320'){result.protectionRule=chooseATVProtection(data.atvProtectors??[],result.drive);result.notes.push('ATV320: selecció amb el corrent nominal de catàleg (150% 60 s); no s’aplica augment automàtic de potència en LO. EMC, forma de muntatge, SCCR i coordinació segons manual.');}
    if(result.drive&&['MX2','RX2'].includes(m.type))result.notes.push('Omron: ND per alta sobrecàrrega i LD per baixa; verificar el cicle i la desclassificació en el manual. No es considera VLD.');
    if(result.drive&&['ATV340','ATV630'].includes(m.type))result.notes.push('Schneider: HD per alta sobrecàrrega i ND per baixa, amb corrent d’entrada de la taula a 380 V. Verificar EMC, temperatura i cicle.');
   }
   if(result.drive){
    result.protection=result.protectionRule?.product??null;
    if(!result.protection)result.missing.push('Protecció d’entrada pendent (obligatòria): seleccionar dispositiu autoritzat segons manual del variador i condicions de curtcircuit. No se substitueix automàticament per un guardamotor genèric.');
    else if(result.protectionRule.kind==='magnetic')result.notes.push('GV2L/GV3L és protecció magnètica d’entrada segons combinació de catàleg Schneider, no relé tèrmic. Verificar SCCR, muntatge separat i condicions; la protecció de sobrecàrrega del motor es configura al variador.');
    else if(result.protection.minA>result.drive.inputA)result.notes.push('El rang tèrmic del candidat de línia és superior al corrent nominal d’entrada. No és una consigna d’ajust: cal validar el circuit i l’ajust amb Siemens.');
    if(!positive(result.drive.inputA))result.missing.push('Corrent d’entrada pendent de fitxa; no es calcula la suma general de corrents com si fos completa.');
   }else result.missing.push('Cap '+FAMILIES[m.type]+' del subconjunt coincideix amb kW, A, règim i format/filtre. Protecció d’entrada pendent.');
   if(result.controlMode==='pending')result.missing.push('Comunicació del variador pendent: cal confirmar protocol i E/S abans de seleccionar PLC.');
   if(result.controlMode==='wired')result.notes.push('Control cablejat, hipòtesi de 1 DI d’estat, 1 DO de marxa i 1 AO 0–10 V. Verificar I/O, polaritat i escalat; afegir altres senyals i seguretat manualment.');
   result.notes.push('El variador incorpora protecció de sobrecàrrega del motor; configurar-la segons manual i placa. No es proposa protecció d’entrada a la sortida del variador.');
   result.notes.push('Verificar règim, desclassificació, EMC, xarxa, curtcircuit, ventilació, cablejat i programació real.');
  }
  result.complete=result.missing.length===0;
  return result;
 }
 return {select,chooseDrive,chooseDirectProtection,chooseContactor,chooseDriveProtection,chooseOtherDrive,controlMode,controlModes,plcNeeds,FAMILIES,types,starterBrands,PROTECTION_SOURCE,PM_SOURCE,ATV_SOURCE};
});
