/* Multi-manufacturer motor material preselection for 400 V three-phase motors.
 * Design candidates only: not a certified feeder, wiring, or protection setting.
 * Protective-device table: Siemens A5E42806155A AG, 02/2025 §1.3.1.
 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./soft-starter-selector'));else root.AEEMotor=factory(root.AEESoftStarter)})(typeof globalThis!=='undefined'?globalThis:this,function(softEngine){
 'use strict';
 const PROTECTION_SOURCE='https://cache.industry.siemens.com/dl/files/343/109750343/att_1315051/v1/G120C_protective_devices_prod_info_0225_en-US.pdf#page=5';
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
 function driveProtectionOptions(rows,drive){
  const key=drive.product.ref.match(/^6SL3210-1KE(\d{2}-\d)[AU]F[12]$/)?.[1];
  const options=rulesByModel[key]??[];
  const eligible=options.flatMap(r=>rows.filter(p=>rvOK(p)&&p.ref.startsWith(r.prefix)&&p.ratedA===r.ratedA&&p.maxA>=drive.inputA).map(p=>({product:p,...r,maxIccKA:Math.min(r.maxIccKA,p.breakingCapacity400VacKA)})));
  return eligible.sort((x,y)=>x.ratedA-y.ratedA||Number(y.product.minA<=drive.inputA)-Number(x.product.minA<=drive.inputA)||bySize(x.product,y.product)||y.maxIccKA-x.maxIccKA||refOrder(x.product,y.product));
 }
 function chooseDriveProtection(rows,drive){return driveProtectionOptions(rows,drive)[0]??null;}
 function preferredProtection(options,m){
  const brand=m.driveProtectionManufacturer??'auto',ref=String(m.driveProtectionRef??'').trim().toUpperCase();
  return options.find(x=>(brand==='auto'||x.product.manufacturer===brand)&&(!ref||x.product.ref.toUpperCase()===ref))??null;
 }
 function auxiliaryFor(p,rows){
  if(!p||!['guardamotor','proteccio-variador'].includes(p.category))return {required:false,product:null,integrated:false};
  if(Number(p.auxNO)>=1&&Number(p.auxNC)>=1)return {required:true,product:null,integrated:true};
  let ref=null;
  if(p.manufacturer==='Siemens'&&p.family==='SIRIUS 3RV2'&&['S00','S0','S2','S3'].includes(p.frameSize))ref='3RV2901-1A';
  if(p.manufacturer==='Schneider Electric'&&['TeSys Deca GV2ME','TeSys Deca GV2P','TeSys Deca GV3P','TeSys Deca GV2L','TeSys Deca GV3L'].includes(p.family))ref='GVAN11';
  if(p.manufacturer==='Omron'&&p.family==='J7MN'&&/^J7MN-(3P|3R|6R|9R)-/.test(p.ref))ref='J77MN-11S';
  const product=(rows??[]).find(q=>q.ref===ref&&q.manufacturer===p.manufacturer&&q.category==='auxiliar-guardamotor'&&q.auxNO===1&&q.auxNC===1)??null;
  return {required:true,product,integrated:false};
 }
 const PM_SOURCE='https://cache.industry.siemens.com/dl/files/009/109486009/att_1144653/v1/G120_PM240-2_protective_device_prod_info_0721.pdf?download=true#page=11';
 const ATV_SOURCE='https://download.se.com/files?p_Doc_Ref=DIA2ED2160311EN#page=54';
 const FAMILIES={G120C:'Siemens G120C',G120:'Siemens G120 modular (PM240-2 + CU)',ATV320:'Schneider Altivar ATV320',ATV340:'Schneider Altivar ATV340',ATV630:'Schneider Altivar ATV630',MX2:'Omron MX2 V2',RX2:'Omron RX2'};
 const types=['directe','soft',...Object.keys(FAMILIES)];
 const networkModes={G120C:['network','profinet','ethernet-ip'],G120:['network','profinet','ethernet-ip'],ATV320:['wired','profinet','ethernet-ip','modbus-tcp'],ATV340:['ethernet-ip','wired','profinet','modbus-tcp'],ATV630:['wired','profinet','ethernet-ip','modbus-tcp'],MX2:['wired','ethernet-ip'],RX2:['wired','profinet','modbus-tcp']};
 function controlModes(type){
  if(type==='soft')return ['wired'];
  if(!networkModes[type])return [];
  return [...new Set([...networkModes[type],'wired','pending'])];
 }
 function controlMode(type,raw){
  const modes=controlModes(type);
  if(!modes.length)return 'directe';
  if(type==='soft')return 'wired';
  if(raw==null||raw==='')return modes[0];
  return modes.includes(raw)?raw:'pending';
 }
 function protocol(type,raw,plcConfig={}){
  const mode=controlMode(type,raw);
  return mode==='network'?(plcConfig.driveNetwork==='ethernet-ip'||plcConfig.driveNetwork==='auto'&&['Schneider','Schneider Electric','Omron'].includes(plcConfig.manufacturer)?'ethernet-ip':'profinet'):mode;
 }
 function plcNeeds(motors,plcConfig={}){
  const n={direct:0,soft:0,wired:0,pn:0,eip:0,modbus:0,pending:0,auxDI:0};
  for(const m of motors){
   if(m.protectionFeedback===true)n.auxDI++;
   if(m.type==='directe'){n.direct++;continue;}
   if(m.type==='soft'){n.soft++;continue;}
   const mode=protocol(m.type,m.controlMode,plcConfig);
   if(mode==='wired')n.wired++;
   else if(mode==='ethernet-ip')n.eip++;
   else if(mode==='profinet')n.pn++;
   else if(mode==='modbus-tcp'){n.modbus++;n.pending++;}
   else n.pending++;
  }
  return n;
 }
 const ATV_COMM_SOURCE='https://download.se.com/files?filename=Instruction+sheet&p_Doc_Ref=S1A45591#page=2';
 const ATV340_SOURCE='https://download.se.com/files?p_Doc_Ref=NVE61069&p_File_name=ATV340_Installation_manual_EN_NVE61069_06.pdf#page=24';
 const SIEMENS_NETWORK_SOURCE='https://cache.industry.siemens.com/dl/files/116/109818116/att_1354200/v1/G120C_op_instr_0226_en-US.pdf';
 const CU_NET_SOURCE='https://support.industry.siemens.com/cs/attachments/109818082/G120_CU240BE2_op_instr_0725_en-US.pdf#page=35';
 function networkPlan(type,product,mode,accessories){
  if(!['profinet','ethernet-ip','modbus-tcp'].includes(mode))return {protocol:mode,cards:[],native:false,source:null};
  let refs=[],source=null,native=false;
  if(type==='G120C'&&product.network==='PROFINET / EtherNet/IP'&&mode!=='modbus-tcp'){native=true;source=SIEMENS_NETWORK_SOURCE;}
  else if(type==='G120'&&mode!=='modbus-tcp'){native=true;source=CU_NET_SOURCE;}
  else if(type==='ATV320'&&['book','compact'].includes(product.variant)){
   refs=[mode==='profinet'?'VW3A3627':'VW3A3616',...(product.variant==='compact'?['VW3A3600']:[])];source='https://www.se.com/es/es/faqs/FA304878/';
  }else if(type==='ATV340'){
   const modular=/^ATV340(?:U07|U15|U22|U30|U40|U55|U75|D11|D15|D18|D22)N4$/.test(product.ref),integrated=/N4E$/.test(product.ref),large=/^ATV340D(?:30|37|45|55|75)N4E$/.test(product.ref);
   if(mode==='profinet'&&(modular||large)){refs=['VW3A3627'];source=ATV340_SOURCE;}
   else if((mode==='ethernet-ip'||mode==='modbus-tcp')&&integrated){native=true;source=ATV340_SOURCE;}
   else return null;
  }else if(type==='ATV630'){
   if(mode==='modbus-tcp')native=true;else refs=[mode==='profinet'?'VW3A3627':'VW3A3720'];source=ATV_COMM_SOURCE;
  }else if(type==='MX2'&&mode==='ethernet-ip'&&product.family==='MX2 V2'){refs=['3G3AX-MX2-EIP-A'];source='https://industrial.omron.eu/en/products/mx2';}
  else if(type==='RX2'&&['profinet','modbus-tcp'].includes(mode)){refs=[mode==='profinet'?'P1-PN':'P1-EN'];source='https://files.omron.eu/downloads/latest/datasheet/en/i176e_rx2-series_variable_frequency_drives_datasheet_en.pdf#page=27';}
  else return null;
  const cards=refs.map(ref=>(accessories??[]).find(p=>p.ref===ref&&p.category==='accessori-variador'&&p.manufacturer===product.manufacturer));
  if(cards.some(c=>!c))return null;
  return {protocol:mode,cards,native,source};
 }
 const chokeMap={U07:'VW3A4551',U15:'VW3A4552',U22:'VW3A4552',U30:'VW3A4552',U40:'VW3A4553',U55:'VW3A4553',U75:'VW3A4554',D11:'VW3A4554',D15:'VW3A4555',D18:'VW3A4555',D22:'VW3A4556'};
 const CHOKE_SOURCE='https://download.se.com/files?p_Doc_Ref=DIA2ED2160701EN&p_File_name=Catalog+Altivar+Machine+ATV340+Variable+speed+drives.pdf#page=56';
 const MX2_INPUT_SOURCE='https://assets.omron.eu/downloads/latest/manual/en/i666_mx2-ev2_users_manual_en.pdf?v=1#page=103';

 const PM_AA=[rule('3RV2011-1JA',10,null,65,.03),rule('3RV2021-1JA',10,null,65,.03)];
 const PM_A=[rule('3RV2031-4SA',14,null,65,.03),rule('3RV2011-4AA',16,null,55,.03),rule('3RV2021-4AA',16,null,55,.03)];
 const PM_B=[rule('3RV2021-4EA',32,null,55,.06),rule('3RV2031-4EA',32,null,65,.06)];
 const PM_C=[rule('3RV2031-4VA',45,null,65,.144)];
 const PM_D18=[rule('3RV2031-4JA',65,null,65,null),rule('3RV2032-4JA',65,null,65,null),rule('3RV2041-4JA',63,null,65,null),rule('3RV2042-4JA',63,null,65,null)];
 const PM_D22=[rule('3RV2031-4KA',73,null,65,null),rule('3RV2032-4KA',73,null,65,null),rule('3RV2041-4KA',75,null,65,null),rule('3RV2042-4KA',75,null,65,null)];
 const PM_D30=[rule('3RV2041-4YA',93,null,65,null),rule('3RV2042-4YA',93,null,65,null)];
 const PM_D37=[rule('3RV2041-4MA',100,null,65,null),rule('3RV2042-4MA',100,null,65,null)];
 const pmRules={'11-8':PM_AA,'12-3':PM_AA,'13-2':PM_A,'14-3':PM_A,'16-1':PM_A,'18-0':PM_A,'21-1':PM_B,'21-4':PM_B,'21-8':PM_B,'22-7':PM_C,'23-3':PM_C,'23-8':PM_D18,'24-5':PM_D22,'26-0':PM_D30,'27-5':PM_D37};
 const atvRules={U04:'GV2L07',U06:'GV2L08',U07:'GV2L08',U11:'GV2L10',U15:'GV2L14',U22:'GV2L14',U30:'GV2L16',U40:'GV2L16',U55:'GV2L22',U75:'GV2L32',D11:'GV3L40',D15:'GV3L50',D18:'GV3L65',D22:'GV3L65'};
 function pmProtectionOptions(rows,drive){
  const key=drive.product.ref.match(/^6SL3210-1PE(\d{2}-\d)[AU]L[01]$/)?.[1];
  const options=pmRules[key]??[];
  const eligible=options.flatMap(r=>rows.filter(p=>rvOK(p)&&p.ref.startsWith(r.prefix)&&p.ratedA===r.ratedA&&p.maxA>=drive.inputA).map(p=>({product:p,...r,maxIccKA:Math.min(r.maxIccKA,p.breakingCapacity400VacKA),source:PM_SOURCE})));
  return eligible.sort((x,y)=>x.ratedA-y.ratedA||Number(y.product.minA<=drive.inputA)-Number(x.product.minA<=drive.inputA)||bySize(x.product,y.product)||y.maxIccKA-x.maxIccKA||refOrder(x.product,y.product));
 }
 const ATV340_PROTECTION_SOURCE='https://download.se.com/files?p_Doc_Ref=DIA2ED2160701EN&p_File_name=Catalog+Altivar+Machine+ATV340+Variable+speed+drives.pdf#page=60';
 const ATV630_PROTECTION_SOURCE='https://download.se.com/files?p_Doc_Ref=DIA2ED2140502EN#page=68';
 const atv340Rules={U07:'GV2L08',U15:'GV2L10',U22:'GV2L14',U30:'GV2L16',U40:'GV2L16',U55:'GV2L22',U75:'GV3L32',D11:'GV3L40',D15:'GV3L50',D18:'GV3L65',D22:'GV3L65'};
 const atv630Rules={U07:'GV2L07',U15:'GV2L08',U22:'GV2L10',U30:'GV2L14',U40:'GV2L14',U55:'GV2L16',U75:'GV2L20',D11:'GV2L22',D15:'GV3L32',D18:'GV3L40',D22:'GV3L50',D30:'GV3L65'};
 function atvProtectionOptions(rows,drive,type){
  let ref,source;
  if(type==='ATV320'){
   const key=drive.product.ref.match(/^ATV320([UD]\d{2})N4([BC])$/);
   if(!key||['D18','D22'].includes(key[1])&&key[2]!=='C')return [];
   ref=atvRules[key[1]];source=ATV_SOURCE;
  }else if(type==='ATV340'){
   const key=drive.product.ref.match(/^ATV340([UD]\d{2})N4E?$/);if(!key)return [];ref=atv340Rules[key[1]];source=ATV340_PROTECTION_SOURCE;
  }else if(type==='ATV630'){
   const key=drive.product.ref.match(/^ATV630([UD]\d{2})N4$/);if(!key)return [];ref=atv630Rules[key[1]];source=ATV630_PROTECTION_SOURCE;
  }else return [];
  const product=(rows??[]).find(p=>p.ref===ref&&p.manufacturer==='Schneider Electric'&&p.category==='proteccio-variador'&&positive(p.ratedA));
  if(!product||positive(drive.inputA)&&product.ratedA<drive.inputA)return [];
  const key=drive.product.ref.match(/^ATV630([UD]\d{2})N4$/)?.[1];
  const conditions630={U07:[100,47],U15:[100,47],U22:[200,47],U30:[300,47],U40:[300,47],U55:[300,47],U75:[400,47],D11:[600,47],D15:[700,56],D18:[900,56],D22:[1100,56],D30:[1800,115]};
  return [{product,source,kind:'magnetic',conditions:type==='ATV630'&&conditions630[key]?{minIscA:conditions630[key][0],enclosureL:conditions630[key][1],maxSccrKA:50,source:'https://download.se.com/files?p_Doc_Ref=EAV64301&p_File_Name=ATV630_650_Installation_manual_EN_EAV64301_13.pdf#page=98'}:null}];
 }
 function normalizeDrive(p,power,output,input,ratingLabel,inputLabel,filterLabel){
  return {product:p,powerKW:power,outputA:output,inputA:positive(input)?input:null,ratingLabel,inputLabel,filterLabel};
 }
 function fits(d,kw,a){return positive(d.powerKW)&&positive(d.outputA)&&d.powerKW>=kw&&d.outputA>=a}
 function chooseOtherDrive(data,type,kw,a,duty,filter,formFactor,requestedMode='wired'){
  const lo=duty!=='HO';let rows=[];
  if(type==='G120'){
   const cu=(data.g120??[]).find(p=>p.ref==='6SL3244-0BB12-1FA0'&&p.category==='control-unit'&&p.network==='PROFINET / EtherNet/IP');
   if(!cu)return null;
   rows=(data.g120??[]).filter(p=>p.family==='SINAMICS G120 PM240-2'&&p.category==='power-module'&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400&&p.lineFilter===filter&&p.frameSize!=='FSG').map(p=>({...normalizeDrive(p,p[lo?'loKW':'hoKW'],p[lo?'loOutputA':'hoOutputA'],p[lo?'loInputA':'hoInputA'],lo?'LO':'HO','nominal entrada',filter==='class A'?'filtre classe A':'sense filtre'),controlUnit:cu}));
  }else if(type==='ATV320'){
   rows=(data.atv320??[]).filter(p=>p.family==='Altivar ATV320'&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400&&['book','compact'].includes(p.variant)&&(formFactor==='auto'||p.variant===formFactor)).map(p=>normalizeDrive(p,p.ratedKW,p.ratedOutputA,p.maximumInputA380V,'nominal · 150%/60 s','màxima entrada a 380 V','EMC integrat; '+p.variant));
  }else if(type==='ATV340'||type==='ATV630'){
   rows=(data.atv340??[]).filter(p=>p.family==='Altivar '+type&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400&&(type!=='ATV340'||requestedMode==='profinet'||/N4E$/.test(p.ref))).map(p=>normalizeDrive(p,p[lo?'ndKW':'hdKW'],p[lo?'ndOutputA':'hdOutputA'],p[lo?'ndInputA380V':'hdInputA380V'],lo?'ND':'HD','entrada a 380 V segons catàleg','EMC a verificar'));
  }else if(type==='MX2'){
   rows=(data.omron??[]).filter(p=>p.family==='MX2 V2'&&p.phases===3&&p.voltageClassVAC===400).map(p=>{return {...normalizeDrive(p,p[lo?'ldKW':'ndKW'],p[lo?'ldOutputA':'ndOutputA'],p[lo?'ldInputA':'ndInputA']??null,lo?'LD':'ND','entrada segons manual V2','sense filtre integrat'),mccbRecommendedA:p[lo?'ldMccbRatingA':'ndMccbRatingA']??null,inputSource:p.inputSourceUrl??MX2_INPUT_SOURCE};});
  }else if(type==='RX2'){
   rows=(data.omron??[]).filter(p=>p.family==='RX2'&&p.phases===3&&p.supplyMinVAC<=400&&p.supplyMaxVAC>=400).map(p=>normalizeDrive(p,p[lo?'ldKW':'ndKW'],p[lo?'ldOutputA':'ndOutputA'],p[lo?'ldInputA':'ndInputA'],lo?'LD':'ND','entrada segons catàleg',p.lineFilter==='integrated'?'filtre integrat':'EMC a verificar'));
  }
  const eligible=rows.filter(d=>fits(d,kw,a)).sort((x,y)=>x.powerKW-y.powerKW||x.outputA-y.outputA||Number(y.product.variant==='book')-Number(x.product.variant==='book')||(x.inputA??Infinity)-(y.inputA??Infinity)||refOrder(x.product,y.product));
  const natural=eligible[0];if(!natural)return null;
  for(const d of eligible){const plan=networkPlan(type,d.product,requestedMode,data.networkAccessories);if(!plan)continue;
   if(type==='ATV340'&&requestedMode==='profinet'&&d.powerKW>natural.powerKW)continue; // do not jump to a much larger drive just for its network slot
   return {...d,communication:plan};
  }
  return null;
 }
 function select(data,m,plcConfig={}){
  const kw=Number(m.kw),estimated=m.plate===''||m.plate==null,motorA=estimated?kw*1000/(Math.sqrt(3)*400*.90*.85):Number(m.plate);
  if(!positive(kw)||!positive(motorA)||!types.includes(m.type))throw Error('Dades de motor no vàlides');
  const result={name:String(m.name??''),kw,type:m.type,motorA,estimated,drive:null,protection:null,contactor:null,notes:[],missing:[],duty:m.duty==='HO'?'HO':'LO',filter:m.filter==='none'?'none':'class A',controlMode:controlMode(m.type,m.controlMode),formFactor:['book','compact'].includes(m.formFactor)?m.formFactor:'auto'};
  const requestedMode=protocol(m.type,m.controlMode,plcConfig);result.requestedProtocol=requestedMode;result.protectionFeedback=m.protectionFeedback===true;result.networkAccessories=[];result.lineAccessories=[];result.protectionOptions=[];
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
  }else if(m.type==='soft'){
   const selected=softEngine?.recommend(m,data.softStarters??[])??{selected:null,pending:['Mòdul arrencador suau no disponible.'],notes:[]};
   result.softStarter=selected.selected;result.softInfo=selected;result.softProtectionOption=selected.protectionOption;
   result.missing.push(...selected.pending);result.notes.push(...selected.notes);
   if(selected.protectionOption&&result.softStarter?.externalOverloadRequired){
    const option=selected.protectionOption,product=(data.protectors??[]).find(x=>x.ref===option.ref&&x.manufacturer===option.manufacturer&&x.category==='guardamotor');
    if(product&&(motorA<product.minA||motorA>product.maxA))result.missing.push('La referència documentada de línia no cobreix el corrent de placa com a relé tèrmic: cal protecció de sobrecàrrega externa adequada i coordinació verificada.');
   }
   if(result.softStarter)result.notes.push('Control cablejat, estimació de 1 DI + 1 DO, sense AO. Verificar tensió d’alimentació, relés d’interfície, retorn de fallada i permissius.');
  }else if(['network','profinet','ethernet-ip','modbus-tcp'].includes(m.controlMode)&&requestedMode==='pending'){
   result.missing.push('Protocol Ethernet no admès o no verificat per a la gamma escollida; no es proposa cap variador.');
  }else{
   if(m.type==='G120C'){
    result.drive=chooseDrive(data.drives,kw,motorA,result.duty,result.filter);
    if(result.drive){
     Object.assign(result.drive,{ratingLabel:result.duty,inputLabel:'nominal entrada',filterLabel:result.filter==='class A'?'filtre classe A':'sense filtre'});
     const plan=networkPlan(m.type,result.drive.product,requestedMode,data.networkAccessories);if(!plan)result.drive=null;else{result.drive.communication=plan;result.protectionOptions=driveProtectionOptions(data.protectors,result.drive).map(x=>({...x,source:PROTECTION_SOURCE}));}
    }
   }else{
    result.drive=chooseOtherDrive(data,m.type,kw,motorA,result.duty,result.filter,result.formFactor,requestedMode);
    if(result.drive&&m.type==='G120'){result.controlUnit=result.drive.controlUnit;result.protectionOptions=pmProtectionOptions(data.protectors,result.drive);result.notes.push('PM240-2 + CU240E-2 PN: verificar firmware compatible amb bastidor i versió exacta; FSA–FSC mínim V4.4, FSD–FSF mínim V4.7 HF8. Altres accessoris pendents.');}
    if(result.drive&&m.type==='ATV320'){result.protectionOptions=atvProtectionOptions(data.atvProtectors??[],result.drive,m.type);result.notes.push('ATV320: selecció amb el corrent nominal de catàleg (150% 60 s); no s’aplica augment automàtic de potència en LO. EMC, forma de muntatge, SCCR i coordinació segons manual.');}
    if(result.drive&&['MX2','RX2'].includes(m.type))result.notes.push('Omron: ND per alta sobrecàrrega i LD per baixa; verificar el cicle i la desclassificació en el manual. No es considera VLD.');
    if(result.drive&&['ATV340','ATV630'].includes(m.type))result.protectionOptions=atvProtectionOptions(data.atvProtectors??[],result.drive,m.type);
    if(result.drive&&['ATV340','ATV630'].includes(m.type))result.notes.push('Schneider: HD per alta sobrecàrrega i ND per baixa, amb corrent d’entrada de la taula a 380 V. Verificar EMC, temperatura i cicle.');
   }
   if(result.drive){
    result.communication=result.drive.communication;result.networkAccessories=result.communication?.cards??[];
    if(result.communication&&['profinet','ethernet-ip','modbus-tcp'].includes(requestedMode))result.notes.push('Ethernet '+requestedMode+': capacitat del variador documentada; verificar firmware, fitxer EDS/GSDML, número de connexions i posada en marxa.');
    if(plcConfig.manufacturer&&requestedMode==='ethernet-ip'&&plcConfig.manufacturer==='Siemens')result.missing.push('El variador admet EtherNet/IP, però el selector SIMATIC no valida el PLC com a scanner EtherNet/IP. Canvia el protocol o el PLC.');
    if(plcConfig.manufacturer&&requestedMode==='profinet'&&['Schneider','Omron','Schneider Electric'].includes(plcConfig.manufacturer))result.missing.push('El variador admet PROFINET, però el selector del PLC escollit no verifica un controlador PROFINET. Canvia protocol o PLC.');
    if(requestedMode==='modbus-tcp')result.missing.push('Variador compatible Modbus TCP, però el controlador/client PLC Modbus TCP encara no es verifica automàticament; la combinació de projecte queda pendent.');
    if(m.type==='ATV340'&&result.duty!=='HO'){
     const key=result.drive.product.ref.match(/^ATV340([UD]\d{2})N4E?$/)?.[1],ref=chokeMap[key];
     if(ref){const choke=(data.networkAccessories??[]).find(p=>p.ref===ref&&p.category==='accessori-variador');
      if(choke){result.lineAccessories.push(choke);result.notes.push('Règim ND: reactància de línia '+ref+' obligatòria segons catàleg. Verificar muntatge i condicions. '+CHOKE_SOURCE);}
      else{result.drive.inputA=null;result.missing.push('Règim ND: reactància de línia obligatòria '+ref+' pendent de catàleg.');}
     }
    }
    result.protectionRule=preferredProtection(result.protectionOptions,m);
    result.protection=result.protectionRule?.product??null;
    if(!result.protection&&(m.driveProtectionRef||m.driveProtectionManufacturer&&m.driveProtectionManufacturer!=='auto'))result.missing.push('La protecció de fabricant/referència sol·licitada no té una combinació verificada per aquest variador. No se substitueix automàticament.');
    if(m.type==='MX2'&&result.drive.mccbRecommendedA)result.notes.push('Manual MX2 V2: MCCB recomanat '+result.drive.mccbRecommendedA+' A en aquest règim; la referència exacta i la corba queden pendents. '+MX2_INPUT_SOURCE);
    if(m.type==='ATV340'&&result.duty==='HO'){
     const key=result.drive.product.ref.match(/^ATV340([UD]\d{2})N4E?$/)?.[1];
     const max=['U07','U15','U22','U30','U40'].includes(key)?5:['U55','U75','D11','D15','D18','D22'].includes(key)?22:50;
     result.notes.push('HD: límit de corrent de curtcircuit de línia sense reactància externa '+max+' kA segons manual; si se supera, verificar reactància obligatòria i combinació. https://download.se.com/files?p_Doc_Ref=NVE61069&p_File_name=ATV340_Installation_manual_EN_NVE61069_06.pdf#page=51');
    }
    if(m.type==='RX2')result.notes.push('Manual RX2: protecció de línia MCCB segons condicions del fabricant; no es proposa un guardamotor genèric.');

    if(!result.protection)result.missing.push('Protecció d’entrada pendent (obligatòria): seleccionar dispositiu autoritzat segons manual del variador i condicions de curtcircuit. No se substitueix automàticament per un guardamotor genèric.');
    else if(result.protectionRule.kind==='magnetic')result.notes.push('GV2L/GV3L és protecció magnètica d’entrada segons combinació de catàleg Schneider, no relé tèrmic. Verificar SCCR, muntatge separat i condicions; la protecció de sobrecàrrega del motor es configura al variador. En GV2L, confirmar l’edició de la fitxa i l’Irm, que pot diferir entre taules antigues i producte actual.');
    else if(result.protection.minA>result.drive.inputA)result.notes.push('El rang tèrmic del candidat de línia és superior al corrent nominal d’entrada. No és una consigna d’ajust: cal validar el circuit i l’ajust amb Siemens.');
    if(!positive(result.drive.inputA))result.missing.push('Corrent d’entrada pendent de fitxa; no es calcula la suma general de corrents com si fos completa.');
   }else result.missing.push('Cap '+FAMILIES[m.type]+' del subconjunt coincideix amb kW, A, règim, format/filtre i comunicació requerida. Protecció d’entrada pendent; no es força una altra referència.');
   if(result.controlMode==='pending')result.missing.push('Comunicació del variador pendent: cal confirmar protocol i E/S abans de seleccionar PLC.');
   if(result.controlMode==='wired')result.notes.push('Control cablejat, hipòtesi de 1 DI d’estat, 1 DO de marxa i 1 AO 0–10 V. Verificar I/O, polaritat i escalat; afegir altres senyals i seguretat manualment.');
   result.notes.push('El variador incorpora protecció de sobrecàrrega del motor; configurar-la segons manual i placa. No es proposa protecció d’entrada a la sortida del variador.');
   result.notes.push('Verificar règim, desclassificació, EMC, xarxa, curtcircuit, ventilació, cablejat i programació real.');
  }
  const aux=auxiliaryFor(result.protection,data.auxiliaries);
  result.auxiliary=aux.product;result.auxiliaryIntegrated=aux.integrated;result.auxiliaryRequired=aux.required;
  if(aux.required&&!aux.integrated&&!aux.product)result.missing.push('Contacte auxiliar 1 NA + 1 NC compatible pendent; no se selecciona un bloc genèric.');
  if(aux.required)result.notes.push('Contacte auxiliar d’estat 1 NA + 1 NC (no específic de dispar); verificar el corrent i tensió mínims del circuit de senyal.');
  if(result.protectionFeedback&&!result.protection)result.missing.push('Retorn d’estat de protecció al PLC: s’ha reservat 1 DI però falta un dispositiu compatible.');
  result.complete=result.missing.length===0;
  return result;
 }
 return {select,chooseDrive,chooseDirectProtection,chooseContactor,chooseDriveProtection,chooseOtherDrive,controlMode,controlModes,protocol,networkPlan,auxiliaryFor,preferredProtection,plcNeeds,FAMILIES,types,starterBrands,PROTECTION_SOURCE,PM_SOURCE,ATV_SOURCE};
});
