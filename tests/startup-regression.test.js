'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function calculate()'))[1];
const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
const legacy={name:'Projecte de prova guardat',client:'Client de prova',number:'123',machine:'Test',notes:'No esborrar',motors:[{name:'M1',kw:'7.5',type:'G120C',plate:'14.3'}],io:{DI:'12',DO:'3',AI:'1',AO:'0'},amps:''};
function createApp(saved){
 const nodes=new Map(),storage=new Map([['aee_projects',JSON.stringify(saved)]]),writes=[],downloads=[],blobs=[],alerts=[];
 function parse(markup){
  for(const match of markup.matchAll(/<([\w-]+)\b([^>]*?)\bid="([^"]+)"([^>]*?)>/g)){
   const [,tag,pre,id,post]=match,attrs=pre+post;
   const node={tagName:tag.toUpperCase(),id,open:/\bopen\b/.test(attrs),checked:/\bchecked\b/.test(attrs),disabled:false,hidden:/\bhidden\b/.test(attrs),value:attrs.match(/\bvalue="([^"]*)"/)?.[1]??'',textContent:'',classList:{toggle(){},add(){},remove(){}},dataset:{},style:{}};
   let content='';Object.defineProperty(node,'innerHTML',{get:()=>content,set:v=>{content=String(v);parse(content);}});
   nodes.set(id,node);
  }
  for(const m of markup.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)){const node=nodes.get(m[1]);const options=[...m[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)];const opt=options.find(o=>/\bselected\b/.test(o[1]))??options[0];if(node&&opt)node.value=opt[1].match(/\bvalue="([^"]*)"/)?.[1]??opt[2];}
 }
 parse(html.split('<script')[0]);
 const context={console,document:{getElementById:id=>nodes.get(id)??null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({click(){downloads.push({filename:this.download,blob:blobs.at(-1)})}})},TextEncoder,Blob,URL:{createObjectURL:blob=>{blobs.push(blob);return 'blob:test'},revokeObjectURL(){}},setTimeout(){},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{writes.push(k);storage.set(k,String(v));}},navigator:{},alert(message){alerts.push(message)},fetch:async(url)=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,url.split('?')[0]),'utf8'))})};
 context.window=context;context.scrollTo=()=>{};vm.createContext(context);
 for(const script of scripts)vm.runInContext(fs.readFileSync(path.join(root,script),'utf8'),context,{filename:script});
 vm.runInContext(inline,context,{filename:'index.html'});
 return {context,nodes,writes,storage,downloads,alerts,run:s=>vm.runInContext(s,context)};
}
test('real HTML IDs: startup fully executes, old saved project visible, storage is not written',()=>{
 const app=createApp([legacy]);
 assert.match(app.nodes.get('recent').innerHTML,/Projecte de prova guardat/);
 assert.equal(app.nodes.get('home').hidden,false);assert.equal(app.nodes.get('cabIP').value,'55');
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
 app.run('openSaved(0)');assert.equal(app.nodes.get('name').value,legacy.name);
 assert.equal(app.nodes.get('notes').value,legacy.notes);assert.equal(app.nodes.get('cabEnabled').value,'no');
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
});
test('new cabinet settings save and reopen the same project without affecting others',()=>{
 const other={...legacy,name:'Un altre projecte'},app=createApp([legacy,other]);
 app.run('openSaved(0)');app.nodes.get('cabEnabled').value='yes';app.nodes.get('cabIP').value='66';app.nodes.get('cabReserve').value='25';
 app.run('save()');
 const data=JSON.parse(app.storage.get('aee_projects'));assert.equal(data.length,2);assert.equal(data[0].cabinetConfig.enabled,true);assert.equal(data[0].cabinetConfig.ip,'66');assert.equal(data[0].cabinetConfig.reserve,'25');assert.deepEqual(data[1],other);
 const restored=createApp(data);restored.run('openSaved(0)');assert.equal(restored.nodes.get('cabEnabled').value,'yes');assert.equal(restored.nodes.get('cabIP').value,'66');
});
test('catalog loads the expanded physical dimensions and does not change saved projects',async()=>{
 const app=createApp([legacy]);
 const [c,e]=await app.run('loadCabData()');
 assert.equal(c.length,28);assert.equal(Object.values(e).filter(x=>[x.w,x.h,x.d].every(n=>Number.isFinite(n)&&n>0)).length,3071);
 await app.run('loadCatalog()');
 assert.match(app.nodes.get('catalogCount').textContent,/3099 amb cotes/);
 app.nodes.get('catalogSearch').value='5SL6114-7';app.run('catalogReset()');
 assert.match(app.nodes.get('catalogVerified').innerHTML,/18 × 90 × 70 mm/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
});

test('full strict HTML startup, BOM groups, search, complete exports and no change to saved projects',async()=>{
 const p={...legacy,motors:[...legacy.motors,{...legacy.motors[0],name:'M2'}]},app=createApp([p]);
 app.run('openSaved(0)');const pending=app.run('calculate()');
 assert.equal(app.nodes.get('exportExcel').disabled,true);
 await pending;
 assert.equal(app.nodes.get('exportExcel').disabled,false);
 assert.equal(app.nodes.get('exportMaterials').disabled,false);
 const rows=JSON.parse(app.run('JSON.stringify(bomRows())'));
 const drive=rows.find(r=>r.ref==='6SL3210-1KE21-7AF1');
 assert.equal(drive.qty,2);assert.equal(drive.brand,'Siemens');assert.equal(drive.group,'Variadors');assert.equal(drive.usage,'M1, M2');
 assert.deepEqual([drive.dimension.w,drive.dimension.h,drive.dimension.d],[100,276,216]);
 assert.ok(rows.every(r=>r.brand!=='Pendent'&&r.productUrl.startsWith('https://')));
 app.nodes.get('bomSearch').value=drive.ref;app.run('bomFilterChanged()');
 assert.match(app.nodes.get('bomCards').innerHTML,/1 referències visibles · 2 unitats/);
 app.run('exportCSV()');app.run('exportExcel()');
 assert.equal(app.downloads.length,2);
 const csv=await app.downloads[0].blob.text();
 assert.match(csv,/Referència.*Fabricant.*Grup funcional/);assert.match(csv,/6SL3210-1KE21-7AF1/);assert.match(csv,/M1, M2/);
 // Search is display-only, exports include all candidates.
 for(const r of rows)assert.ok(csv.includes(r.ref));
 assert.match(app.downloads[1].filename,/materials-Projecte-de-prova-guardat-preliminars-parcial\.xlsx$/);
 const binary=Buffer.from(await app.downloads[1].blob.arrayBuffer());assert.equal(binary.readUInt32LE(0),0x04034b50);
 if(process.env.AEE_TEST_XLSX)fs.writeFileSync(process.env.AEE_TEST_XLSX,binary);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));assert.deepEqual(app.writes,[]);
 // Opening another project cannot export previous project's list.
 app.run('openSaved(0)');app.run('exportCSV()');assert.equal(app.downloads.length,2);
});
test('CSV escapes user-supplied formula-like motor tags, Excel writes literal strings',async()=>{
 const app=createApp([{...legacy,motors:[{...legacy.motors[0],name:'=1+1'}]}]);
 app.run('openSaved(0)');await app.run('calculate()');app.run('exportCSV()');
 const csv=await app.downloads[0].blob.text();assert.match(csv,/"'=1\+1"/);
 app.run('exportExcel()');const bytes=Buffer.from(await app.downloads[1].blob.arrayBuffer());assert.ok(bytes.includes(Buffer.from('t="inlineStr"><is><t xml:space="preserve">=1+1')));
});
test('filtered CSV exports only matching manufacturer/ref, with explicit filtered label',async()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');await app.run('calculate()');
 const rows=JSON.parse(app.run('JSON.stringify(bomRows())')),ref=rows.find(r=>r.group==='Variadors').ref;
 app.nodes.get('bomSearch').value=ref;app.run('bomFilterChanged()');app.run('exportCSV(true)');
 const d=app.downloads[0],csv=await d.blob.text();assert.match(d.filename,/-filtrat\.csv$/);assert.match(csv,/EXPORTACIÓ FILTRADA/);
 assert.equal(csv.split('\r\n').length,2);assert.ok(csv.includes(ref));
 app.nodes.get('bomSearch').value='NO_EXISTEIX';app.run('bomFilterChanged()');assert.equal(app.nodes.get('exportFiltered').disabled,true);
 app.run('exportCSV(true)');assert.equal(app.downloads.length,1);
});
test('cabinet extra material stays separate and case-insensitive duplicates are marked',async()=>{
 const p={...legacy,cabinetConfig:{enabled:true,rows:[{type:'extra',ref:'6sl3210-1ke21-7af1',qty:'2',zone:'drive',mount:'plate',w:'100',h:'276',d:'216'},{type:'extra',ref:'Born genèric',qty:'20',zone:'terminal',mount:'din',w:'6',h:'40',d:'50'},{type:'override',ref:'6SL3210-1KE21-7AF1',w:'101'}]}};
 const app=createApp([p]);app.run('openSaved(0)');await app.run('calculate()');
 const extras=JSON.parse(app.run('JSON.stringify(bomManualRows())'));
 assert.equal(extras.length,2);assert.match(extras[0].state,/Possible duplicat/);assert.equal(extras[1].qty,20);
 assert.ok(!JSON.parse(app.run('JSON.stringify(bomRows())')).some(r=>r.ref==='Born genèric'));
 assert.match(app.nodes.get('bom').innerHTML,/Equipament addicional declarat/);
 const o=JSON.parse(app.run('JSON.stringify(bomOverrideRows())'));assert.equal(o[1][1],'101');
 assert.deepEqual(app.writes,[]);
});
test('new motor editor restores all control types, protocol and preferences without changing stored data',async()=>{
 const p={...legacy,motors:[
  {name:'M1',type:'ATV320',kw:'7.5',plate:'14',formFactor:'compact',controlMode:'ethernet-ip',driveProtectionManufacturer:'Schneider Electric',driveProtectionRef:'GV2L32',protectionFeedback:true},
  {name:'M2',type:'soft',kw:'2.2',plate:'4.15',softBrand:'Siemens',softDuty:'normal',softService:'S4',softStartSeconds:'3',softStartMultiplier:'3',softStartsPerHour:'3',softOnPercent:'20',softAmbientC:'30',softAltitudeM:'500',softControlSupply:'24dc',softControlCurrentmA:'60'},
  {name:'M3',type:'directe',kw:'3',plate:'6',protectionManufacturer:'Omron',contactorManufacturer:'Schneider Electric'}
 ],plcConfig:{manufacturer:'Schneider',family:'auto',driveNetwork:'ethernet-ip'}};
 const app=createApp([p]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('t0').value,'variador');assert.equal(app.nodes.get('cMode0').value,'ethernet-ip');assert.equal(app.nodes.get('dpr0').value,'GV2L32');
 assert.equal(app.nodes.get('t1').value,'soft');assert.equal(app.nodes.get('softl1').hidden,false);assert.equal(app.nodes.get('softsoftStartSeconds1').value,'3');
 assert.equal(app.nodes.get('t2').value,'directe');assert.equal(app.nodes.get('vl2').hidden,true);
 await app.run('calculate()');
 const bom=JSON.parse(app.run('JSON.stringify(materials)'));
 assert.equal(bom['ATV320U75N4C'].n,1);assert.equal(bom.VW3A3616.n,1);assert.equal(bom.VW3A3600.n,1);assert.equal(bom.GV2L32.n,1);assert.equal(bom.GVAN11.n,1);
 assert.equal(bom['3RW3014-1BB04'].n,1);assert.equal(bom['3RV2011-1HA10'],undefined);assert.equal(bom['J77MN-11S'].n,1);
 const r=app.nodes.get('motorResults').innerHTML;
 assert.match(r,/Arrencador suau/);assert.match(r,/protecció tèrmica externa|protecció de sobrecàrrega externa/i);assert.match(r,/Ethernet · EtherNet\/IP/);
 assert.match(app.nodes.get('power').innerHTML,/Comandament dels arrencadors suaus.*0.06 A/s);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));assert.deepEqual(app.writes,[]);
 // Persist only when user saves, all fields restored on reopening.
 app.run('save()');const after=JSON.parse(app.storage.get('aee_projects'));
 assert.equal(after[0].motors[0].driveProtectionRef,'GV2L32');assert.equal(after[0].motors[1].softStartSeconds,'3');
 const again=createApp(after);again.run('openSaved(0)');assert.equal(again.nodes.get('softsoftStartSeconds1').value,'3');
});
test('drive family change preserves compatible Ethernet request and never falls back to wired silently',()=>{
 const app=createApp([{...legacy,motors:[{name:'M1',type:'ATV320',kw:'7.5',plate:'14',controlMode:'profinet'}]}]);app.run('openSaved(0)');
 app.nodes.get('v0').value='ATV340';app.run('motorFamilyChanged(0)');assert.equal(app.nodes.get('cMode0').value,'profinet');
 app.nodes.get('v0').value='MX2';app.run('motorFamilyChanged(0)');assert.equal(app.nodes.get('cMode0').value,'pending');
});
test('motor editor avoids reusing an existing motor identifier after removal',()=>{
 const app=createApp([{...legacy,motors:[{...legacy.motors[0],name:'M1'},{...legacy.motors[0],name:'M3'}]}]);app.run('openSaved(0)');
 app.run('addMotor()');assert.equal(app.nodes.get('n2').value,'M2');
});

