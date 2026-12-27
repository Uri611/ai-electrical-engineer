'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const M=require('../motor-selector');
const readCatalog=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','catalog',f),'utf8'));
const data={drives:readCatalog('siemens-g120c.json').products,protectors:readCatalog('siemens-3rv2.json').products,contactors:readCatalog('siemens-3rt2.json').products,auxiliaries:readCatalog('motor-auxiliaries.json').products};
const drive=(kw,plate='',extra={})=>M.select(data,{name:'M',type:'G120C',kw,plate,...extra});
const direct=(kw,plate='',extra={})=>M.select(data,{name:'M',type:'directe',kw,plate,...extra});
test('168 exact references, no duplicates',()=>{const refs=Object.values(data).flat().map(x=>x.ref);assert.equal(refs.length,168);assert.equal(new Set(refs).size,168)});
test('7.5 kW G120C LO uses catalogue PN and documented IEC input protection',()=>{const r=drive(7.5);assert.equal(r.drive.product.ref,'6SL3210-1KE21-7AF1');assert.equal(r.drive.inputA,21.5);assert.equal(r.drive.outputA,16.5);assert.equal(r.protection.ref,'3RV2021-4EA10');assert.equal(r.protectionRule.maxIccKA,55);assert.equal(r.protectionRule.minIccKA,.48);assert.equal(r.protectionRule.volumeM3,.06);assert.equal(r.contactor,null);assert.ok(r.estimated);assert.ok(r.complete)});
test('11 kW G120C uses IEC-listed 52 A family, not a guessed 36 A type',()=>{const r=drive(11);assert.equal(r.drive.product.ref,'6SL3210-1KE22-6AF1');assert.equal(r.protection.ref,'3RV2031-4WA10');assert.equal(r.protectionRule.volumeM3,.14)});
test('LO/HO selects by both power and available output A',()=>{assert.equal(drive(7.5,'',{duty:'HO'}).drive.product.ref,'6SL3210-1KE22-6AF1');assert.equal(drive(7.5,26,{duty:'LO'}).drive.product.ref,'6SL3210-1KE23-2AF1');assert.equal(drive(7.5,26,{duty:'HO'}).drive.product.ref,'6SL3210-1KE23-8AF1')});
test('filter choice is respected',()=>{assert.equal(drive(7.5,14,{filter:'none'}).drive.product.ref,'6SL3210-1KE21-7UF1')});
test('every selected drive satisfies power, output current, filter and PROFINET',()=>{for(const kw of [.55,.75,1.1,1.5,2.2,3,4,5.5,7.5,11,15,18.5,22,30,37,45,55,75,90,110,132])for(const duty of ['LO','HO'])for(const filter of ['class A','none']){const r=drive(kw,'',{duty,filter});if(r.drive){assert.ok(r.drive.powerKW>=kw);assert.ok(r.drive.outputA>=r.motorA);assert.equal(r.drive.product.lineFilter,filter);assert.match(r.drive.product.network,/PROFINET/)}else assert.ok(!r.complete)}});
test('no arbitrary protection for G120C sizes above mapped 3RV2',()=>{const r=drive(75);assert.ok(r.drive);assert.equal(r.protection,null);assert.equal(r.complete,false);assert.match(r.missing[0],/Protecció d’entrada/)});
test('unavailable drive cannot produce a protection or contactor',()=>{const r=drive(150,300);assert.equal(r.drive,null);assert.equal(r.protection,null);assert.equal(r.contactor,null);assert.ok(!r.complete)});
test('22 kW G120C uses a listed family',()=>{const r=drive(22,40);assert.ok(r.drive);assert.match(r.protection.ref,/^3RV20[34][12]-4KA/);assert.equal(r.protectionRule.volumeM3,.6)});
test('direct 3 kW now finds an AC-3 contactor and correct 3RV2',()=>{const r=direct(3);assert.equal(r.protection.ref,'3RV2011-1GA10');assert.equal(r.contactor.ref,'3RT2015-1BB41');assert.ok(r.complete);assert.equal(r.drive,null)});
test('direct 2.2 kW with plate amperes does not use estimated current',()=>{const r=direct(2.2,4.1);assert.equal(r.motorA,4.1);assert.ok(!r.estimated);assert.equal(r.protection.ref,'3RV2011-1FA10');assert.equal(r.contactor.ref,'3RT2015-1BB41')});
test('direct contactor considers amperes even when kW is low',()=>{const r=direct(3,10);assert.ok(r.contactor.ratedA400Vac>=10);assert.ok(r.contactor.ratedKW400Vac>=3);assert.ok(r.protection.minA<=10&&r.protection.maxA>=10)});
test('direct 30 kW current fits all candidates, coil and auxiliary contact match',()=>{const r=direct(30,57);assert.ok(r.protection.minA<=57&&r.protection.maxA>=57);assert.ok(r.contactor.ratedKW400Vac>=30&&r.contactor.ratedA400Vac>=57);assert.ok(r.contactor.coilMinV<=24&&r.contactor.coilMaxV>=24&&r.contactor.auxNO>=1)});
test('direct beyond catalogue marks unresolved materials',()=>{const r=direct(100,190);assert.equal(r.protection,null);assert.equal(r.contactor,null);assert.equal(r.missing.length,2)});
test('reject invalid motor input',()=>{for(const m of [{kw:0,plate:''},{kw:3,plate:0},{kw:'Infinity',plate:''},{kw:3,plate:'Infinity'},{kw:3,plate:2,type:'other'}])assert.throws(()=>M.select(data,{type:'directe',...m}))});
test('only exact allowed list entry, not generic 3RV range, is used',()=>{const d=drive(7.5).drive;const altered=data.protectors.filter(p=>!/^3RV20[23]1-4EA/.test(p.ref));assert.equal(M.chooseDriveProtection(altered,d),null)});
test('no unsafe substitution for absent filter variant',()=>{assert.equal(M.chooseDrive(data.drives.filter(p=>p.lineFilter==='none'),7.5,14,'LO','class A'),null)});
// Exercise actual index.html calculate() and renderBOM()/motorResultCards() with
// a minimal DOM stub. This is a scripted integration test, not a browser layout test.
function app(failMotor=false){
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function calculate()'))[1];
 const code=inline.slice(0,inline.indexOf("$('catalogTable').innerHTML="));
 const nodes=new Map();
 const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',checked:false,disabled:false,innerHTML:'',hidden:false});return nodes.get(id)};
 const ctx={document:{getElementById:get},window:{AEEMotor:M,AEEPlc:require('../plc-selector')},AEEMotor:M,AEEPlc:require('../plc-selector'),console,fetch:async(url)=>{const f=url.split('/').pop().split('?')[0];if(failMotor&&f==='siemens-g120c.json')return {ok:false};return {ok:true,json:async()=>readCatalog(f)}}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const models=[7.5,7.5,11,3,2.2].map((kw,i)=>({name:'M'+(i+1),kw,type:i<3?'G120C':'directe',plate:''}));
 function setModels(models){
  ctx.mockProject={name:'Depuradora Roda',motors:models,io:{DI:24,DO:16,AI:4,AO:2},amps:'',plcConfig:{family:'G2',variant:'DC/DC/DC',preferredCpu:'auto',aiMode:'universal',aoMode:'universal',reserve:0,pnExtra:0,serialPorts:0,serialType:'rs485',pushPull:false}};
  vm.runInContext("read=()=>mockProject",ctx);
 }
 setModels(models);
 return {ctx,get,setModels,calculate:()=>vm.runInContext('calculate()',ctx),materials:()=>vm.runInContext('JSON.parse(JSON.stringify(materials))',ctx)};
}
test('real calculate integration builds five motor cards, correct BOM quantities and PLC',async()=>{
 const a=app();const pending=a.calculate();assert.ok(a.get('exportMaterials').disabled);await pending;
 const cards=a.get('motorResults').innerHTML,bom=a.materials();
 assert.equal((cards.match(/class="motor-result-card"/g)||[]).length,5);
 assert.match(cards,/6SL3210-1KE21-7AF1/);assert.match(cards,/3RV2021-4EA10/);assert.match(cards,/3RV2031-4WA10/);assert.match(cards,/3RV2011-1GA10/);assert.match(cards,/3RT2015-1BB41/);
 assert.equal(bom['6SL3210-1KE21-7AF1'].n,2);assert.equal(bom['3RV2021-4EA10'].n,2);assert.equal(bom['3RT2015-1BB41'].n,2);
 assert.ok(bom['6ES7214-1AH50-0XB0']);assert.ok(!bom['3RV2021-4DA10-0DA0']);assert.match(a.get('plc').innerHTML,/PROFINET IO requerit: 3/);assert.ok(!a.get('exportMaterials').disabled);
});
test('motor data failure leaves a partial BOM but still calculates PLC',async()=>{const a=app(true);await a.calculate();assert.match(a.get('motorResults').innerHTML,/No s’han pogut/);assert.match(a.get('bom').innerHTML,/No disponible; llista parcial/);assert.ok(a.materials()['6ES7214-1AH50-0XB0']);assert.ok(!Object.keys(a.materials()).some(r=>r.startsWith('3RV')||r.startsWith('6SL')||r.startsWith('3RT')))});
test('a later calculation replaces previous material and respects changed HO filter',async()=>{const a=app();await a.calculate();a.setModels([{name:'<test>',kw:7.5,type:'G120C',plate:'14',duty:'HO',filter:'none'}]);await a.calculate();assert.ok(!a.materials()['6SL3210-1KE21-7AF1']);assert.ok(a.materials()['6SL3210-1KE22-6UF1']);assert.match(a.get('motorResults').innerHTML,/&lt;test&gt;/);assert.match(a.get('motorResults').innerHTML,/14.00 A de placa/)});
test('zero motors still calculates PLC, without loading motor data',async()=>{const a=app(true);a.setModels([]);await a.calculate();assert.match(a.get('motorResults').innerHTML,/No hi ha motors/);assert.match(a.get('bom').innerHTML,/Sense motors/);assert.ok(Object.keys(a.materials()).some(r=>r.startsWith('6ES')))});
test('form renders old saved project with default LO/class A, hides drive options for DOL',()=>{const a=app();vm.runInContext("motors=[{name:'M1',kw:3,type:'G120C',plate:''},{name:'M2',kw:2,type:'directe',plate:''}];render()",a.ctx);const html=a.get('motors').innerHTML;assert.match(html,/id="d0"><option value="LO" selected/);assert.match(html,/id="f0"><option value="class A" selected/);assert.match(html,/id="dl1" hidden/);assert.match(html,/id="fl1" hidden/)});
