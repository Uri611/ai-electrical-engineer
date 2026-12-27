/* Siemens motor material preselection for 400 V three-phase motors.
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
 function chooseDirectProtection(rows,a){
  return rows.filter(p=>rvOK(p)&&p.minA<=a&&p.maxA>=a).sort((x,y)=>x.maxA-y.maxA||bySize(x,y)||(x.auxiliaryContacts??0)-(y.auxiliaryContacts??0)||refOrder(x,y))[0]??null;
 }
 function chooseContactor(rows,kw,a){
  return rows.filter(p=>p.manufacturer==='Siemens'&&p.category==='contactor'&&p.poles===3&&p.terminals==='screw'&&['DC','AC/DC electronic'].includes(p.coilType)&&p.coilMinV<=24&&p.coilMaxV>=24&&p.utilization==='AC-3/AC-3e'&&p.auxNO>=1&&positive(p.ratedA400Vac)&&positive(p.ratedKW400Vac)&&p.ratedA400Vac>=a&&p.ratedKW400Vac>=kw).sort((x,y)=>x.ratedA400Vac-y.ratedA400Vac||x.ratedKW400Vac-y.ratedKW400Vac||bySize(x,y)||(x.auxNO+x.auxNC)-(y.auxNO+y.auxNC)||refOrder(x,y))[0]??null;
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
 function select(data,m){
  const kw=Number(m.kw),estimated=m.plate===''||m.plate==null,motorA=estimated?kw*1000/(Math.sqrt(3)*400*.90*.85):Number(m.plate);
  if(!positive(kw)||!positive(motorA)||!['directe','G120C'].includes(m.type))throw Error('Dades de motor no vàlides');
  const result={name:String(m.name??''),kw,type:m.type,motorA,estimated,drive:null,protection:null,contactor:null,notes:[],missing:[],duty:m.duty==='HO'?'HO':'LO',filter:m.filter==='none'?'none':'class A'};
  if(estimated)result.notes.push('Corrent estimat (cos φ 0,85, η 0,90); cal el valor real de placa.');
  if(m.type==='directe'){
   result.protection=chooseDirectProtection(data.protectors,motorA);
   result.contactor=chooseContactor(data.contactors,kw,motorA);
   if(!result.protection)result.missing.push('Guardamotor 3RV2: cap rang del catàleg cobreix el corrent.');
   if(!result.contactor)result.missing.push('Contactor 3RT2: cap candidat AC-3/AC-3e amb bobina 24 V DC i 1 NA cobreix kW i A.');
   result.notes.push('Arrencada directa, servei AC-3/AC-3e i bobina 24 V DC. Verificar coordinació de curtcircuit, classe de dispar, corrent d’arrencada, cablejat i comandament; no es certifica la combinació 3RV2 + 3RT2.');
   result.notes.push('Els contactes de senyalització del guardamotor i accessoris es dimensionen a part.');
  }else{
   result.drive=chooseDrive(data.drives,kw,motorA,result.duty,result.filter);
   if(result.drive){
    result.protectionRule=chooseDriveProtection(data.protectors,result.drive);
    result.protection=result.protectionRule?.product??null;
    if(!result.protection)result.missing.push('Protecció d’entrada: no hi ha 3RV2 verificat per a aquest variador al catàleg. Cal seleccionar fusible o interruptor autoritzat.');
    else if(result.protection.minA>result.drive.inputA)result.notes.push('El rang tèrmic del candidat de línia és superior al corrent nominal d’entrada. No és una consigna d’ajust: cal validar el circuit i l’ajust amb Siemens.');
   }else result.missing.push('G120C: cap variant PROFINET del catàleg cobreix kW, A, règim i filtre seleccionats. Protecció d’entrada pendent.');
   result.notes.push('El variador incorpora protecció de sobrecàrrega del motor; cal configurar-la segons placa. La 3RV2 indicada és la protecció d’entrada, no de sortida.');
   result.notes.push('Cal verificar règim de càrrega, desclassificació, EMC, xarxa TN/TT, corrent de curtcircuit, volum d’armari i cablejat segons manual.');
  }
  result.complete=result.missing.length===0;
  return result;
 }
 return {select,chooseDrive,chooseDirectProtection,chooseContactor,chooseDriveProtection,PROTECTION_SOURCE};
});