test('motor editor folds existing motors, retains field values, updates header and opens only newly added motor',()=>{
 const p={...legacy,motors:[{...legacy.motors[0],name:'M1'},{...legacy.motors[0],name:'M2',kw:'2.2',type:'directe'}]};const app=createApp([p]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('motorCard0').open,false);assert.equal(app.nodes.get('motorCard1').open,false);
 app.nodes.get('motorCard0').open=true;app.nodes.get('n0').value='Ventilador';app.nodes.get('k0').value='11';app.run('updateMotorHeading(0)');
 assert.equal(app.nodes.get('motorSummaryName0').textContent,'Ventilador');assert.equal(app.nodes.get('motorSummaryPower0').textContent,'11 kW');
 app.run('foldMotors(false)');assert.equal(app.nodes.get('motorCard0').open,false);assert.equal(app.nodes.get('n0').value,'Ventilador');assert.equal(app.nodes.get('k0').value,'11');
 app.run('foldMotors(true)');assert.equal(app.nodes.get('motorCard0').open,true);assert.equal(app.nodes.get('motorCard1').open,true);app.run('foldMotors(false)');
 app.run('addMotor()');assert.equal(app.nodes.get('motorCard0').open,false);assert.equal(app.nodes.get('motorCard1').open,false);assert.equal(app.nodes.get('motorCard2').open,true);assert.equal(app.nodes.get('n0').value,'Ventilador');
 app.run('removeMotor(1)');assert.equal(app.nodes.get('motorCard0').open,false);assert.equal(app.nodes.get('motorCard1').open,true);assert.equal(app.nodes.get('n0').value,'Ventilador');assert.deepEqual(app.writes,[]);
 app.run('save()');const saved=JSON.parse(app.storage.get('aee_projects'));assert.equal(saved[0].motors[0].name,'Ventilador');assert.equal(saved[0].motors[0].kw,'11');
});
test('PLC editor groups advanced options and retains nonzero incompatible protocol requirements visibly',()=>{
 const p={...legacy,plcConfig:{manufacturer:'Siemens',family:'G2',driveNetwork:'profinet',pnExtra:2,ethernetExtra:0,serialPorts:0,pushPull:true,reserve:20}};
 const app=createApp([p]);app.run('openSaved(0)');app.run("showProjectPart('plc')");
 assert.equal(app.nodes.get('plcDriveNetworkLabel').hidden,false);
 assert.equal(app.nodes.get('plcEthernetExtraLabel').hidden,true);
 assert.equal(app.nodes.get('plcSerialTypeLabel').hidden,true);
 assert.equal(app.nodes.get('plcPushPullLabel').hidden,false);
 assert.match(app.nodes.get('plcPreviewNetwork').innerHTML,/PROFINET IO[\s\S]*3/);
 app.nodes.get('plcManufacturer').value='Schneider';app.run('refreshPlcFamilyOptions()');
 assert.equal(app.nodes.get('plcPnExtraLabel').hidden,false);assert.equal(Number(app.nodes.get('plcPnExtra').value),2);
 assert.match(app.nodes.get('plcPreviewNetwork').innerHTML,/no valida un controlador PROFINET/);
 assert.equal(app.nodes.get('plcPushPullLabel').hidden,true);
 app.nodes.get('plcPnExtra').value='0';app.nodes.get('plcDriveNetwork').value='auto';app.run('refreshPlcPresentation()');
 assert.equal(app.nodes.get('plcPnExtraLabel').hidden,true);assert.match(app.nodes.get('plcPreviewNetwork').innerHTML,/EtherNet\/IP[\s\S]*1/);
 assert.equal(app.nodes.get('plcSerialTypeLabel').hidden,true);app.nodes.get('plcSerial').value='1';app.run('refreshPlcPresentation()');assert.equal(app.nodes.get('plcSerialTypeLabel').hidden,false);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));assert.deepEqual(app.writes,[]);
});
test('PLC preview shows actual motor IO additions and NX analog requirement before calculating',async()=>{
 const p={...legacy,motors:[{name:'M1',type:'G120C',kw:'7.5',plate:'14',controlMode:'wired',protectionFeedback:true},{name:'M2',type:'directe',kw:'3',plate:'6'}],io:{DI:'12',DO:'3',AI:'1',AO:'0'},plcConfig:{manufacturer:'Omron',family:'NX1P2',variant:'DC/DC/DC',reserve:20,aiMode:'universal',aoMode:'universal',driveNetwork:'auto'}};
 const app=createApp([p]);app.run('openSaved(0)');app.run("showProjectPart('plc')");
 assert.equal(app.nodes.get('plcDriveNetworkLabel').hidden,true);
 assert.equal(app.nodes.get('plcSignalsDetails').open,true);
 assert.match(app.nodes.get('plcSignalsHint').textContent,/NX1P2/);
 const preview=app.nodes.get('plcPreviewIO').innerHTML;
 assert.match(preview,/Base 15 · Reserva \+3/);assert.match(preview,/Base 5 · Reserva \+1/);assert.match(preview,/Base 1 · Reserva \+1/);
 app.nodes.get('plcAiMode').value='voltage';app.nodes.get('plcAoMode').value='voltage';app.run('refreshPlcPresentation()');
 assert.doesNotMatch(app.nodes.get('plcSignalsHint').textContent,/NX1P2:/);
 await app.run('calculate()');const result=app.nodes.get('plc').innerHTML;
 assert.match(result,/Necessitat \(incl\. motors\) · amb reserva/);
 assert.match(result,/Base 15 · Reserva \+3/);assert.match(result,/Capacitat disponible/);assert.match(result,/lliures després de reserva/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));
});
test('PLC result free channels are always capacity minus requirement including reserve',()=>{
 const app=createApp([legacy]);
 const h=app.run("plcCapacityTiles({capacity:[20,12,4,2],integrated:[14,10,0,0],spare:[8,9,3,2]},[15,9,2,1])");
 assert.match(h,/5 lliures després de reserva/);assert.match(h,/3 lliures després de reserva/);
 assert.doesNotMatch(h,/8 lliures després de reserva/);
});

