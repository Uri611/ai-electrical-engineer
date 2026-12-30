'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../terminal-selector'),C=require('../cabinet-selector'),cat=require('../catalog/terminals.json'),dims=require('../catalog/cabinet-aux-dimensions.json').entries;
const row=(brand,ref,qty,mode='bodies',spare=0,name='Sensors')=>({brand,ref,qty,mode,spare,name});
test('terminal browser data agrees with catalogue and exact manufacturer dimensions and accessories',()=>{
 assert.deepEqual(T.products,cat.products);assert.equal(T.types.length,45);
 for(const p of T.products){assert.ok(/^https:\/\//.test(p.productUrl));const d=dims[p.ref];assert.deepEqual([d.w,d.h,d.d],[p.widthMm,p.heightMm,p.depthMm]);assert.equal(d.zone,'terminal');assert.equal(d.mount,'din');}
 for(const make of ['Weidmüller','Phoenix Contact'])assert.deepEqual([...new Set(T.types.filter(x=>x.manufacturer===make).map(x=>x.levels))].sort(),[1,2,3]);
 for(const p of T.types){for(const [key,kind] of [['endCover','cover'],['endClamp','clamp']]){if(key==='endCover'&&p.endCoverRequired===false){assert.equal(p.endCover,null);continue;}const a=T.products.find(q=>q.ref===p[key]);assert.equal(a.manufacturer,p.manufacturer);assert.equal(a.terminalKind,kind);}}
});
test('counting positions rounds up by physical levels and counts covers/topalls per separate rail group',()=>{
 const r=T.select({enabled:true,confirmed:true,rows:[row('Weidmüller','2902530000',11,'positions',1),row('Phoenix Contact','3210567',10,'bodies',2),row('Weidmüller','1521680000',3)]});
 assert.equal(r.complete,true);assert.equal(r.total,20);assert.equal(r.positions,42);
 assert.equal(r.groups[0].qty,5);assert.equal(r.groups[0].positions,15);assert.ok(Math.abs(r.groups[0].width-39.6)<1e-8);
 assert.deepEqual(r.groups[0].parts.map(x=>[x.product.ref,x.qty]),[['2902530000',5],['2902630000',1],['2661280000',2]]);
 assert.deepEqual(r.groups[1].parts.map(x=>[x.product.ref,x.qty]),[['3210567',12],['3211634',1],['3022276',2]]);
 assert.equal(new Set(r.groups.map(x=>x.group)).size,3);
});
test('invalid brand/ref, invalid quantities and unconfirmed config cannot become complete',()=>{
 assert.equal(T.select({enabled:false}).enabled,false);
 assert.equal(T.select({enabled:true,confirmed:true,rows:[]}).complete,false);
 for(const q of [0,1.2,-1,'',501])assert.equal(T.select({enabled:true,confirmed:true,rows:[row('Weidmüller','1521850000',q)]}).total,0);
 assert.equal(T.select({enabled:true,confirmed:true,rows:[row('Phoenix Contact','1521850000',2)]}).total,0);
 assert.equal(T.select({enabled:true,confirmed:true,rows:[row('Phoenix Contact','3211647',2)]}).total,0);
 assert.equal(T.select({enabled:true,rows:[row('Phoenix Contact','3209510',2)]}).complete,false);
});
test('cabinet geometry keeps each terminal group together, without pitch gaps and with a bracket at each end',()=>{
 const r=T.select({enabled:true,confirmed:true,rows:[row('Weidmüller','1547610000',10),row('Weidmüller','1521850000',12)]}),m={};
 for(const g of r.groups)for(const {product:p,qty} of g.parts){const v=m[p.ref]??={desc:p.model,n:0,layoutTerminalKind:p.terminalKind,layoutUsages:[]};v.n+=qty;v.layoutUsages.push(...Array(qty).fill(g.group));}
 const opt={...C.defaults,mode:'manual',manualW:500,manualH:700,manualD:300,confirmed:true};
 const out=C.choose([],dims,m,opt,false);
 assert.equal(out.parts.length,2);assert.ok(out.selected);assert.ok(out.complete);
 for(const g of r.groups){const b=out.parts.find(x=>x.usage===g.group);assert.ok(b);assert.ok(Math.abs(b.w-g.width)<1e-8);assert.equal(b.members[0].ref,'2661280000');assert.equal(b.members.at(-1).ref,'2661280000');assert.equal(b.members.at(-2).ref,g.p.endCover);assert.equal(b.members.length,g.qty+3);}
 assert.equal(C.choose([],dims,m,{...opt,manualW:100},false).selected,null);
 const dupe=C.choose([],dims,m,{...opt,rows:[{type:'extra',ref:'1521850000',qty:5,zone:'terminal',mount:'din',w:5.1,h:55,d:37}]},false);
 assert.ok(dupe.issues.some(x=>x.includes('no es duplica')));assert.equal(dupe.complete,false);
});

test('large terminals use manufacturer-specific closed housings, correct end support and 25 mm² compatibility',()=>{
 const r=T.select({enabled:true,confirmed:true,rows:[row('Weidmüller','2494000000',3),row('Weidmüller','2551510000',3),row('Phoenix Contact','3044225',4),row('Phoenix Contact','3009118',2),row('Weidmüller','9512190000',1)]});
 assert.equal(r.complete,true);assert.equal(r.total,13);
 assert.deepEqual(r.groups.map(g=>g.parts.map(x=>[x.product.ref,x.qty])),[[['2494000000',3],['2490380000',1],['2661280000',2]],[['2551510000',3],['2661280000',2]],[['3044225',4],['3022276',2]],[['3009118',2],['1201662',2]],[['9512190000',1],['1059000000',2]]]);
 assert.equal(r.groups[1].p.accepts25WithFerrule,true);assert.equal(r.groups[2].p.accepts25WithFerrule,true);
 assert.equal(r.groups[1].p.ratedSectionMm2,35);assert.equal(r.groups[1].width,60);assert.equal(r.groups[3].width,60);
 const m={};for(const g of r.groups)for(const {product:p,qty} of g.parts){const v=m[p.ref]??={desc:p.model,n:0,layoutTerminalKind:p.terminalKind,layoutUsages:[]};v.n+=qty;v.layoutUsages.push(...Array(qty).fill(g.group));}
 const opt={...C.defaults,mode:'manual',manualW:800,manualH:700,manualD:300,confirmed:true},out=C.choose([],dims,m,opt,false);
 assert.equal(out.parts.length,5);assert.ok(out.selected);
 for(const g of r.groups){const b=out.parts.find(x=>x.usage===g.group);assert.ok(b);assert.equal(b.members.length,g.qty+(g.p.endCoverRequired?3:2));assert.equal(b.members[0].ref,g.p.endClamp);assert.equal(b.members.at(-1).ref,g.p.endClamp);}
});

test('panel accessories have exact catalog refs and hosted footprint, relays precise dimensions',()=>{
 const a=require('../catalog/panel-accessories.json').products;
 assert.deepEqual(T.accessoryProducts,a.filter(x=>x.hostMounted));
 assert.deepEqual(T.relayProducts.slice(0,8),a.filter(x=>x.category==='rele'));
 assert.equal(T.relayProducts.length,10);
 for(const p of T.relayProducts){const d=dims[p.ref];assert.ok(p.coilNominalmA>0);assert.equal(p.coilVoltageVDC,24);if(a.find(x=>x.ref===p.ref))assert.deepEqual([d.w,d.h,d.d],[p.widthMm,p.heightMm,p.depthMm]);}
 for(const p of T.accessoryProducts){assert.equal(p.hostMounted,true);assert.ok(!dims[p.ref]);assert.ok(p.compatibleRefs.every(ref=>T.types.some(t=>t.ref===ref&&t.manufacturer===p.manufacturer)));}
});
test('compatible bridges and marker quantities are exact, without adding terminal rail width',()=>{
 const w={...row('Weidmüller','1521850000',14),bridge10:1,bridge2:2,markers:14},p={...row('Phoenix Contact','3209510',15),bridge10:1,bridge3:1,bridge2:1,markers:15};
 const r=T.select({enabled:true,confirmed:true,rows:[w,p]});
 assert.equal(r.complete,true);
 assert.deepEqual(r.groups[0].parts.filter(x=>x.product.hostMounted).map(x=>[x.product.ref,x.qty]),[['1527540000',2],['1527690000',1],['1609801044',14]]);
 assert.deepEqual(r.groups[1].parts.filter(x=>x.product.hostMounted).map(x=>[x.product.ref,x.qty]),[['3030161',1],['3030174',1],['3030213',1],['1050004',2]]);
 assert.equal(r.groups[0].width,T.select({enabled:true,confirmed:true,rows:[row('Weidmüller','1521850000',14)]}).groups[0].width);
 const m={};for(const g of r.groups)for(const {product:q,qty} of g.parts){const v=m[q.ref]??={desc:q.model,n:0,layoutTerminalKind:q.terminalKind,hostMounted:q.hostMounted,layoutUsages:[]};v.n+=qty;v.layoutUsages.push(...Array(qty).fill(g.group));}
 const opt={...C.defaults,mode:'manual',manualW:800,manualH:700,manualD:300,confirmed:true};
 const out=C.choose([],dims,m,opt,false);assert.ok(out.selected);assert.equal(out.parts.length,2);
 assert.ok(out.parts.every(b=>b.members.every(x=>!m[x.ref].hostMounted)));
 const dup=C.choose([],dims,m,{...opt,rows:[{type:'extra',ref:'1527540000',qty:1,zone:'terminal',mount:'din',w:10,h:5,d:5}]},false);
 assert.ok(dup.issues.some(x=>x.includes('no es duplica')));
});
test('unsupported, oversized or noninteger accessories stay pending, never silently substitute',()=>{
 for(const r of [{...row('Weidmüller','1521850000',8),bridge10:1},{...row('Weidmüller','1521680000',12),bridge2:1,markers:1},{...row('Weidmüller','1547610000',12),bridge2:1},{...row('Weidmüller','1521850000',8),markers:17},{...row('Weidmüller','1521850000',8),bridge2:1.5}]){
 const x=T.select({enabled:true,confirmed:true,rows:[r]});assert.equal(x.complete,false);assert.ok(x.groups[0].parts.every(a=>!a.product.hostMounted));}
});
test('interface relay count and simultaneous nominal coil loads, invalid and legacy configurations',()=>{
 const r=T.selectRelays({relayEnabled:true,relayConfirmed:true,relayRows:[{name:'K1',ref:'2618000000',qty:8},{name:'K2',ref:'2900299',qty:2},{name:'K3',ref:'2618400000',qty:3}]});
 assert.equal(r.complete,true);assert.equal(r.total,13);assert.equal(r.amps,.172);
 assert.equal(T.selectRelays({}).active,false);
 assert.equal(T.selectRelays({relayEnabled:true,relayRows:[{ref:'INVALID',qty:1}]}).amps,null);
 assert.equal(T.selectRelays({relayEnabled:true,relayRows:[{ref:'2618000000',qty:1}]}).complete,false);
});
