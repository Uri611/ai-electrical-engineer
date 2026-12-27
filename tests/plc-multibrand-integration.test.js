'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const S=require('../plc-selector');
const SCH=require('../plc-schneider-selector');
const O=require('../plc-omron-selector');
const M=require('../motor-selector');
const readCatalog=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','catalog',f),'utf8'));
// Use production calculation and rendering functions with a minimal DOM stub.
// This tests app integration, not the physical PLC or an actual browser viewport.
function app(failFile){
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function calculate()'))[1];
 const code=inline.slice(0,inline.indexOf("$('catalogTable').innerHTML="));
 const nodes=new Map();
 const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',checked:false,disabled:false,innerHTML:'',hidden:false});return nodes.get(id)};
 let filename;
 const ctx={document:{getElementById:get,createElement:()=>({click(){filename=this.download}})},window:{AEEMotor:M,AEEPlc:S,AEEPlcSchneider:SCH,AEEPlcOmron:O},AEEMotor:M,AEEPlc:S,AEEPlcSchneider:SCH,AEEPlcOmron:O,console,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{}},Blob,setTimeout:()=>{},fetch:async(url)=>{const f=url.split('/').pop().split('?')[0];if(failFile===f)return {ok:false};return {ok:true,json:async()=>readCatalog(f)}}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const roda=[7.5,7.5,11,3,2.2].map((kw,i)=>({name:'M'+(i+1),kw,type:i<3?'G120C':'directe',plate:''}));
 const small=[{name:'M1',kw:2.2,type:'directe',plate:4.2}];
 const defaultSettings={manufacturer:'Siemens',family:'G2',variant:'DC/DC/DC',preferredCpu:'auto',aiMode:'universal',aoMode:'universal',reserve:0,pnExtra:0,ethernetExtra:0,driveNetwork:'profinet',serialPorts:0,serialType:'rs485',pushPull:false};
 function setProject(settings={},motors=roda,io={DI:24,DO:16,AI:4,AO:2}){
  ctx.mockProject={name:'Depuradora Roda',motors,io,amps:'',plcConfig:{...defaultSettings,...settings}};
  vm.runInContext("read=()=>mockProject",ctx);
 }
 setProject();
 return {ctx,get,small,roda,setProject,calculate:()=>vm.runInContext('calculate()',ctx),materials:()=>vm.runInContext('JSON.parse(JSON.stringify(materials))',ctx),apply:s=>{ctx.saved=s;vm.runInContext('applyPlcSettings(saved)',ctx)},exportCSV:()=>{vm.runInContext('exportCSV()',ctx);return filename;}};
}
test('legacy saved PLC settings keep Siemens family, CPU and default PROFINET',()=>{
 const a=app();a.apply({family:'G1',preferredCpu:'G1:1214C',variant:'DC/DC/DC',pnExtra:2});assert.equal(a.get('plcManufacturer').value,'Siemens');assert.equal(a.get('plcFamily').value,'G1');assert.equal(a.get('plcCpuPreference').value,'G1:1214C');assert.equal(a.get('plcDriveNetwork').value,'profinet');assert.equal(a.get('plcPnExtra').value,2);
});
test('new manufacturer, family, exact CPU and protocol persist through settings restore',()=>{
 for(const [brand,engine] of [['Schneider',SCH],['Omron',O]]){
  const a=app(),cpu=engine.cpuOptions[0];assert.ok(cpu.ref);assert.ok(engine.families.includes(cpu.family));
  a.apply({manufacturer:brand,family:cpu.family,preferredCpu:cpu.ref,driveNetwork:'ethernet-ip',ethernetExtra:2,aiMode:'current',aoMode:'voltage'});
  assert.equal(a.get('plcManufacturer').value,brand);assert.equal(a.get('plcFamily').value,cpu.family);assert.equal(a.get('plcCpuPreference').value,cpu.ref);assert.equal(a.get('plcDriveNetwork').value,'ethernet-ip');assert.equal(a.get('plcAiMode').value,'current');assert.equal(a.get('plcAoMode').value,'voltage');assert.equal(a.get('plcPushPullLabel').hidden,true);
  const s=vm.runInContext('readPlcSettings()',a.ctx);assert.equal(s.manufacturer,brand);assert.equal(s.preferredCpu,cpu.ref);assert.equal(s.ethernetExtra,2);
 }
});
test('Siemens Roda keeps previous candidate and PROFINET counts',async()=>{const a=app();await a.calculate();assert.ok(a.materials()['6ES7214-1AH50-0XB0']);assert.match(a.get('plc').innerHTML,/PROFINET IO requerit: 3/);assert.equal(a.exportCSV(),'materials-preliminars-parcial.csv')});
test('Schneider M221 and Omron CP2E select local digital project without fieldbus',async()=>{
 for(const [brand,family] of [['Schneider','M221'],['Omron','CP2E']]){
  const a=app();a.setProject({manufacturer:brand,family},a.small,{DI:6,DO:4,AI:0,AO:0});await a.calculate();
  assert.match(a.get('plc').innerHTML,/Seleccionada/);assert.match(a.get('bom').innerHTML,new RegExp('Candidat '+brand));
  assert.ok(Object.values(a.materials()).some(x=>x.desc.includes('candidat '+(brand==='Schneider'?'Schneider Electric':'Omron'))));assert.equal(a.get('exportMaterials').disabled,false);
 }
});
test('changing brand with existing PN drives never silently selects incompatible PLC',async()=>{
 const a=app();await a.calculate();for(const brand of ['Schneider','Omron']){
  a.setProject({manufacturer:brand,family:'auto'});await a.calculate();
  assert.match(a.get('plc').innerHTML,/requereix PROFINET IO/);assert.doesNotMatch(a.get('plc').innerHTML,/Seleccionada/);
  assert.ok(!Object.values(a.materials()).some(x=>x.desc.includes('candidat PLC')||x.desc.includes('candidat Schneider')||x.desc.includes('candidat Omron')));
  assert.ok(a.materials()['6SL3210-1KE21-7AF1']);assert.equal(a.exportCSV(),'materials-preliminars-parcial.csv');
 }
});
test('Roda with explicit EtherNet/IP proposes a Schneider network-capable PLC',async()=>{
 const a=app();a.setProject({manufacturer:'Schneider',family:'auto',driveNetwork:'ethernet-ip'});await a.calculate();
 assert.match(a.get('plc').innerHTML,/EtherNet\/IP requerit: 3/);assert.match(a.get('plc').innerHTML,/Seleccionada/);assert.match(a.get('bom').innerHTML,/candidat Schneider Electric/);assert.ok(!a.materials()['6ES7214-1AH50-0XB0']);
});
test('Omron NX1P2 Roda with explicit EtherNet/IP and voltage/current analog ranges',async()=>{
 const a=app();a.setProject({manufacturer:'Omron',family:'NX1P2',driveNetwork:'ethernet-ip',aiMode:'voltage',aoMode:'current'});await a.calculate();
 assert.match(a.get('plc').innerHTML,/EtherNet\/IP requerit: 3/);assert.match(a.get('plc').innerHTML,/Seleccionada/);assert.match(a.get('bom').innerHTML,/candidat Omron/);assert.ok(!a.materials()['6ES7214-1AH50-0XB0']);
});
test('Siemens with EtherNet/IP requested or another EIP device is blocked',async()=>{
 const a=app();a.setProject({driveNetwork:'ethernet-ip'});await a.calculate();assert.match(a.get('plc').innerHTML,/no scanner EtherNet\/IP/);assert.ok(!a.materials()['6ES7214-1AH50-0XB0']);
 a.setProject({ethernetExtra:1},a.small,{DI:4,DO:4,AI:0,AO:0});await a.calculate();assert.match(a.get('plc').innerHTML,/no scanner EtherNet\/IP/);
});
test('additional PN devices block Schneider and Omron even with zero drives',async()=>{
 for(const brand of ['Schneider','Omron']){const a=app();a.setProject({manufacturer:brand,family:'auto',driveNetwork:'ethernet-ip',pnExtra:1},a.small,{DI:0,DO:0,AI:0,AO:0});await a.calculate();assert.match(a.get('plc').innerHTML,/requereix PROFINET IO/)}
});
test('loading error yields a clearly partial BOM, keeps motor candidates and no PLC',async()=>{
 for(const [brand,engine] of [['Schneider',SCH],['Omron',O]]){const a=app(engine.catalogFiles[0][0]);a.setProject({manufacturer:brand,family:'auto',driveNetwork:'ethernet-ip'});await a.calculate();assert.match(a.get('plc').innerHTML,/No s’han pogut carregar/);assert.match(a.get('bom').innerHTML,/No disponible; llista parcial/);assert.ok(a.materials()['6SL3210-1KE21-7AF1']);assert.equal(a.exportCSV(),'materials-preliminars-parcial.csv')}
});
test('manifest total agrees with all actual datasets, no brand-reference duplicate',()=>{
 const m=readCatalog('manifest.json'),rows=m.files.flatMap(f=>{const d=readCatalog(f.path);assert.equal(d.products.length,f.count);return d.products});
 assert.equal(rows.length,m.total);assert.equal(new Set(rows.map(p=>p.manufacturer+'|'+p.ref)).size,rows.length);
});
