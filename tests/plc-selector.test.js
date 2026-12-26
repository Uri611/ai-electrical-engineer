// Run from the repository with: node --test tests/plc-selector.test.js
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {select}=require('../plc-selector.js');
const data=[
 ...require('../catalog/siemens-s71200g2-cpus.json').products,
 ...require('../catalog/siemens-s71200g2-io.json').products,
 ...require('../catalog/siemens-s71200g2-accessoris.json').products,
 ...require('../catalog/siemens-s71200g1-cpus.json').products,
 ...require('../catalog/siemens-s71200g1-io.json').products,
 ...require('../catalog/siemens-s71200g1-accessoris.json').products,
 ...require('../catalog/siemens-s71500-cpus.json').products,
 ...require('../catalog/siemens-s71500-io.json').products,
 ...require('../catalog/siemens-s71500-accessoris.json').products
];
const io=(DI,DO,AI=0,AO=0)=>({DI,DO,AI,AO});
function verify(result){
 for(const c of result.candidates){
  assert(c.capacity.every((v,i)=>v>=result.needed[i]));
  assert(c.bus<=c.busMax);
  assert(c.sideUsed<=c.sideMax);
  assert(c.sb<=c.frontMax);
  assert(c.cm<=c.maxComm);
  assert.equal(c.items.filter(r=>r.product.category==='plc').length,1);
  assert.equal(c.priceEUR,null);
  for(const {product:p} of c.modules){
   assert.equal(p.generation,'G2');
   assert.equal(p.category,'modul-plc');
   assert(!/\b(?:TC|RTD|5V)\b/i.test(p.signalType));
  }
 }
}
test('Zero and integrated E/S use the small CPU without ampliations',()=>{
 for(const r of [io(0,0),io(8,6)]){let s=select(data,r);assert.equal(s.selected.cpu.ref,'6ES7212-1AG50-0XB0');assert.equal(s.selected.count,0);verify(s)}
});
test('Reference project uses the two-module 1214C; 1212C alternative is valid',()=>{
 let s=select(data,io(26,18,4,2),{},3);assert.equal(s.selected.cpu.ref,'6ES7214-1AH50-0XB0');assert.deepEqual(s.selected.capacity,[30,26,4,4]);assert.equal(s.selected.bus,245);assert.deepEqual(s.selected.modules.map(r=>r.product.ref).sort(),['6ES7223-5BL50-0XB0','6ES7233-4HF50-0XB0']);assert.equal(s.candidates.length,2);verify(s);
});
test('Reserve is rounded upward per E/S type',()=>{
 let s=select(data,io(26,18,4,2),{reserve:20});assert.deepEqual(s.needed,[32,22,5,3]);verify(s);
});
test('Serial count consumes lateral slots and 5 V bus',()=>{
 let s=select(data,io(26,18,4,2),{serialPorts:3});assert.equal(s.selected.comms[0].product.ref,'6ES7241-1EA50-0XB0');assert.equal(s.selected.comms[0].qty,3);assert.equal(s.selected.bus,755);assert.equal(s.selected.sideUsed,5);verify(s);
});
test('PROFINET limit includes drives and additional IO devices',()=>{
 assert(select(data,io(8,6),{pnExtra:28},3).selected);
 assert(!select(data,io(8,6),{pnExtra:29},3).selected);
});
test('Relay outputs never select transistor output expansions',()=>{
 for(const variant of ['DC/DC/RLY','AC/DC/RLY']){
  const s=select(data,io(40,40,4,2),{variant,pushPull:true});assert(s.selected);
  for(const c of s.candidates)for(const {product:p} of c.modules)if(p.dq>0)assert(/relay/i.test(p.signalType));
  verify(s);
 }
});
test('Ordinary signals do not use push-pull outputs without opt-in',()=>{
 const s=select(data,io(30,40));assert(s.selected);
 for(const c of s.candidates)for(const {product:p} of c.modules)assert(!/push-pull/i.test(p.signalType));
 verify(s);
});
test('Impossible, negative, and excessive serial inputs fail closed',()=>{
 for(const [req,s] of [[io(170,170),{}],[io(-1,5),{}],[io(5,5),{serialPorts:4}]])assert(!select(data,req,s).selected);
});
test('Large mixed request obeys the current and slot limits',()=>{
 let s=select(data,io(120,120,16,16));assert(s.selected);verify(s);
});
test('Manual preference changes selected CPU without hiding alternatives',()=>{
 let s=select(data,io(26,18,4,2),{preferredCpu:'1212C'});assert.equal(s.selected.cpu.model,'1212C');assert.equal(s.candidates.length,2);verify(s);
});
test('Missing catalogue and missing bus current cannot be guessed',()=>{
 assert(!select([],io(10,10)).selected);
 const altered=data.map(p=>p.category==='modul-plc'?{...p,bus5VmA:null}:p);
 assert(!select(altered,io(100,100)).selected);
 assert(!select(data.filter(p=>p.ref!=='6ES7241-1EA50-0XB0'),io(1,1),{serialPorts:1}).selected);
});