test('compact project navigation has ten sections, one PLC / IO entry, and working adjacent navigation',()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');
 const menu=app.nodes.get('projectPartSelect');
 assert.equal(menu.value,'general');assert.equal(app.nodes.get('projectPartCount').textContent,'1 de 10');
 assert.equal(app.nodes.get('projectPartPrev').disabled,true);
 assert.equal((menu.innerHTML.match(/<option /g)||[]).length,10);
 assert.doesNotMatch(menu.innerHTML,/value="io"/);
 app.run('stepProjectPart(1)');assert.equal(menu.value,'motors');
 app.run('stepProjectPart(1)');assert.equal(menu.value,'plc');assert.equal(app.nodes.get('projectPartCount').textContent,'3 de 10');
 app.run('stepProjectPart(1)');assert.equal(menu.value,'power');
 app.run("showProjectPart('io')");assert.equal(menu.value,'plc');
 assert.equal(app.nodes.get('DI').value,'12');assert.deepEqual(app.writes,[]);
});

test('PLC contains the only editable machine IO controls and recalculates totals, saves and reloads them',async()=>{
 const plcMarkup=html.match(/<section data-part="plc">([\s\S]*?)<\/section>/)[1];
 assert.match(plcMarkup,/id="io"/);assert.match(plcMarkup,/id="plcReserve"/);
 assert.doesNotMatch(html,/<section data-part="io">/);
 const p={...legacy,motors:[{name:'M1',type:'directe',kw:'3',plate:'6'}]},app=createApp([p]);
 app.run('openSaved(0)');app.run("showProjectPart('plc')");
 app.nodes.get('DI').value='14';app.nodes.get('DO').value='6';app.nodes.get('AI').value='2';app.nodes.get('AO').value='1';app.nodes.get('plcReserve').value='20';
 app.run('refreshPlcPresentation()');
 const preview=app.nodes.get('plcPreviewIO').innerHTML;
 assert.match(preview,/Base 15 · Reserva \+3/);assert.match(preview,/Base 7 · Reserva \+2/);
 app.run('stepProjectPart(1)');app.run('stepProjectPart(-1)');assert.equal(app.nodes.get('DI').value,'14');
 await app.run('calculate()');assert.match(app.nodes.get('plc').innerHTML,/Base 15 · Reserva \+3/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));
 app.run('save()');const persisted=JSON.parse(app.storage.get('aee_projects'));
 assert.deepEqual(persisted[0].io,{DI:'14',DO:'6',AI:'2',AO:'1'});
 const reopened=createApp(persisted);reopened.run('openSaved(0)');reopened.run("showProjectPart('plc')");
 assert.equal(reopened.nodes.get('DI').value,'14');assert.equal(reopened.nodes.get('plcReserve').value,'20');
});

test('two new projects with identical names and different numbers and motors get independent IDs',()=>{
 const app=createApp([]);
 assert.equal(app.nodes.get('projectCopy').hidden,true);
 app.run('newProject()');app.nodes.get('number').value='QA-01';app.run('addMotor()');app.run('addMotor()');
 assert.equal(app.run('save()'),true);
 assert.equal(app.nodes.get('projectCopy').hidden,false);
 const first=JSON.parse(app.storage.get('aee_projects'))[0];
 app.run('newProject()');assert.equal(app.nodes.get('projectCopy').hidden,true);
 app.nodes.get('number').value='QA-02';app.run('addMotor()');
 assert.equal(app.run('save()'),true);
 const rows=JSON.parse(app.storage.get('aee_projects'));
 assert.equal(rows.length,2);assert.deepEqual(rows[0],first);assert.equal(rows[1].name,'Nou projecte');
 assert.equal(rows[0].number,'QA-01');assert.equal(rows[1].number,'QA-02');assert.equal(rows[0].motors.length,2);assert.equal(rows[1].motors.length,1);
 assert.ok(rows.every(p=>p.projectId));assert.notEqual(rows[0].projectId,rows[1].projectId);
 assert.match(app.nodes.get('projectList').innerHTML,/QA-01/);assert.match(app.nodes.get('projectList').innerHTML,/QA-02/);
 const restored=createApp(rows);restored.run('openSaved(0)');assert.equal(restored.nodes.get('number').value,'QA-01');
 restored.run('openSaved(1)');assert.equal(restored.nodes.get('number').value,'QA-02');assert.deepEqual(restored.writes,[]);
});

