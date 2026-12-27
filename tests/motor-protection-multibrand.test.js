'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const M=require('../motor-selector');
const read=f=>require('../catalog/'+f+'.json').products;
const data={protectors:[...read('siemens-3rv2'),...read('schneider-gv2-gv3'),...read('omron-j7mn')],contactors:[...read('siemens-3rt2'),...read('schneider-lc1d'),...read('omron-contactors')],drives:read('siemens-g120c'),auxiliaries:read('motor-auxiliaries')};
const direct=(kw,plate,extra={})=>M.select(data,{type:'directe',kw,plate,...extra});
test('legacy saved motor retains exact Siemens starter',()=>{let x=direct(3,5.6);assert.equal(x.protection.ref,'3RV2011-1GA10');assert.equal(x.contactor.ref,'3RT2015-1BB41');assert.ok(x.complete)});
test('Schneider 3kW and actual 6 A picks thermal-magnetic guardamotor and contactor',()=>{let x=direct(3,6,{starterManufacturer:'Schneider Electric'});assert.equal(x.protection.ref,'GV2ME10');assert.equal(x.contactor.ref,'LC1D09BD');assert.equal(x.protection.breakingCapacity400VacKA,100);assert.equal(x.contactor.coilPowerW24V,5.4);assert.ok(x.complete);assert.match(x.notes.join(' '),/no es certifica/)});
test('Schneider picks class-10 GV3P for larger motors; coil accounts for inrush',()=>{let x=direct(22,42,{starterManufacturer:'Schneider Electric'});assert.equal(x.protection.ref,'GV3P50');assert.equal(x.contactor.ref,'LC1D50ABD');assert.equal(x.contactor.coilPowerW24V,19);assert.equal(x.contactor.coilHoldW24V,7.4);assert.ok(x.complete)});
test('Omron direct starter independently uses verified J7MN and J7KNA 400 V AC-3',()=>{let x=direct(4,8,{starterManufacturer:'Omron'});assert.equal(x.protection.ref,'J7MN-3P-8');assert.equal(x.contactor.ref,'J7KNA-09-10 24D');assert.equal(x.contactor.coilPowerW24V,2.5);assert.ok(x.complete)});
test('independent selected brands override legacy starterManufacturer',()=>{let x=direct(3,6,{starterManufacturer:'Siemens',protectionManufacturer:'Schneider Electric',contactorManufacturer:'Omron'});assert.equal(x.protection.manufacturer,'Schneider Electric');assert.equal(x.contactor.manufacturer,'Omron');assert.match(x.notes.join(' '),/Marques diferents/);assert.ok(x.complete)});
test('selected Omron guardamotor above catalog max stays mandatory pending; no substitute',()=>{let x=direct(22,44,{protectionManufacturer:'Omron',contactorManufacturer:'Schneider Electric'});assert.equal(x.protection,null);assert.ok(x.contactor);assert.equal(x.complete,false);assert.match(x.missing.join(' '),/obligatori pendent/)});
test('Omron contactor beyond verified capacity, or with only NC, remains pending',()=>{let x=direct(7.5,15,{starterManufacturer:'Omron'});assert.ok(x.protection);assert.equal(x.contactor,null);assert.ok(!x.complete);const nc=data.contactors.filter(p=>p.manufacturer==='Omron'&&p.auxNO===0);assert.equal(M.chooseContactor(nc,2,4,'Omron'),null)});
test('unknown brand and explicit missing data never silently use Siemens',()=>{let x=direct(3,6,{starterManufacturer:'Unknown'});assert.equal(x.protection,null);assert.equal(x.contactor,null);assert.ok(!x.complete);x=M.select({protectors:[],contactors:[]},{type:'directe',kw:4,plate:8,starterManufacturer:'Omron'});assert.ok(!x.complete)});
test('guardamotor selection excludes a magnetic-only drive breaker',()=>{let rows=read('schneider-gv-magnetic-drives');assert.equal(M.chooseDirectProtection(rows,8,'Schneider Electric'),null)});
test('explicit direct brand settings do not override existing exact VFD protection',()=>{let x=M.select(data,{type:'G120C',kw:7.5,plate:14,starterManufacturer:'Omron',protectionManufacturer:'Schneider Electric',contactorManufacturer:'Omron'});assert.equal(x.protection.ref,'3RV2021-4EA10');assert.equal(x.contactor,null);assert.ok(x.complete)});
test('new Omron product list has 26 unique manufacturer-verified exact references',()=>{let rows=read('omron-j7mn');assert.equal(rows.length,26);assert.equal(new Set(rows.map(p=>p.ref)).size,26);assert.ok(rows.every(p=>p.minA<=p.maxA&&p.maxA===p.ratedA&&p.breakingCapacity400VacKA>0&&p.source.url.startsWith('https://industrial.omron.eu/')))});
test('all guardamotor candidates cover motor plate range and contactors both rated A and kW',()=>{for(const brand of M.starterBrands)for(const kw of [1,2.2,3,4,5.5,7.5,11,15,22,30,55,75])for(const a of [2,3,6,9,13,16,22,32,40,65,90,120]){let x=direct(kw,a,{starterManufacturer:brand});if(x.protection){assert.equal(x.protection.manufacturer,brand);assert.ok(x.protection.minA<=a&&x.protection.maxA>=a)}if(x.contactor){assert.equal(x.contactor.manufacturer,brand);assert.ok(x.contactor.ratedA400Vac>=a&&x.contactor.ratedKW400Vac>=kw);assert.ok(x.contactor.auxNO>=1);assert.ok(!/reversing/.test(x.contactor.variant??''))}}});
test('exact auxiliary auto-selection for all three protection brands; integrated contact cannot be duplicated',()=>{
 for(const [brand,ref] of [['Siemens','3RV2901-1A'],['Schneider Electric','GVAN11'],['Omron','J77MN-11S']]){
  const r=direct(3,6,{protectionManufacturer:brand});
  assert.equal(r.auxiliary.ref,ref);assert.equal(r.auxiliary.auxNO,1);assert.equal(r.auxiliary.auxNC,1);
 }
 const host=data.protectors.find(x=>x.ref==='3RV2011-1GA10');
 assert.deepEqual(M.auxiliaryFor({...host,auxNO:1,auxNC:1},data.auxiliaries),{required:true,product:null,integrated:true});
 assert.equal(M.auxiliaryFor({...host,family:'Other'},data.auxiliaries).product,null);
 assert.equal(M.auxiliaryFor(host,[]).product,null);
});
