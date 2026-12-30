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
 assert.equal(p.length,3145);assert.equal(p.length,man.total);assert.equal(new Set(p.map(x=>x.ref)).size,p.length);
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

const sampleMaterials={
 D:{n:2,desc:'Variador',layoutGroup:'Variadors',layoutUsages:['M1','M2']},
 G:{n:2,desc:'Guardamotor',layoutGroup:'Proteccions de motor',layoutUsages:['M1','M2']},
 K:{n:2,desc:'Contactor',layoutGroup:'Contactors',layoutUsages:['M1','M2']},
 P:{n:1,desc:'Font 24 V',layoutGroup:'Fonts 24 V DC'},
 C:{n:1,desc:'CPU',layoutGroup:'PLC i E/S'},
 I:{n:2,desc:'Mòdul',layoutGroup:'PLC i E/S'},
 X:{n:24,desc:'Borns',layoutGroup:'Altres'},
 F:{n:1,desc:'Magnetotèrmic DC',layoutGroup:'Distribució 24 V DC',layoutZone:'control'}
};
const sm={
 D:{w:100,h:180,d:130,top:50,bottom:40,side:5,zone:'drive',mount:'plate'},
 G:{w:45,h:90,d:80,zone:'power',mount:'din'},
 K:{w:45,h:60,d:60,zone:'power',mount:'din'},
 P:{w:50,h:100,d:90,zone:'control',mount:'din'},
 C:{w:80,h:100,d:80,side:20,top:25,bottom:25,zone:'plc',mount:'din'},
 I:{w:30,h:80,d:80,side:20,top:25,bottom:25,zone:'plc',mount:'din'},
 X:{w:6,h:50,d:45,zone:'terminal',mount:'din'},
 F:{w:18,h:90,d:70,zone:'power',mount:'din'}
};
const gm={...cfg,mode:'manual',layout:'split',split:'auto',centralDuct:60,terminalReserve:100,manualW:1100,manualH:1200,manualD:300};
const overlap=(a,b)=>a.x<b.x+b.w-1e-8&&a.x+a.w>b.x+1e-8&&a.y<b.y+b.h-1e-8&&a.y+a.h>b.y+1e-8;
function checkFit(f){
 const parts=f.rows.flatMap(r=>r.parts),w=Number(f.q.plateWidthMm),h=Number(f.q.plateHeightMm);
 for(const p of parts){assert.ok(p.x>=0&&p.y>=0&&p.x+p.w<=w+1e-8&&p.y+p.h<=h+1e-8,p.ref);for(const d of f.ducts)assert.ok(!overlap(p,d),p.ref+' duct overlap');for(const m of p.members)assert.ok(m.x>=0&&m.y>=0&&m.x+m.w<=p.w+1e-8&&m.y+m.h<=p.h+1e-8,m.ref);}
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++)assert.ok(!overlap(parts[i],parts[j]),parts[i].ref+' overlaps '+parts[j].ref);
 assert.equal(parts.flatMap(p=>p.members).length,Object.values(sampleMaterials).reduce((n,x)=>n+x.n,0));
 for(const r of f.rows){assert.ok(r.used<=r.width+1e-8);const col=f.columns.find(c=>c.key===r.col);if(col)assert.ok(r.used<=col.usable+1e-8);}
}
test('split layout places all real envelopes without overlapping ducts, power left, control right, terminals below',()=>{
 const r=C.choose([],sm,sampleMaterials,gm),f=r.selected;assert.ok(f);assert.equal(f.layout,'split');
 assert.deepEqual(f.columns.map(x=>x.key),['power','control']);assert.ok(f.columns[0].x+f.columns[0].w<=f.columns[1].x);
 assert.ok(f.rows.every(r=>r.parts.every(p=>!['drive','power'].includes(p.zone)||r.col==='power')));
 assert.ok(f.rows.every(r=>r.parts.every(p=>!['plc','control'].includes(p.zone)||r.col==='control')));
 assert.equal(r.known.find(x=>x.ref==='F').zone,'control');
 const lower=f.rows.filter(x=>x.zone==='terminal');assert.ok(lower.every(x=>x.y>Math.max(...f.rows.filter(x=>x.zone!=='terminal').map(x=>x.y+x.height))));
 assert.ok(f.ducts.some(d=>d.kind==='vertical'&&d.w===60&&d.x===f.columns[0].x+f.columns[0].w));
 const plc=f.rows.flatMap(x=>x.parts).find(x=>x.role==='plc');assert.deepEqual(plc.members.map(m=>m.ref),['C','I','I']);assert.equal(plc.members[1].x,plc.members[0].x+plc.members[0].w);
 checkFit(f);
});
test('fixed ratios preserve continuous reserves; insufficient depth or split cannot yield a fake fit',()=>{
 const r=C.choose([],sm,sampleMaterials,{...gm,split:'60'});assert.ok(r.selected);
 const [l,rr]=r.selected.columns;assert.ok(Math.abs(l.w/(l.w+rr.w)-.6)<1e-8);assert.equal(l.reserved,Math.ceil(l.w*.2));assert.equal(rr.reserved,Math.ceil(rr.w*.2));
 assert.equal(C.choose([],sm,sampleMaterials,{...gm,centralDuct:0}).selected,null);
 assert.equal(C.choose([],sm,sampleMaterials,{...gm,manualD:140}).selected,null);
 assert.equal(C.choose([],sm,sampleMaterials,{...gm,manualW:350}).selected,null);
});
test('two mounting plates keep terminal rails and each equipment wholly inside its own enclosure',()=>{
 const r=C.choose([],sm,sampleMaterials,{...gm,mode:'two-plates',manualLeftW:650,manualRightW:650,manualH:1300});assert.ok(r.selected);
 const f=r.selected;assert.equal(f.panels.length,2);assert.equal(f.q.ref,null);assert.equal(r.addToBOM,false);assert.equal(f.terminals.length,2);
 for(const row of f.rows){const bound=row.x<650?650:1300;assert.ok(row.x+row.width<=bound+1e-8);for(const b of row.parts)assert.ok(b.x+b.w<=bound+1e-8);}
 assert.equal(f.terminals.reduce((n,t)=>n+t.count,0),24);
 checkFit(f);
 assert.equal(C.choose([],sm,sampleMaterials,{...gm,mode:'two-plates',manualLeftW:150,manualRightW:650,manualH:1300}).selected,null);
});
test('compact mode and one-zone mode preserve a bottom terminal zone but do not force an empty column',()=>{
 const f=C.choose([],sm,sampleMaterials,{...gm,layout:'rows'}).selected;assert.ok(f);assert.equal(f.columns.length,1);assert.equal(f.layout,'rows');checkFit(f);
 const a=C.choose([],sm,{C:sampleMaterials.C},{...gm,manualW:500,manualH:600});
 assert.ok(a.selected);assert.equal(a.selected.columns.length,1);assert.equal(a.selected.layout,'single');assert.equal(a.selected.terminals[0].count,0);assert.ok(a.selected.reserves.some(x=>x.kind==='terminal'));
});
test('wall-mount accessories have real cotes but cannot be placed on the mounting plate or complete the cabinet',()=>{
 const entries={...sm,FAN:{zone:'wall',mount:'wall',w:204,h:204,d:105}};
 const r=C.choose([],entries,{...sampleMaterials,FAN:{n:1,desc:'Ventilador'}},gm);
 assert.ok(r.selected);assert.ok(r.missing.some(x=>x.ref==='FAN'&&x.zone==='wall'));assert.equal(r.complete,false);
 assert.ok(r.selected.rows.every(x=>x.parts.every(p=>p.ref!=='FAN')));
});
test('functional 24 V supply is on the control side despite inconsistent catalogue zone; manual override respected',()=>{
 const wrong={...sm,P:{...sm.P,zone:'power'}};
 const a=C.choose([],wrong,sampleMaterials,gm);
 assert.equal(a.known.find(x=>x.ref==='P').zone,'control');
 assert.ok(a.selected.rows.some(r=>r.col==='control'&&r.parts.some(p=>p.ref==='P')));
 assert.ok(a.selected.rows.some(r=>r.col==='power'&&r.parts.some(p=>p.ref==='D')));
 assert.equal(C.choose([],wrong,sampleMaterials,{...gm,rows:[{type:'override',ref:'P',zone:'power'}]}).known.find(x=>x.ref==='P').zone,'power');
});
test('compatible control DIN groups share a row, keep clearances, power and terminals separate',()=>{
 const mats={...sampleMaterials,K:{...sampleMaterials.K,n:2}};
 const a=C.choose([],sm,mats,{...gm,manualW:1100,manualH:900});
 assert.ok(a.selected);assert.ok(a.selected.rows.some(r=>r.col==='control'&&r.roles?.length>=2));
 assert.ok(a.selected.rows.every(r=>r.parts.every(p=>p.mount===r.mount)));
 checkFit(a.selected);
});
test('manual failure reasons distinguish missing door, width and height, depth and terminal groups',()=>{
 const manual={...gm,manualW:1100,manualH:1200,manualD:300};
 const a=C.choose(cat,entries,{...m(ref),...m('cMT2078X')},manual);
 assert.equal(a.selected,null);assert.match(a.diagnostics.join(' '),/Falten.*porta.*cMT2078X/);
 const b=C.choose(cat,entries,{...m(ref),...m('cMT2078X')},{...manual,manualDoorW:140,manualDoorH:500});
 assert.match(b.diagnostics.join(' '),/Porta massa estreta/);
 assert.match(C.choose([],sm,sampleMaterials,{...gm,manualD:100}).diagnostics.join(' '),/Profunditat insuficient/);
 assert.match(C.choose([],sm,sampleMaterials,{...gm,manualH:250}).diagnostics.join(' '),/Alçada insuficient/);
 assert.match(C.choose([],sm,sampleMaterials,{...gm,manualW:350}).diagnostics.join(' '),/Amplada insuficient|regleta/i);
});