test('legacy same-name records are not migrated on open; rename updates exactly the opened record',()=>{
 const a={...legacy,name:'Mateix nom',number:'QA-01',unknownLegacyField:'conserva-ho'},b={...legacy,name:'Mateix nom',number:'QA-02',io:{DI:'7',DO:'5',AI:'1',AO:'0'}},app=createApp([a,b]);
 app.run('openSaved(1)');assert.deepEqual(app.writes,[]);assert.equal(app.nodes.get('projectCopy').hidden,false);
 app.nodes.get('name').value='Canvi de nom';app.nodes.get('notes').value='Notes noves';
 assert.equal(app.run('save()'),true);
 const saved=JSON.parse(app.storage.get('aee_projects'));assert.equal(saved.length,2);assert.deepEqual(saved[0],a);assert.equal(saved[1].name,'Canvi de nom');assert.equal(saved[1].number,'QA-02');assert.equal(saved[1].io.DI,'7');
 const id=saved[1].projectId;assert.ok(id);
 app.nodes.get('name').value='Mateix nom';assert.equal(app.run('save()'),true);
 const renamed=JSON.parse(app.storage.get('aee_projects'));assert.equal(renamed.length,2);assert.equal(renamed[1].projectId,id);assert.deepEqual(renamed[0],a);
 app.run('openSaved(0)');app.nodes.get('notes').value='canvi';assert.equal(app.run('save()'),true);assert.equal(JSON.parse(app.storage.get('aee_projects'))[0].unknownLegacyField,'conserva-ho');
});

test('explicit copy preserves source, receives a new ID, and subsequent saves update only copy',()=>{
 const app=createApp([legacy]);
 app.run('openSaved(0)');assert.equal(app.run('save()'),true);
 const original=JSON.parse(app.storage.get('aee_projects'))[0];
 app.nodes.get('DI').value='17';assert.equal(app.run('save(true)'),true);
 const rows=JSON.parse(app.storage.get('aee_projects'));assert.equal(rows.length,2);
 assert.deepEqual(rows[0],original);assert.equal(rows[1].name,legacy.name+' (còpia)');assert.equal(rows[1].io.DI,'17');assert.notEqual(rows[1].projectId,original.projectId);
 assert.equal(app.nodes.get('name').value,rows[1].name);
 app.nodes.get('name').value='Renombrada';app.nodes.get('DI').value='18';assert.equal(app.run('save()'),true);
 const edited=JSON.parse(app.storage.get('aee_projects'));assert.equal(edited.length,2);assert.deepEqual(edited[0],original);assert.equal(edited[1].projectId,rows[1].projectId);assert.equal(edited[1].io.DI,'18');
});

test('a stale saved record cannot overwrite a change from another tab, but may be copied',()=>{
 const p={...legacy,projectId:'id-one'},app=createApp([p]);
 app.run('openSaved(0)');app.nodes.get('name').value='El meu canvi';
 const external={...p,notes:'Canvi extern'};app.storage.set('aee_projects',JSON.stringify([external]));
 assert.equal(app.run('save()'),false);assert.equal(app.storage.get('aee_projects'),JSON.stringify([external]));assert.deepEqual(app.writes,[]);
 assert.match(app.alerts.at(-1),/No s’ha sobreescrit res/);
 assert.equal(app.run('save(true)'),true);
 const saved=JSON.parse(app.storage.get('aee_projects'));assert.deepEqual(saved[0],external);assert.equal(saved[1].name,'El meu canvi');
});

test('unreadable project storage and write failure leave original bytes untouched',()=>{
 const app=createApp([legacy]);app.storage.set('aee_projects','{malmès');app.run("show('projects')");
 assert.match(app.nodes.get('projectList').innerHTML,/No s’han pogut llegir/);
 app.run('newProject()');assert.equal(app.run('save()'),false);assert.equal(app.storage.get('aee_projects'),'{malmès');assert.deepEqual(app.writes,[]);
 const another=createApp([legacy]);another.run('openSaved(0)');another.context.localStorage.setItem=()=>{throw Error('QuotaExceededError')};
 another.nodes.get('name').value='Nou nom';assert.equal(another.run('save()'),false);
 assert.equal(another.storage.get('aee_projects'),JSON.stringify([legacy]));assert.match(another.alerts.at(-1),/No s’ha pogut desar/);
});

test('example is always independent, and malformed project records are retained verbatim',()=>{
 const a={...legacy,name:'Depuradora Roda'},bad={unrecognized:'retain me'},app=createApp([a,bad]);
 assert.match(app.nodes.get('projectList').innerHTML,/No s’han pogut llegir tots/);
 app.run('example()');assert.equal(app.nodes.get('projectCopy').hidden,true);
 assert.equal(app.run('save()'),true);
 const rows=JSON.parse(app.storage.get('aee_projects'));assert.equal(rows.length,3);assert.deepEqual(rows[0],a);assert.deepEqual(rows[1],bad);assert.equal(rows[2].name,'Depuradora Roda');assert.equal(rows[2].motors.length,5);
});

test('lock-aware save captures the intended editor, prevents a duplicate click, and leaves subsequent editor independent',async()=>{
 const app=createApp([]);let release;
 app.context.navigator.locks={request:(key,cb)=>{assert.equal(key,'aee-project-storage');return new Promise(resolve=>{release=()=>resolve(cb())})}};
 app.run('newProject()');app.nodes.get('name').value='Primera';
 const pending=app.run('save()');assert.equal(app.nodes.get('projectSave').disabled,true);assert.equal(app.run('save()'),false);
 app.run('newProject()');app.nodes.get('name').value='Segona';
 release();assert.equal(await pending,true);
 const rows=JSON.parse(app.storage.get('aee_projects'));assert.equal(rows.length,1);assert.equal(rows[0].name,'Primera');
 assert.equal(app.nodes.get('name').value,'Segona');assert.equal(app.nodes.get('projectCopy').hidden,true);
 assert.equal(app.nodes.get('projectSave').disabled,false);
 const second=app.run('save()');release();assert.equal(await second,true);
 assert.equal(JSON.parse(app.storage.get('aee_projects')).length,2);
});

test('lock failure returns controls to usable state without modifying local data',async()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');
 app.context.navigator.locks={request:()=>{throw Error('lock unavailable')}};
 assert.equal(app.run('save()'),false);assert.equal(app.nodes.get('projectSave').disabled,false);
 app.context.navigator.locks={request:()=>Promise.reject(Error('lock rejected'))};
 assert.equal(await app.run('save()'),false);assert.equal(app.nodes.get('projectSave').disabled,false);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
});

test('auxiliary services preserve disabled legacy settings; new project has habitual auxiliary requirements',()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('auxPsuEnabled').checked,false);
 assert.equal(app.nodes.get('auxSocketFields').hidden,true);
 assert.deepEqual(app.writes,[]);
 app.run('newProject()');assert.equal(app.nodes.get('auxPsuEnabled').checked,true);assert.equal(app.nodes.get('auxFanEnabled').checked,true);assert.equal(app.nodes.get('auxDcEnabled').checked,true);
});
test('auxiliary configured circuits are saved, calculated and exported with physical dimensions, without modifying others',async()=>{
 const p={...legacy,amps:'4',powerConfig:{mode:'total',feed:'230-1',brand:'Siemens',reserve:0,available:100},auxConfig:{brand:'Siemens',ac230:true,psu:{enabled:true,ib:'1',inA:'6',iz:'10',ik:'3',poles:'1P+N',curve:'C',confirmed:true,manual:true},socket:{enabled:true,ib:'10',inA:'16',iz:'20',ik:'4',poles:'1P+N',curve:'C',confirmed:true,rcd:'dedicated',rcdConfirmed:true},fan:{enabled:true,ref:'3239700',qty:'1',flow:'90',inA:'2',iz:'3',ik:'3',poles:'1P+N',curve:'C',confirmed:true,switchConfirmed:true,thermalConfirmed:true},dc:{enabled:true,mode:'electronic',style:'switch',overheadA:'.5',confirmed:true,rows:[{name:'Sensors',load:'.4',setting:'.5',iz:'1'},{name:'PLC',load:'1',setting:'2',iz:'3'}]}}};
 const app=createApp([p]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('auxSocketRcd').value,'dedicated');assert.equal(app.nodes.get('axdcname0').value,'Sensors');
 await app.run('calculate()');
 const refs=JSON.parse(app.run('JSON.stringify(bomRows())'));
 for(const ref of ['5TE6800','5SV1316-7KK16','3239700','3239300','3110000','6EP1961-2BA31']){const r=refs.find(x=>x.ref===ref);assert.ok(r,ref);assert.ok(r.dimension,ref);}
 assert.match(app.nodes.get('auxiliaryResults').innerHTML,/Components proposats/);
 assert.match(app.nodes.get('bom').innerHTML,/Distribució 24 V DC/);
 assert.equal(app.nodes.get('exportExcel').disabled,false);
 app.run('exportCSV()');const csv=await app.downloads[0].blob.text();assert.match(csv,/6EP1961-2BA31/);assert.match(csv,/Sensors, PLC/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));
 app.nodes.get('auxDcMode').value='mcb';app.run('auxDcChanged()');assert.equal(app.nodes.get('axdcfault0').hidden,false);assert.equal(app.nodes.get('axdcname0').value,'Sensors');assert.equal(app.nodes.get('auxDcConfirmed').checked,false);
 app.run('save()');const restored=createApp(JSON.parse(app.storage.get('aee_projects')));restored.run('openSaved(0)');assert.equal(restored.nodes.get('auxDcMode').value,'mcb');assert.equal(restored.nodes.get('axdcname0').value,'Sensors');
});

