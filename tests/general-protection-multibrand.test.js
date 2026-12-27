'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../general-protection');
const data=G.schneiderCatalogFiles.flatMap(([file,count])=>{const rows=require('../catalog/'+file).products;assert.equal(rows.length,count);return rows});
const mixed=data.concat(G.catalogFiles.flatMap(([f])=>require('../catalog/'+f).products));
const config={manufacturer:'Schneider Electric',ib:30,iz:40,ikMax:8,poles:'3P',breakerType:'mcb',curve:'C',switchMode:'not-required',rcdMode:'not-required'};
const ch=(raw={},ctx={},rows=mixed)=>G.choice(rows,{...config,...raw},ctx);
test('legacy API retains Siemens files and Siemens default; Schneider catalogue loads independently',()=>{
 assert.equal(G.settings().manufacturer,'Siemens');assert.equal(G.catalogFilesForManufacturer(),G.catalogFiles);
 assert.equal(G.catalogFilesForManufacturer('Schneider Electric'),G.schneiderCatalogFiles);
 assert.equal(data.length,233);assert.equal(new Set(mixed.map(x=>x.ref)).size,mixed.length);
 const s=G.choice(mixed,{...config,manufacturer:'Siemens'});assert.equal(s.breaker.manufacturer,'Siemens');
});
test('manufacturer exact match and unsupported Omron cannot fall back',()=>{
 assert.equal(ch({manufacturer:'Omron'}).breaker,null);
 assert.equal(ch({manufacturer:'unknown'}).breaker,null);
 assert.equal(ch({}, {}, mixed.filter(x=>x.manufacturer==='Siemens')).breaker,null);
});
test('400V MCB sizing uses Icn (not Icu) and no invented curve or neutral',()=>{
 let r=ch();assert.equal(r.breaker.ref,'A9F89332');assert.equal(r.breaker.breakingCapacityIcnKA,10);assert.ok(r.complete);
 assert.equal(ch({ikMax:11}).breaker,null);
 assert.equal(ch({curve:'D'}).breaker,null);
 assert.equal(ch({poles:'3P+N'}).breaker,null);
 assert.equal(ch({poles:'4P'}).breaker.poles,'4P');
 assert.equal(ch({ib:41}).breaker,null);
 assert.equal(ch({}, {}, mixed.map(p=>p.manufacturer==='Schneider Electric'?{...p,icuVoltageVac:'220–240'}:p)).breaker,null);
});
test('MCCB 415V Icu, full TM-D device, and exact neutral protection',()=>{
 const q={ib:90,iz:125,ikMax:35,breakerType:'mccb'};
 assert.equal(ch(q).breaker.ref,'C10N3TM100');
 assert.equal(ch({...q,poles:'3P+N'}).breaker.neutralProtection,'unprotected');
 assert.equal(ch({...q,poles:'4P'}).breaker.neutralProtection,'100%');
 assert.equal(ch({...q,ikMax:51}).breaker,null);
 assert.equal(ch({...q,ib:110,iz:130}).breaker.ref,'C16N3TM125');
 assert.equal(ch({...q,ib:75,iz:85,poles:'4P'}).breaker.ref,'C10N4TM080');
 assert.equal(ch({...q,ib:35,iz:45,poles:'3P+N'}).breaker.ref,'C10N6TM040');
 assert.equal(ch(q,{},mixed.map(p=>({...p,completeDevice:false}))).breaker,null);
 assert.equal(ch(q,{},mixed.map(p=>({...p,lifecycle:'discontinued'}))).breaker,null);
});
test('Vario needs actual AC-23 operational current, power, mount, exact poles',()=>{
 let q={switchMode:'front',switchKW:18};
 let r=ch(q);assert.equal(r.isolator.ref,'VBF3');assert.equal(r.isolator.ac23aCurrentA,41.5);
 assert.equal(ch({...q,switchMode:'floor'}).isolator,null); // VVD3 is non-lockable and discontinued elsewhere
 assert.equal(ch({...q,switchKW:23}).isolator.ref,'VBF4');
 assert.equal(ch({...q,ib:49,iz:63}).isolator.ref,'VBF4'); // VBF3 63 A thermal headline is not AC23 capability
 assert.equal(ch({...q,ib:60,iz:63}).isolator.ref,'VBF5');
 assert.equal(ch({...q,ib:79,iz:80,breakerType:'mccb',switchKW:42}).isolator.ref,'VBF6');
 assert.equal(ch({...q,ib:85,iz:100,breakerType:'mccb'}).isolator,null);
 assert.equal(ch({...q,poles:'4P'}).isolator,null);
});
test('RCCB requires verified type, sensitivity, trip, 4 poles, calibre and declared design',()=>{
 const q={poles:'4P',rcdMode:'specified',rcdType:'A',rcdSensitivity:30,rcdTrip:'instantaneous',rcdDesign:true};
 let r=ch(q);assert.equal(r.rcd.ref,'A9R21440');assert.equal(r.rcd.poles,4);assert.ok(r.complete);
 assert.equal(ch({...q,rcdSensitivity:300}).rcd.ref,'A9R24440');
 for(let tweak of [{rcdSensitivity:37},{rcdType:'B'},{rcdTrip:'selective (S)'},{rcdDesign:false},{poles:'3P'}])assert.equal(ch({...q,...tweak}).rcd,null);
 assert.equal(ch(q,{driveCount:1}).rcd,null);
 assert.equal(ch(q,{},mixed.map(p=>({...p,selectorVerified:false}))).rcd,null);
});
