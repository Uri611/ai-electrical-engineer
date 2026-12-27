'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../plc-schneider-selector.js');
const data=S.catalogFiles.flatMap(([p,n])=>{const a=require('../catalog/'+p).products;assert.equal(a.length,n);return a});
const req=(DI=0,DO=0,AI=0,AO=0)=>({DI,DO,AI,AO});
const pick=(r,s={},c={})=>S.select(data,r,s,c);
function selected(result){assert.ok(result.selected,result.error+' '+result.problems.join(' / '));return result.selected;}
test('exact catalogue references only: complete reference project with 3 configured EIP drives',()=>{
 const res=pick(req(26,18,4,2),{}, {driveCount:3,driveNetwork:'ethernet-ip'});const x=selected(res);
 assert.equal(x.cpu.ref,'TM241CE24T');assert.equal(x.count,3); assert.ok(x.items.some(i=>i.product.ref==='TM3AM6'));
 assert.ok(res.candidates.some(c=>c.family==='M251'));assert.ok(res.candidates.some(c=>c.family==='M262'));
 for(const c of res.candidates){assert.ok(c.capacity.every((v,i)=>v>=res.needed[i]));assert.ok(c.items.every(i=>data.some(p=>p===i.product)));assert.ok(c.deviceCount<=c.deviceLimit)}
});
test('default PROFINET fails closed and extra PROFINET fails with EIP selected',()=>{
 let r=pick(req(26,18,4,2),{}, {driveCount:3});assert.equal(r.selected,null);assert.match(r.error,/PROFINET/);
 r=pick(req(1,1),{pnExtra:1},{driveCount:1,driveNetwork:'ethernet-ip'});assert.equal(r.selected,null);assert.match(r.error,/PROFINET/);
});
test('M221 does not act as an EtherNet/IP scanner',()=>assert.equal(pick(req(1,1),{family:'M221'}, {driveCount:1,driveNetwork:'ethernet-ip'}).selected,null));
test('M241 M251 EIP connection limits and compatible exact models',()=>{
 const eip=n=>({driveCount:n,driveNetwork:'ethernet-ip'});
 assert.equal(selected(pick(req(1,1),{family:'M241'},eip(16))).deviceLimit,16);
 assert.equal(pick(req(1,1),{family:'M241'},eip(17)).selected,null);
 assert.equal(selected(pick(req(1,1),{family:'M251'},eip(16))).cpu.ref,'TM251MESE');
 assert.equal(pick(req(1,1),{family:'M251',preferredCpu:'TM251MESC'},eip(1)).selected,null);
 assert.equal(pick(req(1,1),{family:'M241',preferredCpu:'TM241C24T'},eip(1)).selected,null);
 assert.equal(selected(pick(req(1,1),{},eip(17))).family,'M262');
 assert.equal(selected(pick(req(1,1),{family:'M262'},eip(64))).deviceLimit,64);
 assert.equal(pick(req(1,1),{family:'M262'},eip(65)).selected,null);
});
test('M221 built in voltage inputs only; universal and current need extension',()=>{
 const s={family:'M221',preferredCpu:'TM221CE16T'};
 assert.deepEqual(selected(pick(req(0,0,2),{...s,aiMode:'voltage'})).integrated,[9,7,2,0]);
 assert.equal(selected(pick(req(0,0,2),{...s,aiMode:'current'})).count,1);
 assert.equal(selected(pick(req(0,0,2),{...s,aiMode:'universal'})).integrated[2],0);
 assert.equal(selected(pick(req(0,0,0,1),{...s,aoMode:'voltage'})).count,1);
});
test('M241 mixed relay CPU only counts relay channels',()=>{
 const s={family:'M241',variant:'AC/DC/RLY',preferredCpu:'TM241CE24R'};
 const c=selected(pick(req(14,10),s));
 assert.deepEqual(c.integrated,[14,6,0,0]);assert.equal(c.count,1);assert.ok(c.items[1].product.signalType.includes('relay'));
 assert.equal(pick(req(1,1),{family:'M241',variant:'DC/DC/RLY'}).selected,null);
});
test('M251 DC relay outputs only on TM3 and M262 never counts native PNP as relay',()=>{
 for(const family of ['M251','M262']){const c=selected(pick(req(0,1),{family,variant:'DC/DC/RLY'}));assert.equal(c.integrated[1],0);assert.ok(c.items[1].product.signalType.includes('relay'))}
});
test('serial media and count',()=>{
 assert.equal(pick(req(1,1),{serialPorts:2,serialType:'rs232'}).selected,null);
 assert.equal(pick(req(1,1),{serialPorts:3,serialType:'rs485'}).selected,null);
 const c=selected(pick(req(1,1),{family:'M221',serialPorts:2,serialType:'rs485'}));assert.equal(c.cpu.serialPorts,2);
});
test('M221 compact 16 local count limited and rail consumption checked',()=>{
 let s={family:'M221',preferredCpu:'TM221CE16T'};
 assert.equal(pick(req(9+16*5,7),s).selected,null);
 const c=selected(pick(req(9+16*4,7),s));assert.equal(c.count,4);assert.ok(c.bus5mA<=325&&c.bus24mA<=148);
 const ac={family:'M221',preferredCpu:'TM221CE16R',variant:'AC/DC/RLY'};
 const r=pick(req(9,7+16*2),ac);assert.equal(r.selected,null);
});
test('M241 supports at most seven local modules; no arbitrary accessories/TM2/HE10',()=>{
 const s={family:'M241',preferredCpu:'TM241CE24T'};
 const c=selected(pick(req(14+16*7,10),s));assert.equal(c.count,7);
 assert.equal(pick(req(14+16*7+1,10),s).selected,null);
 assert.ok(c.items.slice(1).every(i=>['TM3DI8','TM3DI16'].includes(i.product.ref)));
});
test('reserve rounds channel counts upward, never mixed CPU families',()=>{
 const r=pick(req(9,7,1,1),{family:'M221',reserve:20});
 assert.deepEqual(r.needed,[11,9,2,2]);assert.equal(selected(r).family,'M221');
 assert.ok(r.selected.capacity.every((v,i)=>v>=r.needed[i]));
});
test('no silent preferred CPU fallback and unsupported options fail',()=>{
 assert.equal(pick(req(1,1),{family:'M241',preferredCpu:'TM221C16T'}).selected,null);
 assert.equal(pick(req(1,1),{preferredCpu:'TM241CEC40R'}).selected,null);
 assert.equal(pick(req(1,1),{variant:'NPN'}).selected,null);
 assert.equal(pick(req(-1,1)).selected,null);
 assert.equal(pick(req(1,1),{aiMode:'RTD'}).selected,null);
});
test('missing catalogue part cannot be synthesized; duplicate references rejected',()=>{
 const partial=data.filter(x=>x.ref!=='TM241CE24T');
 assert.equal(S.select(partial,req(1,1),{preferredCpu:'TM241CE24T'},{}).selected,null);
 assert.equal(S.select([...data,data[0]],req(1,1),{},{}).selected,null);
});
test('browser API metadata matches supporting catalogue and excludes unverified motion/CPU variants',()=>{
 assert.deepEqual(S.families,['M221','M241','M251','M262']);
 for(const opt of S.cpuOptions){assert.ok(S.families.includes(opt.family));assert.ok(data.some(p=>p.ref===opt.ref))}
 assert.ok(!S.cpuOptions.some(x=>x.ref==='TM241CEC40R'||x.ref.includes('TM262M')));
});