test('cabinet distribution settings round-trip including a manual pair of independent plates',()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('cabLayout').value,'split');
 app.nodes.get('cabEnabled').value='yes';app.nodes.get('cabMode').value='two-plates';app.run('cabChanged()');
 assert.equal(app.nodes.get('cabManual').hidden,false);assert.equal(app.nodes.get('cabManualWLabel').hidden,true);assert.equal(app.nodes.get('cabManualLeftWLabel').hidden,false);assert.equal(app.nodes.get('cabSplitLabel').hidden,true);
 app.nodes.get('cabManualLeftW').value='650';app.nodes.get('cabManualRightW').value='600';app.nodes.get('cabManualH').value='1200';app.nodes.get('cabManualD').value='350';app.nodes.get('cabTerminalReserve').value='120';app.run('save()');
 const data=JSON.parse(app.storage.get('aee_projects'));assert.equal(data[0].cabinetConfig.mode,'two-plates');assert.equal(data[0].cabinetConfig.manualLeftW,'650');assert.equal(data[0].cabinetConfig.manualRightW,'600');assert.equal(data[0].cabinetConfig.terminalReserve,'120');
 const a=createApp(data);a.run('openSaved(0)');assert.equal(a.nodes.get('cabManualLeftW').value,'650');assert.equal(a.nodes.get('cabManualRightW').value,'600');assert.equal(a.nodes.get('cabManualLeftWLabel').hidden,false);
});
test('new diagram renders individual bodies, separate lanes, ducts, inspection and zoom on the actual frontend',async()=>{
 const p={...legacy,motors:[{name:'M1',type:'G120C',kw:'7.5',plate:'14',controlMode:'profinet'}],cabinetConfig:{enabled:true,mode:'manual',layout:'split',split:'auto',manualW:1100,manualH:1400,manualD:400,terminalReserve:100,rows:[{type:'extra',ref:'Born genèric',qty:'12',zone:'terminal',mount:'din',w:'6',h:'50',d:'45'}]}},app=createApp([p]);
 app.run('openSaved(0)');await app.run('calculate()');
 const html=app.nodes.get('cabinetResults').innerHTML;
 assert.match(html,/Croquis de distribució a escala/);assert.match(html,/Potència · esquerra/);assert.match(html,/Maniobra · dreta/);assert.match(html,/Borns · inferior/);
 assert.match(html,/cabDuctVertical/);assert.match(html,/cabDuctHorizontal/);assert.match(html,/cab-device/);assert.match(html,/Referències per fila/);
 const n=app.run('cabInspectRecords.length');assert.ok(n>=12);
 app.run('cabInspectPart(1)');assert.match(app.nodes.get('cabInspect').textContent,/Núm\. 1/);
 app.run('cabZoom(50)');assert.equal(app.nodes.get('cabZoomLabel').textContent,'150%');assert.equal(app.nodes.get('cabMapInner').style.width,'150%');
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));assert.deepEqual(app.writes,[]);
});

test('project results are eleven independent folded folders with accurate states and unchanged material exports',async()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');
 const pending=app.run('calculate()'),keys=JSON.parse(app.run('JSON.stringify(resultFolderKeys)'));
 assert.equal(keys.length,11);assert.equal(app.nodes.get('resultFolders').hidden,false);
 for(const key of keys){assert.equal(app.nodes.get('resultFolder-'+key).open,false);assert.equal(app.nodes.get('resultStatus-'+key).textContent,'Calculant…'.replace('…', key==='bom'?'…':''));}
 app.run("openResultFolder('motors')");assert.equal(app.nodes.get('resultFolder-motors').open,true);
 await pending;assert.equal(app.nodes.get('resultFolder-motors').open,true);
 for(const key of keys.filter(k=>k!=='motors'))assert.equal(app.nodes.get('resultFolder-'+key).open,false);
 assert.match(app.nodes.get('resultStatus-plc').textContent,/Candidat/);
 assert.match(app.nodes.get('resultStatus-protection').textContent,/llista parcial/i);assert.equal(app.nodes.get('resultStatus-protection').className,'result-partial');
 assert.match(app.nodes.get('resultStatus-bom').textContent,/referències.*unitats.*llista parcial/);
 const rows=app.run('JSON.stringify(bomRows())');
 app.run("openResultFolder('bom',true)");assert.equal(app.nodes.get('resultFolder-bom').open,true);
 app.run('foldResults(true)');for(const key of keys)assert.equal(app.nodes.get('resultFolder-'+key).open,true);
 app.run('foldResults(false)');for(const key of keys)assert.equal(app.nodes.get('resultFolder-'+key).open,false);
 assert.equal(app.run('JSON.stringify(bomRows())'),rows);
 app.run('exportCSV()');assert.match(await app.downloads[0].blob.text(),/6SL3210-1KE21-7AF1/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
});
test('direct selector opens only its requested folder, full recalculate folds, invalid inputs hide stale results',async()=>{
 const app=createApp([legacy]);app.run('openSaved(0)');
 await app.run("calculate('cabinet')");
 assert.equal(app.nodes.get('resultFolder-cabinet').open,true);assert.equal(app.nodes.get('resultFolder-motors').open,false);
 await app.run("calculate('protection')");
 assert.equal(app.nodes.get('resultFolder-protection').open,true);assert.equal(app.nodes.get('resultFolder-aux').open,true);assert.equal(app.nodes.get('resultFolder-cabinet').open,false);
 await app.run('calculate()');assert.equal(app.nodes.get('resultFolder-protection').open,false);
 app.nodes.get('k0').value='0';await app.run('calculate()');
 assert.equal(app.nodes.get('resultFolders').hidden,true);assert.equal(app.nodes.get('exportExcel').disabled,true);
 assert.match(app.nodes.get('summary').innerHTML,/Revisa les dades/);
 assert.deepEqual(app.writes,[]);
});

test('terminal selector on actual frontend adds independent groups, accessories, dimensions, and exports without mutating saved project',async()=>{
 const p={...legacy,terminalConfig:{enabled:true,confirmed:true,rows:[{name:'Sensors',brand:'Weidmüller',ref:'1547610000',mode:'positions',qty:'21',spare:'1'},{name:'Motor',brand:'Phoenix Contact',ref:'3211757',mode:'bodies',qty:'4',spare:'0'}]},cabinetConfig:{enabled:true,mode:'manual',layout:'split',manualW:1200,manualH:1400,manualD:400}};
 const app=createApp([p]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('terminalEnabled').value,'yes');assert.equal(app.nodes.get('trqty0').value,'21');assert.equal(app.nodes.get('trref1').value,'3211757');
 await app.run("calculate('terminals')");
 assert.equal(app.nodes.get('resultFolder-terminals').open,true);
 assert.match(app.nodes.get('terminalResults').innerHTML,/16 borns|Borns físics/);
 const m=JSON.parse(app.run('JSON.stringify(bomRows())')),qty=ref=>m.find(x=>x.ref===ref)?.qty;
 assert.equal(qty('1547610000'),12);assert.equal(qty('1547690000'),1);assert.equal(qty('2661280000'),2);
 assert.equal(qty('3211757'),4);assert.equal(qty('3030420'),1);assert.equal(qty('3022276'),2);
 assert.ok(m.filter(x=>x.group==='Borns'||x.group==='Accessoris de borns').every(x=>x.dimension&&x.productUrl));
 assert.match(app.nodes.get('cabinetResults').innerHTML,/Croquis de distribució a escala/);
 assert.equal(app.run("cabInspectRecords.filter(r=>r.ref==='1547610000').length"),12);
 app.run('exportCSV()');assert.match(await app.downloads[0].blob.text(),/1547690000/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));assert.deepEqual(app.writes,[]);
 app.nodes.get('trbrand0').value='Phoenix Contact';app.run('terminalBrandChanged(0)');assert.equal(app.nodes.get('trref0').value,'');assert.equal(app.nodes.get('trqty0').value,'21');assert.equal(app.nodes.get('terminalConfirmed').checked,false);
 app.nodes.get('trref0').value='3210499';app.run('save()');const persisted=JSON.parse(app.storage.get('aee_projects'));const restored=createApp(persisted);restored.run('openSaved(0)');assert.equal(restored.nodes.get('trref0').value,'3210499');assert.equal(restored.nodes.get('trqty0').value,'21');
});

