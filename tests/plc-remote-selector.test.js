'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../plc-remote-selector'),S=require('../plc-selector'),SCH=require('../plc-schneider-selector'),O=require('../plc-omron-selector');
const load=files=>files.flatMap(([f,n])=>{const p=require('../catalog/'+f).products;assert.equal(p.length,n,f);return p;});
const data=Object.fromEntries(Object.entries(R.files).map(([b,f])=>[b,load(f)]));
const base={variant:'DC/DC/DC',preferredCpu:'auto',reserve:20,aiMode:'voltage',aoMode:'voltage',pnExtra:0,ethernetExtra:0,serialPorts:0,serialType:'rs485'};
const settings=(brand,more={})=>({...base,family:brand==='Siemens'?'G2':brand==='Schneider'?'M241':'NX1P2',remoteMode:'manual',...more});
const refs=s=>Object.fromEntries(s.items.map(x=>[x.product.ref,x.qty]));
test('ET200SP includes one BusAdapter, one BaseUnit per module, no duplicate server',()=>{
 const s=R.station(data.Siemens,'Siemens',[12,12,4,2],settings('Siemens'));
 assert.deepEqual(s.needed,[15,15,5,3]);assert.deepEqual(s.capacity,[16,16,8,4]);
 assert.equal(refs(s)['6ES7155-6AU30-0CN0'],1);assert.equal(refs(s)['6ES7193-6AR00-0AA0'],1);assert.equal(refs(s)['6ES7193-6BP00-0DA0'],5);assert.equal(refs(s)['6ES7193-6PA00-0AA0'],undefined);assert.equal(s.moduleCount,5);assert.equal(s.network,'PROFINET');
});
test('TM3 coupler uses PNP or relay exact references and bus envelope, refuses oversized station',()=>{
 const s=R.station(data.Schneider,'Schneider',[32,24,4,2],settings('Schneider'));assert.equal(s.moduleCount,7);assert.equal(refs(s).TM3BCEIP,1);assert.equal(refs(s).TM3DQ16T,2);assert.ok(s.budget<=600);
 const relay=R.station(data.Schneider,'Schneider',[8,8,0,0],settings('Schneider',{variant:'DC/DC/RLY'}));assert.equal(refs(relay).TM3DQ16R,1);assert.equal(refs(relay).TM3DQ16T,undefined);
 assert.ok(R.station(data.Schneider,'Schneider',[128,64,16,8],settings('Schneider')).error);
});
test('NX EtherCAT chooses voltage or current modules and PF in physical sequence, no duplicate end cover',()=>{
 const s=R.station(data.Omron,'Omron',[8,8,3,2],settings('Omron',{aiMode:'current',aoMode:'voltage'}));
 assert.equal(s.network,'EtherCAT');assert.equal(refs(s)['NX-ECC203'],1);assert.equal(refs(s)['NX-AD3204'],1);assert.equal(refs(s)['NX-DA3603'],1);assert.equal(refs(s)['NX-PF0630'],1);assert.equal(refs(s)['NX-END01'],undefined);assert.ok(s.items.findIndex(x=>x.product.ref==='NX-PF0630')<s.items.findIndex(x=>x.product.ref==='NX-DA3603'));assert.ok(s.budget<=10);
 assert.ok(R.station(data.Omron,'Omron',[0,0,4,0],settings('Omron',{aiMode:'universal'})).error);
 assert.ok(R.station(data.Omron,'Omron',[0,0,0,16],settings('Omron',{aoMode:'current'})).error);
});
test('fail closed on invalid station allocation, relay incompatibility or missing exact accessory',()=>{
 assert.ok(R.split([4,4,0,0],[6,6,0,0],[{DI:5}]).error);assert.ok(R.split([4,4,0,0],[6,6,0,0],[{}]).error);
 assert.ok(R.station(data.Siemens,'Siemens',[2,2,0,0],settings('Siemens',{variant:'DC/DC/RLY'})).error);
 assert.ok(R.station(data.Siemens.filter(p=>p.ref!=='6ES7193-6BP00-0DA0'),'Siemens',[4,4,0,0],settings('Siemens')).error);
});
test('auto preserves feasible local configuration and avoids adding any coupler',()=>{
 const r=R.choose(data.Schneider,'Schneider',{DI:4},{DI:4},settings('Schneider',{remoteMode:'auto'}),()=>({selected:{cpu:{ref:'test'}}}));
 assert.equal(r.stations.length,0);assert.deepEqual(r.network,{pn:0,eip:0,ethercat:0});
});
test('manual partition preserves own points and keeps motor IO local, counts each Siemens station against PN',()=>{
 const d=load([['siemens-s71200g2-cpus.json',10],['siemens-s71200g2-io.json',22],['siemens-s71200g2-accessoris.json',5]]);
 const choose=(io,s)=>S.select(d,io,s,0),own={DI:24,DO:16,AI:0,AO:0},total={DI:26,DO:18,AI:0,AO:0};
 const groups=[{DI:12,DO:8},{DI:12,DO:8}],cfg=settings('Siemens',{remoteStations:groups});
 const r=R.choose(data.Siemens,'Siemens',own,total,cfg,choose);
 assert.equal(r.stations.length,2);assert.deepEqual(r.localBase,[2,2,0,0]);assert.deepEqual(r.remoteBase,[24,16,0,0]);assert.equal(r.localResult.pn,2);assert.equal(cfg.pnExtra,0);
 assert.ok(R.choose(data.Siemens,'Siemens',own,total,{...cfg,pnExtra:30},choose).error);
});
test('automatic split resolves previously blocked large Schneider sample with exact same IO, reserves and network',()=>{
 const d=load(SCH.catalogFiles),cfg=settings('Schneider',{remoteMode:'auto'}),own={DI:64,DO:48,AI:8,AO:4},total={DI:68,DO:52,AI:8,AO:4};
 const choose=(io,s)=>SCH.select(d,io,s,{driveCount:6,driveNetwork:'ethernet-ip',ethernetExtra:s.ethernetExtra});
 assert.equal(choose(total,cfg).selected,null);
 const r=R.choose(data.Schneider,'Schneider',own,total,cfg,choose);assert.ok(r.localResult.selected);assert.deepEqual(r.network,{pn:0,eip:1,ethercat:0});assert.ok(r.stations.every(s=>s.moduleCount<=7));
 for(let i=0;i<4;i++){assert.equal(r.localBase[i]+r.remoteBase[i],Object.values(total)[i]);assert.ok(r.localResult.selected.capacity[i]>=r.localResult.needed[i]);assert.ok(r.stations.every(s=>s.capacity[i]>=s.needed[i]));}
 assert.ok(R.choose(data.Schneider,'Schneider',own,total,{...cfg,ethernetExtra:10},choose).error);
});
test('Omron auto family constrained to NX1P2 when EtherCAT remote required, CP2E refused',()=>{
 const d=load(O.catalogFiles),own={DI:16,DO:16},total={DI:16,DO:16},cfg=settings('Omron',{family:'auto',remoteStations:[own]});
 const choose=(io,s)=>O.select(d,io,s,{driveCount:0,driveNetwork:'ethernet-ip',ethernetExtra:s.ethernetExtra});
 const r=R.choose(data.Omron,'Omron',own,total,cfg,choose);assert.equal(r.localResult.selected.family,'NX1P2');assert.deepEqual(r.network,{pn:0,eip:0,ethercat:1});
 assert.ok(R.choose(data.Omron,'Omron',own,total,{...cfg,family:'CP2E'},choose).error);
 assert.ok(R.choose(data.Schneider,'Schneider',own,total,{...cfg,family:'M221'},()=>({selected:{}})).error);
});