function checkCuts(f,p){
 assert.ok(p);assert.equal(p.railCount,f.rows.filter(r=>r.mount==='din').length);assert.equal(p.ductCount,f.ducts.length);
 assert.equal(p.pieces.length,p.railCount+p.ductCount);assert.equal(new Set(p.pieces.map(x=>x.id)).size,p.pieces.length);
 const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
 close(p.railMm,f.railMm);close(p.ductMm,f.ductMm);close(p.pieces.filter(x=>x.type==='rail').reduce((n,x)=>n+x.lengthMm,0),f.railMm);close(p.pieces.filter(x=>x.type==='duct').reduce((n,x)=>n+x.lengthMm,0),f.ductMm);
 assert.equal(p.grouped.reduce((n,g)=>n+g.qty,0),p.pieces.length);
 assert.deepEqual(p.grouped.flatMap(g=>g.ids).sort(),p.pieces.map(x=>x.id).sort());
 for(const x of p.pieces){
  const panel=f.panels[x.plate-1];assert.ok(panel);assert.ok(x.x>=-1e-7&&x.y>=-1e-7&&x.lengthMm>0);
  close(x.globalX,x.x+panel.x);close(x.globalY,x.y+panel.y);
  if(x.type==='rail'){const r=f.rows[x.sourceIndex];assert.equal(r.mount,'din');assert.equal(x.widthMm,null);close(x.lengthMm,r.width);close(x.globalY,r.y+r.height/2);assert.ok(x.x+x.lengthMm<=panel.w+1e-7);}
  else{const d=f.ducts[x.sourceIndex],v=d.kind==='vertical';close(x.lengthMm,v?d.h:d.w);close(x.widthMm,v?d.w:d.h);assert.ok(x.x+d.w<=panel.w+1e-7&&x.y+d.h<=panel.h+1e-7);assert.equal(x.orientation,v?'Vertical':'Horitzontal');}
 }
}
test('cut list matches every actual DIN row and duct in split mode, respects differing duct widths and positions',()=>{
 const r=C.choose([],sm,sampleMaterials,{...gm,sideDuct:40,centralDuct:80,rowDuct:50,split:'60'}),f=r.selected;assert.ok(f);
 const p=C.cutList(f,!r.complete);checkCuts(f,p);
 assert.ok(p.pieces.some(x=>x.zone==='Separació potència / maniobra'&&x.widthMm===80&&x.orientation==='Vertical'));
 assert.equal(p.pieces.filter(x=>x.zone==='Laterals').length,2);
 assert.ok(p.pieces.some(x=>x.position==='Sobre la fila 1'&&x.widthMm===50));
 assert.ok(p.pieces.some(x=>x.type==='rail'&&x.zone==='Borns · inferior'));
 assert.equal(p.partial,false);
});
test('two-plate cuts use local origins, never cross boundaries or invent a central duct',()=>{
 const f=C.choose([],sm,sampleMaterials,{...gm,mode:'two-plates',manualLeftW:650,manualRightW:700,manualH:1300}).selected;assert.ok(f);
 const p=C.cutList(f,true);checkCuts(f,p);assert.equal(p.panels,2);assert.ok(p.pieces.some(x=>x.plate===2&&x.globalX>x.x));
 assert.equal(p.pieces.filter(x=>x.zone==='Laterals').length,4);assert.ok(!p.pieces.some(x=>x.zone==='Separació potència / maniobra'));
 assert.equal(p.partial,true);
});
test('zero-width ducts do not generate cuts; only real rails and no fabricated terminals in reserved area',()=>{
 const f=C.choose([],sm,{C:sampleMaterials.C},{...gm,manualW:500,manualH:700,sideDuct:0,rowDuct:0,terminalReserve:100}).selected;assert.ok(f);
 const p=C.cutList(f);checkCuts(f,p);assert.equal(p.ductCount,0);assert.equal(p.railCount,1);assert.ok(!p.pieces.some(x=>x.zone.includes('Borns')));
});
test('door devices never contribute DIN rails or duct to main cut plan; missing material is partial',()=>{
 const r=C.choose(cat,entries,{...m(ref),...m('cMT2078X'),...m('unknown')},{...gm,manualW:1100,manualH:1400,manualD:400,manualDoorW:600,manualDoorH:1000});
 const f=r.selected;assert.ok(f&&f.doorRows.length);const p=C.cutList(f,!r.complete);checkCuts(f,p);assert.equal(p.partial,true);assert.ok(!p.pieces.some(x=>x.zone==='Porta'));
});
test('cut extraction fails closed for absent or inconsistent layout geometry',()=>{
 assert.equal(C.cutList(null),null);
 const f=C.choose([],sm,sampleMaterials,gm).selected;
 assert.equal(C.cutList({...f,railMm:f.railMm+1}),null);
 const bad={...f,ducts:f.ducts.map((d,i)=>i===0?{...d,x:-100}:d)};
 assert.equal(C.cutList(bad),null);
});