test('large terminal frontend lists 25 mm² compatible options and exports closed power terminals without a cover',async()=>{
 const p={...legacy,terminalConfig:{enabled:true,confirmed:true,rows:[{name:'Potència',brand:'Weidmüller',ref:'2551510000',mode:'bodies',qty:'3',spare:'0'},{name:'Sortida',brand:'Phoenix Contact',ref:'3212138',mode:'positions',qty:'4',spare:'1'},{name:'Alimentació',brand:'Phoenix Contact',ref:'3009118',mode:'bodies',qty:'2',spare:'0'}]},cabinetConfig:{enabled:true,mode:'manual',layout:'split',manualW:1200,manualH:1400,manualD:400}};
 const app=createApp([p]);app.run('openSaved(0)');
 assert.match(app.nodes.get('terminalRows').innerHTML,/35 mm² \(també 25 mm²\)/);
 await app.run("calculate('terminals')");
 assert.match(app.nodes.get('terminalResults').innerHTML,/Admet conductor de 25 o 35 mm²/);
 const m=JSON.parse(app.run('JSON.stringify(bomRows())')),qty=ref=>m.find(x=>x.ref===ref)?.qty;
 assert.equal(qty('2551510000'),3);assert.equal(qty('2661280000'),2);assert.equal(qty('3212138'),5);assert.equal(qty('3212060'),1);assert.equal(qty('3009118'),2);assert.equal(qty('1201662'),2);
 assert.equal(m.filter(x=>x.group==='Accessoris de borns').reduce((n,r)=>n+r.qty,0),7);
 assert.match(app.nodes.get('cabinetResults').innerHTML,/Croquis de distribució a escala/);
 assert.equal(app.run("cabInspectRecords.filter(r=>r.ref==='2551510000').length"),3);
 app.run('exportCSV()');assert.match(await app.downloads[0].blob.text(),/1201662/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p]));assert.deepEqual(app.writes,[]);
});

