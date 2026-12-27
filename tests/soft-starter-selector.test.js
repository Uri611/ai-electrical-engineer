const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('../soft-starter-selector');
const C=require('../catalog/soft-starters.json');
const cfg={plate:14.3,kw:7.5,softBrand:'Siemens',softDuty:'normal',softStartSeconds:5,softStartsPerHour:3,softStartMultiplier:3,softOnPercent:30,softAmbientC:35,softAltitudeM:500};
test('catalog exact unique references and measured dims',()=>{
 assert.equal(C.products.length,28);
 assert.equal(new Set(C.products.map(p=>p.ref)).size,28);
 for(const p of C.products) {
  assert.ok(p.source.url.startsWith('https://'));assert.ok(p.productUrl.startsWith('https://'));
  assert.ok(p.widthMm>0&&p.heightMm>0&&p.depthMm>0&&p.minMotorA>0&&p.ratedA>=p.minMotorA);
 }
});
test('Siemens actual plate, not nominal kW alone',()=>{
 let r=S.recommend(cfg,C);assert.equal(r.selected.ref,'3RW4026-1BB04');assert.equal(r.motorA,14.3);
 assert.equal(r.protection,null);assert.equal(r.protectionOption.ref,'3RV2021-4DA10');
 assert.equal(r.complete,false);assert.ok(r.pending.length);
});
test('missing nameplate blocks selection',()=>{let r=S.recommend({...cfg,plate:''},C);assert.equal(r.selected,null);assert.match(r.pending.join(' '),/placa/);});
test('do not oversize beyond verified motor minimum setting',()=>assert.equal(S.recommend({...cfg,kw:30,plate:14.3},C).selected,null));
test('Schneider ATS430 normal actual current and 400 V kW',()=>{
 let r=S.recommend({...cfg,softBrand:'Schneider Electric',softStartMultiplier:4,softStartSeconds:13,softStartsPerHour:10,softOnPercent:50},C);
 assert.equal(r.selected.ref,'ATS430D17S6');assert.equal(r.protectionOption.ref,'GV2L20');assert.equal(r.protection,null);
});
test('Siemens basic start envelope rejects >3x, >10s or >5/h',()=>{
 for(const delta of [{softStartMultiplier:3.1},{softStartSeconds:10.1},{softStartsPerHour:6},{softOnPercent:30.1}])assert.equal(S.recommend({...cfg,...delta},C).selected,null);
});
test('Schneider model-specific start envelope and minimum current',()=>{
 const b={...cfg,softBrand:'Schneider Electric',softStartMultiplier:3,softStartSeconds:23,softStartsPerHour:10,softOnPercent:50};
 assert.equal(S.recommend(b,C).selected.ref,'ATS430D17S6');assert.equal(S.recommend({...b,softStartSeconds:24},C).selected,null);
 assert.equal(S.recommend({...b,plate:4.5,kw:2.2},C).selected,null);
 assert.equal(S.recommend({...b,plate:190,kw:110,softStartsPerHour:7},C).selected,null);
 assert.equal(S.recommend({...b,plate:190,kw:110,softStartsPerHour:6},C).selected.ref,'ATS430C21S6');
});
test('S1 only with explicitly confirmed single start and ATS430',()=>{
 const b={...cfg,softBrand:'Schneider Electric',softService:'S1',softStartSeconds:46};
 assert.equal(S.recommend(b,C).selected,null);
 assert.equal(S.recommend({...b,softSingleStart:true},C).selected.ref,'ATS430D17S6');
 assert.equal(S.recommend({...b,softSingleStart:true,softBrand:'Siemens'},C).selected,null);
});
test('heat, altitude, heavy duty and unsupported maker fail closed',()=>{
 for(const delta of [{softAmbientC:41},{softAltitudeM:1001},{softDuty:'heavy'},{softBrand:'Omron'},{softStartSeconds:''}])assert.equal(S.recommend({...cfg,...delta},C).selected,null);
});
test('specific control supply conflicts never return incompatible starter',()=>{
 assert.equal(S.recommend({...cfg,softBrand:'Schneider Electric',softControlSupply:'24dc'},C).selected,null);
 assert.equal(S.recommend({...cfg,softBrand:'auto',softControlSupply:'24dc'},C).selected.manufacturer,'Siemens');
});

test('small 3RW30 candidate has no integrated overload or controlled stopping',()=>{
 const b={...cfg,kw:2.2,plate:4.15,softStartSeconds:3,softStartsPerHour:10};
 const r=S.recommend(b,C);
 assert.equal(r.selected.ref,'3RW3014-1BB04');assert.equal(r.selected.externalOverloadRequired,true);
 assert.equal(r.selected.softStop,false);assert.equal(r.selected.currentLimitingIntegrated,false);
 assert.equal(r.protection,null);assert.equal(r.protectionOption.ref,'3RV2011-1HA10');assert.equal(r.protectionOption.iqKA,5);
 assert.match(r.pending.join(' '),/tèrmica externa obligatòria/);
 for(const delta of [{softStartSeconds:4},{softStartMultiplier:3.1},{softStartsPerHour:21},{softStopRequired:true}])assert.equal(S.recommend({...b,...delta},C).selected,null);
});