function multi(family,req,settings={},pn=0){return select(data,req,{family,...settings},pn)}
function verifyFamily(result,family){
 for(const c of result.candidates){
  assert.equal(c.family,family);assert(c.capacity.every((n,i)=>n>=result.needed[i]));assert(c.sideUsed<=c.sideMax);assert(c.sb<=c.frontMax);assert(c.cm<=c.maxComm);assert(c.bus<=c.busMax);assert(result.pn<=c.pnLimit);
  if(family==='S71500'){assert(c.segmentCPU<=c.segmentCPUMax);assert(c.segmentPS<=c.segmentPSMax);assert(c.modules.every(r=>r.product.family==='SIMATIC S7-1500 / ET 200MP'))}
  else assert(c.modules.every(r=>r.product.generation===family));
 }
}
test('G1 1211C uses voltage inputs only when requested',()=>{
 let v=multi('G1',io(6,4,2),{aiMode:'voltage'});assert.equal(v.selected.cpu.model,'1211C');assert.equal(v.selected.count,0);
 let u=multi('G1',io(6,4,2));assert(u.selected);assert(u.selected.count>0);assert.equal(u.selected.integrated[2],0);verifyFamily(v,'G1');verifyFamily(u,'G1');
});
test('G1 normal analog 1215C/1217C current AO and 1217C differential channels',()=>{
 let a=multi('G1',io(10,6,2,2),{preferredCpu:'1217C',aiMode:'voltage',aoMode:'current'});
 assert.deepEqual(a.selected.integrated,[10,6,2,2]);assert.equal(a.selected.count,0);
 let b=multi('G1',io(10,6,2,2),{preferredCpu:'1217C'});assert.deepEqual(b.selected.integrated,[10,6,0,0]);assert(b.selected.count>0);verifyFamily(b,'G1');
});
test('G1 distinct side/CM limits and exact RS232 power',()=>{
 let r=multi('G1',io(26,18,4,2),{serialPorts:3,serialType:'rs232'},16);
 assert.equal(r.selected.cpu.ref,'6ES7214-1AG40-0XB0');assert.equal(r.selected.bus,865);assert.equal(r.selected.comms[0].product.ref,'6ES7241-1AH32-0XB0');assert.equal(r.selected.comms[0].qty,3);verifyFamily(r,'G1');
 assert(!multi('G1',io(1,1),{},17).selected);
});
test('G1 relay candidates use relay output modules; G1 G2 do not mix',()=>{
 let r=multi('G1',io(48,48,4,4),{variant:'DC/DC/RLY'});assert(r.selected);verifyFamily(r,'G1');for(const c of r.candidates)for(const {product:p} of c.modules)if(p.dq>0)assert(/relay/i.test(p.signalType));
});
test('S7-1500 compact C CPU supplies four U/I AI, not fifth RTD',()=>{
 let r=multi('S71500',io(26,18,4,2));assert.equal(r.selected.cpu.model,'1512C-1 PN');assert.deepEqual(r.selected.capacity,[32,32,4,2]);assert.equal(r.selected.count,0);
 let q=multi('S71500',io(32,32,5,2),{preferredCpu:'1512C-1 PN'});assert.equal(q.selected.integrated[2],4);assert(q.selected.count>0);verifyFamily(r,'S71500');verifyFamily(q,'S71500');
});
test('S7-1500 relay mode cannot count integrated transistor outputs',()=>{
 let r=multi('S71500',io(8,8),{variant:'DC/DC/RLY',preferredCpu:'1512C-1 PN'});assert.equal(r.selected.integrated[1],0);assert(r.selected.items.some(x=>x.product.ref==='6ES7522-5HH00-0AB0'));assert(r.selected.items.some(x=>x.product.ref==='6ES7592-1BM00-0XB0'));verifyFamily(r,'S71500');
 assert(!multi('S71500',io(1,1),{variant:'AC/DC/RLY'}).selected);
});
test('S7-1500 per-CPU native PROFINET limit is respected',()=>{
 let r=multi('S71500',io(8,8),{},129);assert(r.selected);assert(r.candidates.every(c=>c.pnLimit>=129));assert(!multi('S71500',io(8,8),{},513).selected);verifyFamily(r,'S71500');
});
test('S7-1500 larger rack adds one independent PS and front connectors when needed',()=>{
 let r=multi('S71500',io(200,200,16,16),{serialPorts:2},32);assert(r.selected);assert.equal(r.selected.ps.ref,'6ES7505-0KA01-0AB0');assert.equal(r.selected.segmentCPU,1.3);assert(r.selected.segmentPS<=25);assert(r.selected.items.some(x=>x.product.ref==='6ES7541-1AB01-0AB0'&&x.qty===2));assert(r.selected.connectors>0);verifyFamily(r,'S71500');
 assert(!multi('S71500',io(1000,1000,100,100)).selected);
});
test('Auto ranks G2 then G1 then 1500 and falls back when PN requires',()=>{
 let r=multi('auto',io(26,18,4,2),{},3);assert.equal(r.selected.family,'G2');assert(r.candidates.some(c=>c.family==='G1'));assert(r.candidates.some(c=>c.family==='S71500'));
 assert.equal(multi('auto',io(26,18,4,2),{},32).selected.family,'S71500');
});
test('Manual family-qualified CPU preference is unambiguous in auto mode',()=>{
 let r=multi('auto',io(8,6),{preferredCpu:'G1:1212C'});assert.equal(r.selected.cpu.ref,'6ES7212-1AE40-0XB0');
});