// Three anonymised synthetic audit projects, not user's saved data.
const qaTerm=(name,brand,ref,qty,mode='bodies',spare=0)=>({name,brand,ref,qty,mode,spare});
const qaBranch={enabled:true,ib:1,inA:6,iz:10,ik:4,poles:'1P+N',curve:'C',confirmed:true};
const qaAux={brand:'Siemens',ac230:true,psu:{...qaBranch,manual:true},socket:{...qaBranch,ib:10,inA:16,iz:20,rcd:'dedicated',rcdConfirmed:true},fan:{...qaBranch,ref:'3239700',qty:1,flow:90,inA:2,iz:3,switchConfirmed:true,thermalConfirmed:true},dc:{enabled:true,mode:'electronic',style:'switch',overheadA:'.5',confirmed:true,rows:[{name:'Sensors',load:'.4',setting:'.5',iz:'1'},{name:'PLC',load:'1',setting:'2',iz:'3'}]}};
const qaHmi={enabled:true,brand:'Weintek',family:'auto',size:7,sizeMode:'exact',qty:1,protocol:'auto',firmware:'4.1.2'};
const qaNet={enabled:true,mode:'project',topology:'star',confirmed:true,brand:'auto',profile:'auto',management:'auto',speed:100,other:0,uplinks:1,reservePct:20,minSpare:1};
const qaMotor=(name,kw,plate,type='directe',extras={})=>({name,kw,plate,type,...extras});
const qaBase={...legacy,client:'Fictici - només proves',notes:'No utilitzar per construir',number:'QA',generalConfig:{manufacturer:'Siemens',ib:12,iz:25,ikMax:4,ikMin:1,poles:'3P',breakerType:'mcb',curve:'C',switchMode:'not-required',rcdMode:'not-required'},powerConfig:{mode:'total',feed:'230-1',brand:'Siemens',reserve:20,available:100,confirmed:true},amps:'4',plcConfig:{manufacturer:'Siemens',family:'G2',variant:'DC/DC/DC',preferredCpu:'auto',aiMode:'voltage',aoMode:'voltage',reserve:20,driveNetwork:'profinet'},cabinetConfig:{enabled:true,mode:'manual',layout:'split',manualW:800,manualH:1000,manualD:300,confirmed:true},safetyConfig:{mode:'relay',assessed:true,rows:[{name:'Emergència',device:'estop',brand:'Siemens',signal:'nc2',qty:1,outputs:2,level:'PLr d',reset:'manual-edm',stop:'instant'}],powermA:150},hmiConfig:{enabled:false},switchConfig:{enabled:false},terminalConfig:{enabled:true,confirmed:true,rows:[qaTerm('Senyals','Weidmüller','1547610000',12,'positions',1),qaTerm('Motors','Phoenix Contact','3209510',6),qaTerm('PE','Phoenix Contact','3209536',2)]}};
const qaProjects=[
 {...qaBase,name:'QA1 – Bomba i ventilador',motors:[qaMotor('M1',2.2,4.2),qaMotor('M2',3,5.8)],io:{DI:8,DO:4,AI:0,AO:0},auxConfig:qaAux},
 {...qaBase,name:'QA2 – Depuradora multivariador',motors:[qaMotor('M1',7.5,14.2,'G120C',{controlMode:'profinet'}),qaMotor('M2',7.5,14,'G120C',{controlMode:'profinet'}),qaMotor('M3',11,20.5,'G120C',{controlMode:'profinet'}),qaMotor('M4',3,5.8),qaMotor('M5',2.2,4.2)],io:{DI:24,DO:16,AI:4,AO:2},hmiConfig:qaHmi,switchConfig:qaNet,amps:'8',generalConfig:{...qaBase.generalConfig,ib:55,iz:80,breakerType:'auto'},cabinetConfig:{...qaBase.cabinetConfig,manualW:1200,manualH:1400,manualD:400,manualDoorW:600,manualDoorH:1200},auxConfig:{...qaAux,fan:{...qaAux.fan,qty:2},dc:{...qaAux.dc,rows:[{name:'Sens.',load:1,setting:2,iz:3},{name:'PLC/HMI',load:2,setting:3,iz:4},{name:'Maniobra',load:1,setting:2,iz:3}]}},terminalConfig:{enabled:true,confirmed:true,rows:[qaTerm('DI/DO','Weidmüller','1547610000',40,'positions',2),qaTerm('AI/AO','Phoenix Contact','3210499',12,'positions',1),qaTerm('Potència','Weidmüller','2494000000',15),qaTerm('PE','Weidmüller','2494010000',5)]}},
 {...qaBase,name:'QA3 – Línia transportadora Schneider',motors:[...Array.from({length:6},(_,i)=>qaMotor('M'+(i+1),7.5,14,'ATV320',{controlMode:'ethernet-ip',formFactor:'compact',driveProtectionManufacturer:'Schneider Electric',driveProtectionRef:'GV2L32'})),...Array.from({length:3},(_,i)=>qaMotor('M'+(i+7),3,5.8,'directe',{protectionManufacturer:'Schneider Electric',contactorManufacturer:'Schneider Electric'})),qaMotor('M10',2.2,4.15,'soft',{softBrand:'Siemens',softDuty:'normal',softService:'S4',softStartSeconds:3,softStartMultiplier:3,softStartsPerHour:3,softOnPercent:20,softAmbientC:30,softAltitudeM:500,softControlSupply:'24dc',softControlCurrentmA:60})],io:{DI:64,DO:48,AI:8,AO:4},plcConfig:{...qaBase.plcConfig,manufacturer:'Schneider',family:'M241',driveNetwork:'ethernet-ip'},hmiConfig:{...qaHmi,brand:'Schneider Electric',size:10.1,qty:2},switchConfig:{...qaNet,other:3},amps:'16',powerConfig:{...qaBase.powerConfig,feed:'400-3'},generalConfig:{...qaBase.generalConfig,manufacturer:'Schneider Electric',ib:110,iz:150,ikMax:15,breakerType:'mccb'},cabinetConfig:{...qaBase.cabinetConfig,manualW:1600,manualH:1800,manualD:500,manualDoorW:700,manualDoorH:1500},auxConfig:{...qaAux,psu:{...qaAux.psu,poles:'3P',inA:6},dc:{...qaAux.dc,rows:[{name:'PLC',load:2,setting:3,iz:4},{name:'HMI',load:2,setting:3,iz:4},{name:'Maniobra',load:3,setting:4,iz:5},{name:'Sensors',load:1,setting:2,iz:3}]}},terminalConfig:{enabled:true,confirmed:true,rows:[qaTerm('Senyals','Phoenix Contact','3210499',120,'positions',4),qaTerm('Potència','Weidmüller','2551510000',30),qaTerm('PE','Weidmüller','2551520000',10)]}}
];
const qaOverlap=(a,b)=>a.x<b.x+b.w-1e-8&&a.x+a.w>b.x+1e-8&&a.y<b.y+b.h-1e-8&&a.y+a.h>b.y+1e-8;
for(const [i,p] of qaProjects.entries())test('synthetic end-to-end project '+(i+1)+': compact layout, unchanged BOM, saved data and exports',async()=>{
 const app=createApp([p,legacy]);app.run('openSaved(0)');await app.run('calculate()');
 const rr=JSON.parse(app.run('JSON.stringify(bomRows())')),qty=rr.reduce((n,r)=>n+r.qty,0);
 assert.equal(rr.length,[23,34,22][i]);assert.equal(qty,[42,93,139][i]);
 const r=JSON.parse(await app.run(`(async()=>{const p=read(),[catalog,dims]=await loadCabData(),a=AEECabinet.combineAuxiliaries(materials,dims,p.cabinetConfig.rows);return JSON.stringify(AEECabinet.choose(catalog,a.entries,a.materials,p.cabinetConfig,true))})()`));
 const f=r.selected;
 if(process.env.AEE_QA_REPORT)console.log(p.name, f?{usedHeight:f.usedHeight,rows:f.rows.length,free:f.freeHeight,rail:f.railMm,duct:f.ductMm,split:f.columns.map(c=>[c.key,c.w,c.usedHeight]),roles:f.rows.map(r=>r.roles)}:r.diagnostics);
 assert.ok(f,JSON.stringify(r.diagnostics));assert.equal(r.addToBOM,false);
 assert.ok(f.rows.every(row=>row.parts.every(b=>b.zone==='terminal'||(row.col==='power'?['power','drive'].includes(b.zone):['control','plc'].includes(b.zone)))));
 const blocks=f.rows.flatMap(row=>row.parts);
 for(let j=0;j<blocks.length;j++){let b=blocks[j];assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=Number(f.q.plateWidthMm)+1e-8&&b.y+b.h<=Number(f.q.plateHeightMm)+1e-8);assert.ok(f.ducts.every(d=>!qaOverlap(b,d)));assert.ok(blocks.slice(j+1).every(d=>!qaOverlap(b,d)));}
 if(i<2)assert.ok(f.rows.some(r=>r.col==='control'&&r.parts.some(b=>b.role==='supply')));
 assert.ok(f.rows.filter(r=>r.col==='terminal').every(row=>row.parts.every(b=>b.role==='terminal')));
 assert.match(app.nodes.get('cabinetResults').innerHTML,/Croquis de distribució a escala/);
 assert.equal(app.run('bomPartial()'),true);
 app.run('exportCSV()');app.run('exportExcel()');assert.equal(app.downloads.length,2);const csv=await app.downloads[0].blob.text();assert.ok(rr.every(x=>csv.includes(x.ref)));
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([p,legacy]));assert.deepEqual(app.writes,[]);
 app.run('save()');const saved=JSON.parse(app.storage.get('aee_projects'));assert.deepEqual(saved[1],legacy);
 const restored=createApp(saved);restored.run('openSaved(0)');await restored.run('calculate()');assert.equal(restored.run('JSON.stringify(bomRows())'),app.run('JSON.stringify(bomRows())'));
});
test('cabinet actual frontend explains missing door dimensions without falsely suggesting only a larger cabinet',async()=>{
 const p={...qaProjects[1],cabinetConfig:{...qaProjects[1].cabinetConfig,manualDoorW:'',manualDoorH:''}},app=createApp([p]);app.run('openSaved(0)');await app.run('calculate()');
 assert.match(app.nodes.get('cabinetResults').innerHTML,/Què impedeix la distribució/);
 assert.match(app.nodes.get('cabinetResults').innerHTML,/Falten l’amplada i\/o l’alçada útils de la porta.*cMT2078X/);
 assert.doesNotMatch(app.nodes.get('cabinetResults').innerHTML,/Croquis de distribució a escala/);
});

test('remote automatic mode solves QA3, keeps same machine signals, includes station in network and BOM, not main cabinet',async()=>{
 const p={...qaProjects[2],plcConfig:{...qaProjects[2].plcConfig,remoteMode:'auto'}},app=createApp([p,legacy]);app.run('openSaved(0)');await app.run('calculate()');
 const r=JSON.parse(app.run('JSON.stringify(selectedRemotePLC)'));assert.ok(r.localResult.selected);
 assert.equal(r.stations.length,1);assert.equal(r.network.eip,1);assert.deepEqual(r.localBase.map((n,i)=>n+r.remoteBase[i]),[68,52,8,4]);
 const rows=JSON.parse(app.run('JSON.stringify(bomRows())')),head=rows.find(x=>x.ref==='TM3BCEIP');assert.equal(head.qty,1);assert.match(head.usage,/Estació remota 1/);
 assert.match(app.nodes.get('plc').innerHTML,/Estació 1 · Modicon TM3/);assert.match(app.nodes.get('switchResults').innerHTML,/Estacions remotes EtherNet\/IP<\/td><td>1/);
 assert.match(app.nodes.get('power').innerHTML,/fonts de les estacions remotes/);
 assert.match(app.nodes.get('cabinetResults').innerHTML,/No s’inclouen 1 estacions remotes/);assert.doesNotMatch(app.nodes.get('cabinetResults').innerHTML,/TM3BCEIP/);
 assert.equal(app.run('bomPartial()'),true);app.run('exportCSV()');assert.match(await app.downloads[0].blob.text(),/TM3BCEIP.*Estació remota 1/);
 assert.deepEqual(app.writes,[]);assert.equal(app.storage.get('aee_projects'),JSON.stringify([p,legacy]));
});
test('remote manual two stations survive saving and reopening; local-only legacy stays unchanged',async()=>{
 const p={...qaProjects[1],plcConfig:{...qaProjects[1].plcConfig,remoteMode:'manual',remoteStations:[{DI:12,DO:8,AI:2,AO:1},{DI:12,DO:8,AI:2,AO:1}]}},app=createApp([p,legacy]);app.run('openSaved(0)');
 assert.equal(app.nodes.get('plcRemoteMode').value,'manual');assert.equal(app.nodes.get('plcRemoteCount').value,'2');assert.equal(Number(app.nodes.get('plcRemote2DI').value),12);await app.run('calculate()');
 const r=JSON.parse(app.run('JSON.stringify(selectedRemotePLC)'));assert.deepEqual(r.localBase,[2,2,0,0]);assert.equal(r.stations.length,2);
 const m=JSON.parse(app.run('JSON.stringify(materials)'));assert.equal(m['6ES7155-6AU30-0CN0'].n,2);assert.equal(m['6ES7155-6AU30-0CN0'].remoteQty,2);
 assert.match(app.nodes.get('switchResults').innerHTML,/Estacions remotes PROFINET<\/td><td>2/);
 app.run('save()');const saved=JSON.parse(app.storage.get('aee_projects'));assert.deepEqual(saved[1],legacy);
 const restored=createApp(saved);restored.run('openSaved(0)');await restored.run('calculate()');assert.deepEqual(JSON.parse(restored.run('JSON.stringify(selectedRemotePLC)')).remoteBase,r.remoteBase);
 restored.run('openSaved(1)');await restored.run('calculate()');assert.equal(restored.nodes.get('plcRemoteMode').value,'local');assert.equal(restored.run('selectedRemotePLC'),null);
});
test('manual invalid remote assignment leaves no PLC or stale remote quantities',async()=>{
 const p={...qaProjects[0],plcConfig:{...qaProjects[0].plcConfig,remoteMode:'manual',remoteStations:[{DI:999,DO:1,AI:0,AO:0}]}},app=createApp([p]);app.run('openSaved(0)');await app.run('calculate()');
 assert.match(app.nodes.get('plc').innerHTML,/no poden superar|quantitats/);assert.equal(app.run('selectedRemotePLC'),null);assert.equal(app.run('selectedHmiCPU'),null);assert.equal(app.run('bomPartial()'),true);
});

