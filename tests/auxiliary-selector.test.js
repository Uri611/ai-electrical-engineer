'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../auxiliary-selector');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','catalog',f),'utf8'));
const products=[...A.catalogFiles.map(([f])=>read(f)),read('cabinet-aux-services.json')].flatMap(a=>a.products);
const power={selected:{ref:'6EP3333-7SB00-0AX0',outputA:5},feed:'230-1',load:4,available:100};
const branch={ib:1,inA:6,iz:10,ik:4,poles:'1P+N',curve:'C',confirmed:true};
const config={brand:'Siemens',ac230:true,psu:{...branch,enabled:true,inA:'',curve:''},socket:{...branch,enabled:true,ib:10,inA:16,iz:20,rcd:'dedicated',rcdConfirmed:true},fan:{...branch,enabled:true,qty:1,ref:'auto',flow:90,inA:2,iz:3,switchConfirmed:true,thermalConfirmed:true},dc:{enabled:true,mode:'electronic',style:'switch',overheadA:.5,confirmed:true,rows:[{name:'PLC',load:1,setting:2,iz:3},{name:'Sensors',load:.4,setting:.5,iz:1},{name:'Maniobra',load:1,setting:2,iz:3}]}};
const refs=r=>r.items.map(i=>i.product.ref);
test('all four services add exact candidates, with RCBO instead of a duplicate MCB',()=>{
 const r=A.choose(products,config,power);
 assert.equal(r.complete,true,JSON.stringify(r.pending));
 assert.deepEqual(refs(r),['5SY6506-7','5TE6800','5SV1316-7KK16','3239700','3239300','3110000','5SY6502-7','6EP1961-2BA31']);
 assert.equal(r.items.find(i=>i.product.ref==='3239300').qty,1);
});
test('legacy services disabled do not change BOM; exact PSU match required',()=>{
 assert.equal(A.choose(products,{},power).enabled,false);
 const r=A.choose(products,{brand:'Siemens',psu:config.psu},{...power,selected:{ref:'OTHER',outputA:5}});
 assert.equal(r.items.length,0);assert.match(r.pending.join(' '),/No hi ha protecció/);
 const x=A.choose(products,{brand:'Siemens',psu:{...config.psu,manual:true,inA:6,curve:'C'}},{...power,selected:{ref:'OTHER',outputA:5}});
 assert.equal(x.items.length,1);assert.equal(x.complete,true);
});
test('PSU exact 400 V source supports three poles and documented range only',()=>{
 const p={selected:{ref:'6EP3434-7SB00-3AX0',outputA:10},feed:'400-3',load:6,available:100};
 const r=A.choose(products,{brand:'Siemens',psu:{...branch,enabled:true,poles:'3P',inA:6}},p);assert.equal(r.complete,true);assert.match(refs(r)[0],/^5SY63/);
 assert.equal(A.choose(products,{brand:'Siemens',psu:{...branch,enabled:true,poles:'1P+N',inA:6}},p).items.length,0);
 assert.equal(A.choose(products,{brand:'Siemens',psu:{...branch,enabled:true,poles:'3P',inA:20,iz:25}},p).items.length,0);
});
test('branch selection uses exact pole count, curve, AC Icn, cable and confirmation; no silent brand substitution',()=>{
 assert.equal(A.branch(products,'Siemens',{...branch,ik:8},230).selected.ref,'5SY4506-7');
 for(const b of [{...branch,ik:12},{...branch,iz:5},{...branch,confirmed:false},{...branch,poles:'3P'},{...branch,ib:''}])assert.equal(A.branch(products,'Siemens',b,230).selected,null);
 assert.equal(A.branch(products,'Omron',branch,230).selected,null);
});
test('service socket never adds an MCB if RCD coverage or 230V is not verified',()=>{
 const c={brand:'Siemens',ac230:true,socket:{...config.socket,rcd:'covered',rcdConfirmed:false}};
 const r=A.choose(products,c,power);assert.deepEqual(refs(r),['5TE6800']);assert.equal(r.complete,false);
 assert.equal(A.choose(products,{...c,ac230:false},power).items.length,0);
 const s=A.choose(products,{brand:'Schneider Electric',ac230:true,socket:{...config.socket}},power);
 assert.deepEqual(refs(s),['A9A15310','A9DXC3616']);
 assert.equal(A.choose(products,{brand:'Schneider Electric',ac230:true,socket:{...config.socket,ik:8}},power).items.length,1);
});
test('fan uses paired airflow, exact filter pair, declared number and prefuse limit',()=>{
 const c={brand:'Siemens',ac230:true,fan:{...config.fan,flow:100,qty:2,inA:2}};
 let r=A.choose(products,c,power);assert.equal(r.complete,true);assert.deepEqual(refs(r),['3240700','3240300','3110000','5SY6502-7']);assert.equal(r.items[0].qty,2);assert.equal(r.items[1].qty,2);
 r=A.choose(products,{...c,fan:{...c.fan,ref:'3238700'}},power);assert.equal(r.items.length,0);assert.equal(r.complete,false);
 r=A.choose(products,{...c,fan:{...c.fan,inA:6,iz:10}},power);assert.equal(r.items.length,3);assert.match(r.pending.join(' '),/límit documentat/);
 r=A.choose(products,{...c,fan:{...c.fan,switchConfirmed:false}},power);assert.equal(r.complete,false);assert.match(r.pending.join(' '),/maniobra del termòstat/);
});
test('electronic 24V protection respects channel counts, settings, simultaneous load, own consumption and confirmed supply',()=>{
 const c={dc:{...config.dc}};
 const p=A.choose(products,c,power);assert.equal(refs(p)[0],'6EP1961-2BA31');
 const eight=Array.from({length:8},(_,i)=>({name:'C'+i,load:1,setting:2,iz:3}));
 let q=A.choose(products,{dc:{...config.dc,style:'limiting',rows:eight,overheadA:.625}},{selected:{ref:'X',outputA:10},load:9,available:100});assert.equal(refs(q)[0],'6EP4437-7EB00-3DX0');
 for(const dc of [{...config.dc,overheadA:''},{...config.dc,confirmed:false},{...config.dc,rows:[{name:'X',load:2,setting:1,iz:3}]}])assert.equal(A.choose(products,{dc},power).items.length,0);
 assert.equal(A.choose(products,c,{...power,load:2}).items.length,0);
 assert.equal(A.choose(products,c,null).items.length,0);
});
test('unipolar 24V MCB uses only independently verified DC refs and refuses inadequate dynamic fault current',()=>{
 const dc={enabled:true,mode:'mcb',confirmed:true,tripConfirmed:true,rows:[{name:'Sensors',load:.5,setting:1,iz:2,faultMin:5,faultMax:.1},{name:'PLC',load:1,setting:2,iz:3,faultMin:10,faultMax:.1}]};
 let r=A.choose(products,{dc},power);assert.equal(r.complete,true);assert.deepEqual(refs(r),['5SY4101-5','5SY4102-5']);assert.ok(r.items.every(x=>x.product.dcVoltageV===60&&x.product.dcBreakingCapacityKA===15));
 for(const rows of [[{...dc.rows[0],faultMin:4.9}],[{...dc.rows[0],faultMax:16}],[{...dc.rows[0],setting:3,iz:4,faultMin:15}]])assert.equal(A.choose(products,{dc:{...dc,rows}},power).items.length,0);
 assert.equal(A.choose(products,{dc:{...dc,tripConfirmed:false}},power).items.length,0);
});
