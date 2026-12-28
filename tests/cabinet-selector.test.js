'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../cabinet-selector'),cat=require('../catalog/rittal-ax.json').products,entries=require('../catalog/cabinet-dimensions.json').entries;
const cfg={...C.defaults,enabled:true,confirmed:true},m=(ref,n=1)=>({[ref]:{n,desc:ref}}),ref='6ES7214-1AH50-0XB0';
test('28 unique manufacturer armari refs; physical plate and depth are smaller than external dimensions',()=>{
 assert.equal(cat.length,28);assert.equal(new Set(cat.map(x=>x.ref)).size,28);
 for(const q of cat){assert.ok(q.plateWidthMm<q.widthMm&&q.plateHeightMm<q.heightMm&&q.installationDepthMm<q.depthMm);assert.match(q.source.url,/rittal.com/);}
 assert.equal(cat.find(q=>q.ref==='1059000').installationDepthMm,378.7);
});
test('all dimension keys correspond to catalogue refs; manifest has no duplicate records',()=>{
 const man=require('../catalog/manifest.json'),p=man.files.flatMap(f=>{let rows=JSON.parse(fs.readFileSync(path.join(__dirname,'../catalog',f.path),'utf8')).products;assert.equal(rows.length,f.count);return rows;});
 assert.equal(p.length,3061);assert.equal(p.length,man.total);assert.equal(new Set(p.map(x=>x.ref)).size,p.length);
 const refs=new Set(p.map(x=>x.ref));assert.ok(Object.keys(entries).every(k=>refs.has(k)));
});
test('known selection yields smallest candidate, explicit confirmation needed for BOM',()=>{
 const r=C.choose(cat,entries,m(ref),cfg);assert.ok(r.selected);assert.ok(r.addToBOM);assert.equal(r.missing.length,0);
 assert.ok(r.selected.reserved>0);assert.ok(r.selected.railMm>0);assert.equal(r.selected.rows[0].zone,'plc');
 assert.equal(C.choose(cat,entries,m(ref),{...cfg,confirmed:false}).addToBOM,false);
 assert.equal(C.choose(cat,entries,m(ref),cfg,true).addToBOM,false);
});
test('unknown parts block BOM even when dimensions appear to fit; manual fill restores',()=>{
 const b={...m(ref),...m('unknown',2)},r=C.choose(cat,entries,b,cfg);assert.ok(r.selected);assert.equal(r.missing[0].ref,'unknown');assert.equal(r.addToBOM,false);
 const resolved=C.choose(cat,entries,b,{...cfg,rows:[{type:'override',ref:'UNKNOWN',w:40,h:90,d:100,zone:'control',mount:'din'}]});
 assert.equal(resolved.missing.length,0);assert.equal(resolved.items.find(x=>x.ref==='unknown').qty,2);assert.ok(resolved.addToBOM);
});
test('PLC group contiguous, side clearance applied once; reserve, depth and channels fitted',()=>{
 const a=C.choose(cat,entries,{...m(ref),...m('6ES7223-5BH50-0XB0',2)},cfg);
 assert.equal(a.parts.length,1);assert.equal(a.parts[0].w,80+2*30+50);assert.equal(a.parts[0].h,175);
 assert.ok(a.selected.railMm>=a.parts[0].w);
 const tooNarrow=C.choose(cat,entries,m(ref),{...cfg,mode:'manual',manualW:150,manualH:500,manualD:300});
 assert.equal(tooNarrow.selected,null);
});
test('large drives, clearance heights and depth are not ignored even with small footprint',()=>{
 let r=C.choose(cat,entries,m('6SL3210-1KE32-4AF1'),cfg);
 assert.ok(!r.selected||r.selected.q.plateHeightMm>=r.parts[0].h);
 let a=C.choose(cat,entries,m('6SL3210-1KE21-7AF1'),{...cfg,mode:'manual',manualW:700,manualH:1000,manualD:200});
 assert.equal(a.selected,null);
});
test('door depth, width and IP checked conservatively; manual armari no BOM',()=>{
 const b={...m(ref),...m('cMT2078X')},manual={...cfg,mode:'manual',manualW:700,manualH:800,manualD:300,manualDoorW:500,manualDoorH:500};
 assert.ok(C.choose(cat,entries,b,manual).selected);
 assert.equal(C.choose(cat,entries,b,{...manual,manualDoorW:150}).selected,null);
 assert.equal(C.choose(cat,entries,b,{...manual,manualD:150}).selected,null);
 assert.equal(C.choose(cat,entries,b,manual).addToBOM,false);
 assert.equal(C.choose(cat,entries,b,{...cfg,ip:'66'}).selected.q.ipRating,'IP66');
});
test('additional rows count quantities; invalid, unmatched, duplicate override blocks material',()=>{
 const extra={type:'extra',ref:'Borns',qty:20,w:5,h:50,d:50,zone:'terminal',mount:'din',lossW:0};
 let a=C.choose(cat,entries,m(ref),{...cfg,rows:[extra]});assert.equal(a.items.length,2);assert.equal(a.parts.filter(p=>p.zone==='terminal').length,20);assert.ok(a.addToBOM);
 assert.equal(C.choose(cat,entries,m(ref),{...cfg,rows:[{...extra,qty:0}]}).addToBOM,false);
 assert.equal(C.choose(cat,entries,m(ref),{...cfg,rows:[{type:'override',ref:'not-in-bom'}]}).addToBOM,false);
 assert.equal(C.choose(cat,entries,m(ref),{...cfg,rows:[{type:'override',ref},{type:'override',ref}]}).addToBOM,false);
});
test('thermal no fake zero or airflow at tiny delta; altitude uses conservative upper interval',()=>{
 const material={...m(ref),...m('6SL3210-1KE21-7AF1',2)};
 const tc={...cfg,thermal:true,thermalConfirmed:true,ambient:30,target:40,altitude:300,ventilation:true,extraLoss:0};
 let a=C.choose(cat,entries,material,tc).thermal;assert.equal(a.known,488);assert.equal(a.watts,null);assert.equal(a.flow,null);
 a=C.choose(cat,entries,material,{...tc,lossMode:'total',totalLoss:1000,extraLoss:0}).thermal;assert.equal(a.flow,330);
 assert.equal(C.choose(cat,entries,material,{...tc,lossMode:'total',totalLoss:1000,target:34}).thermal.flow,null);
 assert.equal(C.choose(cat,entries,material,{...tc,lossMode:'total',totalLoss:1000,ventilation:false}).thermal.flow,null);
 assert.equal(C.choose(cat,entries,material,{...tc,lossMode:'total',totalLoss:1000,thermalConfirmed:false}).thermal.flow,null);
});
test('lateral motor accessories widen matched exact host, preserve BOM, leave thermal data pending',()=>{
 const h='3RV2011-1GA10',a='3RV2901-1A',mats={[h]:{desc:'Guardamotor',n:2},[a]:{desc:'Auxiliar',n:2,attachedTo:{[h]:2},assembly:{w:9.5,h:90,d:70,source:'https://example.com/doc'}}};
 const e={[h]:{w:45,h:97,d:92,zone:'power',mount:'din',lossW:3}};
 const r=C.combineAuxiliaries(mats,e);assert.equal(r.entries[h].w,54.5);assert.equal(r.entries[h].h,97);assert.equal(r.entries[h].d,92);assert.equal(r.entries[h].lossW,null);assert.ok(!r.materials[a]);assert.equal(mats[a].n,2);assert.equal(e[h].w,45);
 const mismatch=C.combineAuxiliaries({...mats,[h]:{...mats[h],n:3}},e);assert.ok(mismatch.materials[a]);assert.equal(mismatch.entries[h].w,45);
 const manual=C.combineAuxiliaries(mats,e,[{type:'override',ref:a}]);assert.ok(manual.materials[a]);
});