for(const [i,p] of qaProjects.entries())test('cut plan QA '+(i+1)+' matches sketch and exports separately, with no BOM or storage changes',async()=>{
 const app=createApp([p,legacy]);app.run('openSaved(0)');await app.run('calculate()');
 const plan=JSON.parse(app.run('JSON.stringify(cabCutPlan)'));assert.ok(plan?.pieces.length);assert.equal(plan.partial,true);if(process.env.AEE_QA_REPORT)console.log('Tall QA '+(i+1),{railCount:plan.railCount,railMm:plan.railMm,ductCount:plan.ductCount,ductMm:plan.ductMm});
 assert.equal(plan.railCount,plan.pieces.filter(x=>x.type==='rail').length);assert.equal(plan.ductCount,plan.pieces.filter(x=>x.type==='duct').length);
 const f=JSON.parse(await app.run(`(async()=>{const p=read(),[catalog,dims]=await loadCabData(),a=AEECabinet.combineAuxiliaries(materials,dims,p.cabinetConfig.rows);return JSON.stringify(AEECabinet.choose(catalog,a.entries,a.materials,p.cabinetConfig,true).selected)})()`));
 assert.equal(plan.railMm,f.railMm);assert.equal(plan.ductMm,f.ductMm);
 const html=app.nodes.get('cabinetResults').innerHTML;assert.match(html,/Llista de tall orientativa/);assert.match(html,/Mostrar IDs de tall/);assert.ok(plan.pieces.every(x=>html.includes(x.id)));assert.equal(app.nodes.get('exportCuts').disabled,false);
 app.run('cabToggleCutLabels()');assert.equal(app.nodes.get('cabCutToggle').textContent,'Ocultar IDs de tall');app.run('cabToggleCutLabels()');assert.equal(app.nodes.get('cabCutToggle').textContent,'Mostrar IDs de tall');
 const before=app.run('JSON.stringify(bomRows())');app.run('exportCutCSV()');assert.equal(app.downloads.length,1);const csv=await app.downloads[0].blob.text();assert.match(app.downloads[0].filename,/^talls-.*-orientatius-parcial\.csv$/);assert.match(csv,/Longitud peça \(mm\)/);assert.equal(csv.split('\r\n').length,plan.pieces.length+1);assert.ok(plan.pieces.every(x=>csv.includes('"'+x.id+'"')));assert.ok(csv.includes('PARCIAL'));
 app.run('exportExcel()');const bytes=Buffer.from(await app.downloads[1].blob.arrayBuffer());assert.ok(bytes.includes(Buffer.from('Tall carrils i canaletes')));assert.ok(bytes.includes(Buffer.from('Resum de tall')));assert.ok(bytes.includes(Buffer.from('TOTAL CARRILS')));assert.ok(bytes.includes(Buffer.from('Longitud peça (mm)')));if(process.env.AEE_CUT_XLSX&&i===0)fs.writeFileSync(process.env.AEE_CUT_XLSX,bytes);
 assert.equal(app.run('JSON.stringify(bomRows())'),before);assert.equal(app.storage.get('aee_projects'),JSON.stringify([p,legacy]));assert.deepEqual(app.writes,[]);
 // A new/failed calculation must never export the previous project's cut list.
 app.run('openSaved(1)');await app.run('calculate()');assert.equal(app.run('cabCutPlan'),null);app.run('exportCutCSV()');assert.equal(app.downloads.length,2);
});
test('cut plan uses separate plate labels, refuses impossible layout and escapes spreadsheet formulas',async()=>{
 const p={...qaProjects[0],name:'=1+1',cabinetConfig:{...qaProjects[0].cabinetConfig,mode:'two-plates',manualLeftW:650,manualRightW:700,manualH:1400,manualD:400}},app=createApp([p]);
 app.run('openSaved(0)');await app.run('calculate()');const plan=JSON.parse(app.run('JSON.stringify(cabCutPlan)'));assert.equal(plan.panels,2);assert.deepEqual(plan.plateSizes.map(p=>p.widthMm),[650,700]);
 assert.match(app.nodes.get('cabinetResults').innerHTML,/Placa 2 · dreta/);app.run('exportCutCSV()');assert.match(await app.downloads[0].blob.text(),/"'=1\+1"/);
 app.nodes.get('cabManualD').value='10';await app.run('calculate()');assert.equal(app.run('cabCutPlan'),null);app.run('exportCutCSV()');assert.equal(app.downloads.length,1);
});
test('new cabinet accessories appear in BOM and export, relays on the plate and hosted accessories not on DIN rail, legacy saved project stays untouched',async()=>{
 const p={...qaProjects[0],terminalConfig:{enabled:true,confirmed:true,rows:[{name:'24V',brand:'Weidmüller',ref:'1521850000',mode:'bodies',qty:12,spare:0,bridge10:1,bridge2:1,markers:12}],relayEnabled:true,relayConfirmed:true,relayRows:[{name:'K',ref:'2618000000',qty:8},{name:'K2',ref:'2900299',qty:2}]},cabinetConfig:{...qaProjects[0].cabinetConfig,mode:'manual',manualW:1200,manualH:1400,manualD:400}};
 const app=createApp([p,legacy]);app.run('openSaved(0)');await app.run('calculate()');
 const rows=JSON.parse(app.run('JSON.stringify(bomRows())'));
 for(const [ref,qty,host] of [['2618000000',8,false],['2900299',2,false],['1527690000',1,true],['1527540000',1,true],['1609801044',12,true]]){const b=rows.find(x=>x.ref===ref);assert.ok(b,ref);assert.equal(b.qty,qty);assert.equal(b.hostMounted,host);}
 assert.match(app.nodes.get('terminalResults').innerHTML,/110 mA/);
 assert.match(app.nodes.get('cabinetResults').innerHTML,/2618000000/);assert.doesNotMatch(app.nodes.get('cabinetResults').innerHTML,/1527690000/);
 app.run('exportCSV()');assert.match(await app.downloads[0].blob.text(),/1527690000.*Muntat sobre born/);
 assert.deepEqual(app.writes,[]);assert.equal(app.storage.get('aee_projects'),JSON.stringify([p,legacy]));
 app.run('save()');const saved=JSON.parse(app.storage.get('aee_projects'));assert.deepEqual(saved[1],legacy);
 const restored=createApp(saved);restored.run('openSaved(0)');assert.equal(restored.nodes.get('trbridge100').value,'1');assert.equal(restored.nodes.get('irqty0').value,'8');
 restored.run('openSaved(1)');assert.equal(restored.nodes.get('relayEnabled').value,'no');
});
