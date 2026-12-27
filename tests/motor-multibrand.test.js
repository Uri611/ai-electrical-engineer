'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const M=require('../motor-selector'),G=require('../general-protection'),P=require('../plc-selector'),S=require('../plc-schneider-selector'),O=require('../plc-omron-selector');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','catalog',f),'utf8'));
const data={drives:read('siemens-g120c.json').products,protectors:read('siemens-3rv2.json').products,contactors:read('siemens-3rt2.json').products,g120:read('siemens-g120-pm-cu.json').products,atv320:read('schneider-atv320.json').products,atv340:read('schneider-atv340-630.json').products,omron:read('omron-drives.json').products,atvProtectors:read('schneider-gv-magnetic-drives.json').products,auxiliaries:read('motor-auxiliaries.json').products,networkAccessories:read('motor-network-accessories.json').products,softStarters:read('soft-starters.json').products};
const drive=(type,kw=7.5,plate='',extra={})=>M.select(data,{name:'M1',type,kw,plate,...extra});
test('all seven drive families return real catalogue candidates at 400 V',()=>{for(const t of Object.keys(M.FAMILIES)){const r=drive(t);assert.ok(r.drive,t);assert.ok(r.drive.powerKW>=7.5);assert.ok(r.drive.outputA>=r.motorA);assert.ok(Object.values(data).flat().some(p=>p.ref===r.drive.product.ref))}});
test('G120 modular uses PM and the exact compatible CU; protection from PM table',()=>{const r=drive('G120');assert.equal(r.drive.product.ref,'6SL3210-1PE21-8AL0');assert.equal(r.controlUnit.ref,'6SL3244-0BB12-1FA0');assert.match(r.protection.ref,/^3RV20[23]1-4EA/);assert.equal(r.protectionRule.minIccKA,null);assert.equal(r.drive.inputA,22.2)});
test('modular G120 cannot generate a PM-only assembly without control unit',()=>{const d={...data,g120:data.g120.filter(p=>p.category!=='control-unit')};const r=M.select(d,{name:'M',type:'G120',kw:7.5,plate:14});assert.equal(r.drive,null);assert.equal(r.protection,null);assert.ok(!r.complete)});
test('G120 filter and duty can change exact PM reference',()=>{const r=drive('G120',7.5,14,{duty:'HO',filter:'none'});assert.equal(r.drive.product.ref,'6SL3210-1PE22-7UL0');assert.equal(r.drive.ratingLabel,'HO');assert.equal(r.controlUnit.ref,'6SL3244-0BB12-1FA0')});
test('ATV320 book with magnetic protection from official combination; compact honored',()=>{const r=drive('ATV320');assert.equal(r.drive.product.ref,'ATV320U75N4B');assert.equal(r.protection.ref,'GV2L32');assert.equal(r.protectionRule.kind,'magnetic');assert.match(r.protection.technology,/magnetic only/);const c=drive('ATV320',7.5,14,{formFactor:'compact'});assert.equal(c.drive.product.ref,'ATV320U75N4C');assert.equal(c.protection.ref,'GV2L32');assert.equal(c.auxiliary.ref,'GVAN11')});
test('ATV320 never assumes a larger LO rating than documented',()=>{assert.equal(drive('ATV320',7.5,14,{duty:'LO'}).drive.product.ref,drive('ATV320',7.5,14,{duty:'HO'}).drive.product.ref);assert.equal(drive('ATV320',25,50).drive,null)});
test('ATV340/630 use ND or HD and documented OEM protection',()=>{for(const type of ['ATV340','ATV630']){const lo=drive(type),ho=drive(type,7.5,14,{duty:'HO'});assert.equal(lo.drive.ratingLabel,'ND');assert.equal(ho.drive.ratingLabel,'HD');assert.ok(ho.drive.outputA>=14);assert.ok(lo.protection);assert.equal(lo.protectionRule.kind,'magnetic');assert.ok(ho.protection);assert.equal(lo.lineAccessories.length,type==='ATV340'?1:0)}});
test('MX2 V2 and RX2 use distinct LD/ND, use documented MX2 input amps',()=>{const mx=drive('MX2'),rx=drive('RX2');assert.equal(mx.drive.product.ref,'3G3MX2-A4055-EV2');assert.equal(mx.drive.inputA,20);assert.equal(mx.drive.mccbRecommendedA,30);assert.equal(mx.protection,null);assert.match(mx.missing.join(' '),/Protecció d’entrada pendent/);assert.equal(rx.drive.product.ref,'3G3RX2-A4055');assert.equal(rx.drive.ratingLabel,'LD');assert.ok(drive('RX2',7.5,14,{duty:'HO'}).drive.outputA>=14);assert.equal(drive('MX2',7.5,14,{duty:'HO'}).drive.ratingLabel,'ND')});
test('no legacy MX2 or lower voltage ATV variant accepted and excessive requirements fail',()=>{const r=drive('MX2',50,100);assert.equal(r.drive,null);assert.equal(r.protection,null);const t=drive('ATV320',1,12);assert.ok(t.drive&&!t.drive.product.ref.includes('M3'));});
test('control modes reserve correct IO and distinguish PN/EIP, including legacy G120C',()=>{const motors=[{type:'G120C'},{type:'G120',controlMode:'wired'},{type:'ATV320'},{type:'ATV340'},{type:'MX2',controlMode:'pending'},{type:'directe'}];assert.deepEqual(M.plcNeeds(motors,{driveNetwork:'profinet'}),{direct:1,soft:0,wired:2,pn:1,eip:1,modbus:0,pending:1,auxDI:0});assert.deepEqual(M.plcNeeds(motors,{driveNetwork:'ethernet-ip'}),{direct:1,soft:0,wired:2,pn:0,eip:2,modbus:0,pending:1,auxDI:0});assert.equal(M.controlMode('ATV320','ethernet-ip'),'ethernet-ip')});
test('documented MX2 input current now contributes to general estimate',()=>{assert.equal(G.estimate([drive('MX2')],1).amps,20);assert.equal(G.estimate([drive('G120')],1).amps,22.2);assert.equal(G.estimate([drive('ATV320')],1).amps,26.5)});
function app(){
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function calculate()'))[1];
 const code=inline.slice(0,inline.indexOf("$('catalogTable').innerHTML="));
 const nodes=new Map();
 const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',checked:false,disabled:false,innerHTML:'',hidden:false});return nodes.get(id)};
 const ctx={document:{getElementById:get},window:{AEEMotor:M,AEEPlc:P,AEEPlcSchneider:S,AEEPlcOmron:O,AEEGeneralProtection:G},AEEMotor:M,AEEPlc:P,AEEPlcSchneider:S,AEEPlcOmron:O,console,fetch:async(url)=>({ok:true,json:async()=>read(url.split('/').pop().split('?')[0])})};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 function set(motors,settings={}){ctx.mockProject={name:'Test',motors,io:{DI:4,DO:3,AI:0,AO:0},amps:'',generalConfig:{},plcConfig:{manufacturer:'Siemens',family:'G2',variant:'DC/DC/DC',preferredCpu:'auto',aiMode:'universal',aoMode:'voltage',reserve:0,pnExtra:0,ethernetExtra:0,driveNetwork:'profinet',serialPorts:0,serialType:'rs485',pushPull:false,...settings}};vm.runInContext('read=()=>mockProject',ctx)}
 return {ctx,get,set,calculate:()=>vm.runInContext('calculate()',ctx),materials:()=>vm.runInContext('JSON.parse(JSON.stringify(materials))',ctx)};
}
const m=(type,controlMode)=>({name:'M1',kw:7.5,type,plate:'14',controlMode});
test('changing G120C to ATV320 removes old drive and adds magnetic protection, wired AO counted',async()=>{const a=app();a.set([m('G120C')]);await a.calculate();assert.ok(a.materials()['6SL3210-1KE21-7AF1']);a.set([m('ATV320')]);await a.calculate();assert.ok(!a.materials()['6SL3210-1KE21-7AF1']);assert.ok(a.materials()['ATV320U75N4B']);assert.ok(a.materials()['GV2L32']);assert.match(a.get('plc').innerHTML,/PROFINET IO requerit: 0/);assert.match(a.get('plc').innerHTML,/Necessitat \(incl. motors\)/);assert.match(a.get('generalProtection').innerHTML,/26.50 A/)});
test('modular unit and power module included once per motor',async()=>{const a=app();a.set([m('G120'),{...m('G120'),name:'M2'}]);await a.calculate();assert.equal(a.materials()['6SL3210-1PE21-8AL0'].n,2);assert.equal(a.materials()['6SL3244-0BB12-1FA0'].n,2);assert.match(a.get('plc').innerHTML,/PROFINET IO requerit: 2/)});
test('native EIP ATV340 blocks Siemens then selects Schneider scanner',async()=>{const a=app();a.set([m('ATV340')]);await a.calculate();assert.match(a.get('plc').innerHTML,/no scanner EtherNet\/IP/);assert.ok(!Object.keys(a.materials()).some(r=>r.startsWith('6ES')));a.set([m('ATV340')],{manufacturer:'Schneider',family:'auto'});await a.calculate();assert.match(a.get('plc').innerHTML,/EtherNet\/IP requerit: 1/);assert.match(a.get('plc').innerHTML,/Seleccionada/);assert.ok(Object.keys(a.materials()).some(r=>r.startsWith('TM24')||r.startsWith('TM25')||r.startsWith('TM26')));});
test('wired drive with current-only AO or pending protocol does not select PLC',async()=>{const a=app();a.set([m('RX2','wired')],{aoMode:'current'});await a.calculate();assert.match(a.get('plc').innerHTML,/0–10 V/);assert.ok(!Object.keys(a.materials()).some(r=>r.startsWith('6ES')));a.set([m('MX2','pending')]);await a.calculate();assert.match(a.get('plc').innerHTML,/comunicació pendent/);assert.ok(!Object.keys(a.materials()).some(r=>r.startsWith('6ES')));assert.match(a.get('generalProtection').innerHTML,/20\.00 A/)});
test('legacy saved G120C renders drive family and communication without altering actual saved project',()=>{const a=app();vm.runInContext("motors=[{name:'M1',kw:7.5,type:'G120C',plate:''},{name:'M2',kw:3,type:'directe',plate:''}];render()",a.ctx);const html=a.get('motors').innerHTML;assert.match(html,/value="G120C" selected/);assert.match(html,/value="network" selected/);assert.match(html,/value="ATV320"/);assert.match(html,/value="MX2"/);assert.match(html,/id="vl1" hidden/)});
test('Ethernet requires exact accessory per drive and additional compact adapter',()=>{
 const b=drive('ATV320',7.5,14,{controlMode:'profinet'}),c=drive('ATV320',7.5,14,{controlMode:'ethernet-ip',formFactor:'compact'});
 assert.deepEqual(b.networkAccessories.map(x=>x.ref),['VW3A3627']);assert.equal(b.communication.protocol,'profinet');
 assert.equal(c.drive.product.ref,'ATV320U75N4C');assert.deepEqual(c.networkAccessories.map(x=>x.ref),['VW3A3616','VW3A3600']);
 const noAdapter=M.select({...data,networkAccessories:data.networkAccessories.filter(x=>x.ref!=='VW3A3600')},{type:'ATV320',kw:7.5,plate:14,formFactor:'compact',controlMode:'ethernet-ip'});
 assert.equal(noAdapter.drive,null);assert.equal(noAdapter.protection,null);assert.equal(noAdapter.complete,false);
});
test('ATV340 chooses modular PROFINET at same rating; ND requires line choke and HD does not',()=>{
 const nd=drive('ATV340',7.5,14,{controlMode:'profinet'});assert.equal(nd.drive.product.ref,'ATV340U55N4');
 assert.deepEqual(nd.networkAccessories.map(x=>x.ref),['VW3A3627']);assert.deepEqual(nd.lineAccessories.map(x=>x.ref),['VW3A4553']);
 const hd=drive('ATV340',7.5,14,{controlMode:'ethernet-ip',duty:'HO'});assert.equal(hd.drive.product.ref,'ATV340U75N4E');assert.equal(hd.communication.native,true);assert.equal(hd.lineAccessories.length,0);
 const withoutModular=M.select({...data,atv340:data.atv340.filter(x=>!/^ATV340.*N4$/.test(x.ref))},{type:'ATV340',kw:7.5,plate:14,controlMode:'profinet'});assert.equal(withoutModular.drive,null);
});
test('ATV630 and Omron protocols are exact, no generic Ethernet or unsupported network',()=>{
 assert.deepEqual(drive('ATV630',7.5,14,{controlMode:'ethernet-ip'}).networkAccessories.map(x=>x.ref),['VW3A3720']);
 assert.equal(drive('ATV630',7.5,14,{controlMode:'modbus-tcp'}).communication.native,true);
 assert.deepEqual(drive('MX2',7.5,14,{controlMode:'ethernet-ip'}).networkAccessories.map(x=>x.ref),['3G3AX-MX2-EIP-A']);
 assert.equal(drive('MX2',7.5,14,{controlMode:'profinet'}).drive,null);
 assert.deepEqual(drive('RX2',7.5,14,{controlMode:'profinet'}).networkAccessories.map(x=>x.ref),['P1-PN']);
 assert.deepEqual(drive('RX2',7.5,14,{controlMode:'modbus-tcp'}).networkAccessories.map(x=>x.ref),['P1-EN']);
 assert.equal(drive('RX2',7.5,14,{controlMode:'ethernet-ip'}).drive,null);
 assert.match(drive('RX2',7.5,14,{controlMode:'modbus-tcp'}).missing.join(' '),/PLC Modbus TCP/);
});
test('requested protector is selected only among exact documented combinations',()=>{
 const bad=drive('ATV320',7.5,14,{driveProtectionManufacturer:'Siemens',driveProtectionRef:'3RV2021-4EA10'});
 assert.ok(bad.drive);assert.equal(bad.protection,null);assert.equal(bad.auxiliary,null);assert.match(bad.missing.join(' '),/no té una combinació verificada/);
 const good=drive('ATV320',7.5,14,{driveProtectionManufacturer:'Schneider Electric',driveProtectionRef:'gv2l32'});assert.equal(good.protection.ref,'GV2L32');assert.equal(good.auxiliary.ref,'GVAN11');
 const se=drive('G120C',7.5,14);assert.ok(se.protectionOptions.length>1);
 const alt=se.protectionOptions.find(x=>x.product.ref!==se.protection.ref);const other=drive('G120C',7.5,14,{driveProtectionRef:alt.product.ref});assert.equal(other.protection.ref,alt.product.ref);
});
test('PLC counts soft starter wire control, optional protector feedback, and Ethernet protocols separately',()=>{
 assert.deepEqual(M.plcNeeds([{type:'soft',protectionFeedback:true},{type:'ATV320',controlMode:'profinet'},{type:'MX2',controlMode:'ethernet-ip'},{type:'RX2',controlMode:'modbus-tcp'}]),{direct:0,soft:1,wired:0,pn:1,eip:1,modbus:1,pending:1,auxDI:1});
});
test('frontend Ethernet cards and line choke in BOM; invalid PLC remains pending',async()=>{
 const a=app();a.set([m('ATV340','profinet')]);await a.calculate();
 const b=a.materials();assert.ok(b.ATV340U55N4);assert.ok(b.VW3A3627);assert.ok(b.VW3A4553);assert.ok(b.GVAN11);assert.ok(b.GV2L22);assert.match(a.get('plc').innerHTML,/PROFINET IO requerit: 1/);
 a.set([m('ATV320','ethernet-ip')],{manufacturer:'Schneider',family:'auto'});await a.calculate();assert.ok(a.materials().VW3A3616);assert.ok(!a.materials().VW3A3627);assert.match(a.get('plc').innerHTML,/EtherNet\/IP requerit: 1/);
 a.set([m('RX2','modbus-tcp')]);await a.calculate();assert.ok(a.materials()['P1-EN']);assert.match(a.get('plc').innerHTML,/Modbus TCP/);assert.ok(!Object.keys(a.materials()).some(r=>r.startsWith('6ES7')));
});
test('optional auto network follows PLC brand; explicit saved protocol remains fixed',()=>{
 const motor={type:'G120C',controlMode:'network'};
 assert.equal(M.protocol(motor.type,motor.controlMode,{manufacturer:'Siemens',driveNetwork:'auto'}),'profinet');
 assert.equal(M.protocol(motor.type,motor.controlMode,{manufacturer:'Schneider',driveNetwork:'auto'}),'ethernet-ip');
 assert.equal(M.protocol(motor.type,motor.controlMode,{manufacturer:'Omron',driveNetwork:'profinet'}),'profinet');
 assert.equal(M.protocol('G120C','profinet',{manufacturer:'Omron',driveNetwork:'auto'}),'profinet');
});
