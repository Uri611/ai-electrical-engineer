'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','catalog',f),'utf8'));
const all=read('manifest.json').files.flatMap(f=>read(f.path).products);
const products=new Map(all.map(p=>[p.ref,p]));
const base=read('cabinet-dimensions.json').entries,index=read('cabinet-dimensions-index.json'),extra={};
const full=d=>['w','h','d'].every(k=>Number.isFinite(d?.[k])&&d[k]>0);
test('dimension index covers 3029 catalogue references with no duplicate or unknown refs',()=>{
 for(const f of index.files){
  const chunk=read(f.path);assert.equal(chunk.schemaVersion,1);assert.equal(Object.keys(chunk.entries).length,f.count);
  for(const [ref,d] of Object.entries(chunk.entries)){
   assert.equal(extra[ref],undefined,ref);assert.ok(products.has(ref),ref);assert.ok(full(d),ref);
   assert.match(d.source,/^https:\/\//);assert.ok(d.basis,ref);assert.ok(!full(base[ref]),ref);
   assert.ok(d.zone===null&&d.mount===null||d.zone==='door'&&d.mount==='door'||['power','control','plc','drive','terminal'].includes(d.zone)&&['din','plate'].includes(d.mount),ref);
   extra[ref]=d;
  }
 }
 const aux=read('cabinet-aux-dimensions.json').entries;
 for(const [ref,d] of Object.entries(aux)){assert.ok(products.has(ref));assert.ok(full(d));assert.ok(!base[ref]&&!extra[ref]);assert.ok(d.source&&d.basis);}
 const entries={...base,...extra,...aux};
 assert.equal(all.filter(p=>p.category==='armari'||full(entries[p.ref])).length,3029);
 assert.equal(all.filter(p=>p.category!=='armari'&&!full(entries[p.ref])).length,32);
 assert.deepEqual([entries['5SY4101-5'].w,entries['5SY4101-5'].h,entries['5SY4101-5'].d],[18,90,70]);
 assert.deepEqual([entries.TM3DI8.w,entries.TM3DI8.h,entries.TM3DI8.d],[27.4,90,84.6]);
 assert.deepEqual([entries['NX1P2-9024DT1'].w,entries['NX1P2-9024DT1'].h,entries['NX1P2-9024DT1'].d],[130,100,71]);
 assert.equal(entries['6SL3210-1PE21-8UL0'].mount,null);
 assert.equal(entries['ATV320U75N4B'].top,50);
});
