// Run from the repository with: node --test tests/plc-selector.test.js
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {select}=require('../plc-selector.js');
const data=[
 ...require('../catalog/siemens-s71200g2-cpus.json').products,
 ...require('../catalog/siemens-s71200g2-io.json').products,
 ...require('../catalog/siemens-s71200g2-accessoris.json').products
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
