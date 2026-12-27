(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEECabinet=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const num=(v,min=0,max=100000)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
const zones=['drive','power','plc','control','terminal','door'];
const labels={drive:'Variadors',power:'Potència',plc:'PLC i mòduls locals',control:'Control',terminal:'Borns',door:'Porta'};
const defaults={mode:'auto',ip:'55',reserve:20,edge:20,sideDuct:60,rowDuct:60,gap:10,front:30,doorGap:30,manualW:'',manualH:'',manualD:'',manualDoorW:'',manualDoorH:'',confirmed:false,rows:[],thermal:false,ambient:'',target:'',altitude:'',lossMode:'components',totalLoss:'',extraLoss:'',thermalConfirmed:false,ventilation:false};
// A side-mounted auxiliary is counted in the BOM but placed with its exact host.
// Only combine when ALL quantities can be matched, data are valid and no manual
// override was declared for the accessory itself. Otherwise leave it pending.
function combineAuxiliaries(materials,entries,rows=[]){
 const result={materials:{...materials},entries:{...entries},notes:[]};
 const overrides=new Set((rows??[]).filter(r=>r.type==='override').map(r=>String(r.ref??'').trim().toUpperCase()));
 const used=new Set();
 for(const [ref,m] of Object.entries(materials)){
  const a=m.assembly,hosts=Object.entries(m.attachedTo??{});
  if(!a||!hosts.length||overrides.has(ref.toUpperCase())||!Number.isFinite(a.w)||a.w<=0||typeof a.source!=='string'||!a.source.startsWith('https://'))continue;
  if(hosts.reduce((n,[,qty])=>n+qty,0)!==m.n||hosts.some(([host,qty])=>used.has(host)||!Number.isInteger(qty)||qty!==materials[host]?.n||!['power','control'].includes(entries[host]?.zone)||!['din','plate'].includes(entries[host]?.mount)||!['w','h','d'].every(k=>Number.isFinite(entries[host]?.[k])&&entries[host][k]>0)))continue;
  for(const [host] of hosts){
   used.add(host);const d=result.entries[host];
   // A host override is defined as total envelope; the catalogue baseline nevertheless includes the documented width.
   result.entries[host]={...d,w:d.w+a.w,h:Math.max(d.h,a.h??0),d:Math.max(d.d,a.d??0),lossW:null,basis:(d.basis??'Cotes de catàleg')+' + '+a.w+' mm d’auxiliar lateral '+ref+'; validar conjunt.'};
  }
  delete result.materials[ref];result.notes.push(ref+': '+m.n+' auxiliars inclosos físicament dins l’envolupant dels guardamotors corresponents; es mantenen com a referència separada al material. '+a.source);
 }
 return result;
}
function dimensions(materials,entries,rows){
 const issues=[],items=[],overrides=new Map(),extras=[];
 for(const raw of rows??[]){
  const ref=String(raw.ref??'').trim();
  if(!ref){issues.push('Hi ha una fila manual sense nom o referència.');continue;}
  if(raw.type==='override'){
   const key=Object.keys(materials).find(k=>k.toUpperCase()===ref.toUpperCase());
   if(!key){issues.push('Referència manual no present a la llista: '+ref);continue;}
   if(overrides.has(key)){issues.push('Referència duplicada: '+ref);continue;}
   overrides.set(key,raw);
  }else if(raw.type==='extra'){const qty=num(raw.qty,1,1000);if(!Number.isInteger(qty)){issues.push('Quantitat incorrecta: '+ref);continue;}extras.push({ref,desc:'Material addicional',qty,raw});}
  else issues.push('Tipus de fila manual desconegut: '+ref);
 }
 for(const [ref,m] of Object.entries(materials))items.push({ref,desc:m.desc,qty:m.n,raw:overrides.get(ref)});
 items.push(...extras);
 for(const x of items){
  const found=x.desc==='Material addicional'?{}:(entries[x.ref]??{}),raw=x.raw??{}, manual=!!x.raw;
  const dim=k=>raw[k]!==''&&raw[k]!=null?num(raw[k],0.1,10000):num(found[k],0.1,10000);
  const zone=raw.zone&&raw.zone!=='auto'?raw.zone:found.zone;
  const mount=raw.mount&&raw.mount!=='auto'?raw.mount:found.mount;
  Object.assign(x,{w:dim('w'),h:dim('h'),d:dim('d'),zone,mount,lossW:raw.lossW!==''&&raw.lossW!=null?num(raw.lossW):num(found.lossW),source:found.source,manual,basis:found.basis??'',top:Math.max(found.top??0,num(raw.top)??0),bottom:Math.max(found.bottom??0,num(raw.bottom)??0),side:Math.max(found.side??0,num(raw.side)??0),front:Math.max(found.front??0,num(raw.front)??0)});
  x.valid=Number.isInteger(x.qty)&&x.qty>0&&x.qty<=1000&&x.w!==null&&x.h!==null&&x.d!==null&&zones.includes(zone)&&((zone==='door'&&mount==='door')||(zone!=='door'&&['din','plate'].includes(mount)));
  if(manual&&['top','bottom','side','front','lossW'].some(k=>raw[k]!==''&&raw[k]!=null&&num(raw[k])===null))issues.push('Dada manual no vàlida: '+x.ref);
 }
 return {items,issues,missing:items.filter(i=>!i.valid),known:items.filter(i=>i.valid)};
}
function blocks(items,c){
 const result=[],plcs=[];
 for(const i of items){
  if(i.zone==='plc'){plcs.push(i);continue;}
  for(let n=0;n<i.qty;n++)result.push({zone:i.zone,mount:i.mount,ref:i.ref,w:i.w+2*i.side,h:i.h+i.top+i.bottom,d:i.d+Math.max(i.front,c.front)});
 }
 if(plcs.length){ // Never split a CPU/local I/O group across rails
  const side=Math.max(...plcs.map(i=>i.side));
  result.push({zone:'plc',mount:'din',ref:plcs.map(i=>i.ref).join(' + '),w:plcs.reduce((s,i)=>s+i.w*i.qty,0)+2*side,h:Math.max(...plcs.map(i=>i.h))+Math.max(...plcs.map(i=>i.top))+Math.max(...plcs.map(i=>i.bottom)),d:Math.max(...plcs.map(i=>i.d+Math.max(i.front,c.front)))});
 }
 return result;
}
function shelves(blocks,width,gap){
 if(width<=0)return null;
 const rows=[];
 for(const b of [...blocks].sort((a,b)=>b.h-a.h||b.w-a.w)){
  if(b.w>width)return null;
  let row=rows.find(r=>r.used+gap+b.w<=width);
  if(!row){row={zone:b.zone,mount:b.mount,used:0,height:0,parts:[]};rows.push(row);}
  row.used+=b.w+(row.parts.length?gap:0);row.height=Math.max(row.height,b.h);row.parts.push(b);
 }
 return rows;
}
function fit(q,parts,c){
 const pw=num(q.plateWidthMm,1,10000),ph=num(q.plateHeightMm,1,10000),depth=num(q.installationDepthMm,1,10000);
 if(pw===null||ph===null||depth===null)return null;
 const channelW=pw-2*c.edge-2*c.sideDuct,reserved=Math.ceil(channelW*c.reserve/100),usable=channelW-reserved;
 if(usable<=0||ph<=2*c.edge)return null;
 const door=parts.filter(b=>b.zone==='door'),internal=parts.filter(b=>b.zone!=='door');
 const doorRows=door.length?shelves(door,num(q.doorClearWidthMm,1,10000)-2*c.doorGap,c.doorGap):[];
 if(!doorRows||doorRows.reduce((s,r)=>s+r.height,0)+Math.max(0,doorRows.length-1)*c.doorGap+2*c.doorGap>(door.length?num(q.doorClearHeightMm,1,10000):Infinity))return null;
 const doorDepth=door.length?Math.max(...door.map(b=>b.d)):0;
 const requiredDepth=Math.max(0,...internal.map(b=>b.d))+doorDepth;
 if(requiredDepth>depth)return null;
 let rows=[];
 for(const zone of zones.filter(z=>z!=='door'))for(const mount of ['plate','din']){
  const group=internal.filter(p=>p.zone===zone&&p.mount===mount);
  if(group.length){const rr=shelves(group,usable,c.gap);if(!rr)return null;rows.push(...rr);}
 }
 const usedHeight=rows.reduce((s,r)=>s+r.height,0)+c.rowDuct*(rows.length+1)+2*c.edge;
 if(usedHeight>ph)return null;
 let y=c.edge+c.rowDuct;
 for(const r of rows){r.x=c.edge+c.sideDuct;r.y=y;y+=r.height+c.rowDuct;}
 return {q,rows,doorRows,reserved,usable,channelW,usedHeight,requiredDepth,doorDepth,railMm:rows.filter(r=>r.mount==='din').length*channelW,ductMm:2*(ph-2*c.edge)+(rows.length+1)*channelW,freeHeight:ph-usedHeight};
}
function thermal(items,config){
 if(!config.thermal)return {enabled:false};
 const missing=items.filter(x=>x.lossW===null||!Number.isInteger(x.qty)||x.qty<=0).map(x=>x.ref);
 const known=items.filter(x=>x.lossW!==null&&Number.isInteger(x.qty)&&x.qty>0).reduce((s,x)=>s+x.qty*x.lossW,0);
 const total=config.lossMode==='total'?num(config.totalLoss):missing.length?null:known;
 const other=num(config.extraLoss),ambient=num(config.ambient,-40,70),target=num(config.target,-40,80),alt=num(config.altitude,0,3500);
 const watts=total===null||other===null?null:total+other;
 const delta=ambient===null||target===null?null:target-ambient;
 const complete=config.thermalConfirmed===true&&watts!==null&&delta!==null&&alt!==null;
 const factors=[[100,3.1],[250,3.2],[500,3.3],[750,3.4],[1000,3.5],[1500,3.8],[2000,4.1],[2500,4.4],[3000,4.8],[3500,5.2]];
 const factor=alt===null?null:factors.find(([h])=>alt<=h)[1];
 return {enabled:true,missing,known,watts,delta,complete,ventilation:config.ventilation===true,flow:complete&&delta>=5&&config.ventilation===true?Math.ceil(factor*watts/delta):null};
}
function choose(catalog,entries,materials,raw,upstreamPartial=false){
 const config={...defaults,...raw}, c={};
 for(const [k,min,max] of [['reserve',0,80],['edge',0,200],['sideDuct',0,300],['rowDuct',0,300],['gap',0,100],['front',0,300],['doorGap',0,200]]){c[k]=num(config[k],min,max);if(c[k]===null)return {error:'Revisa les distàncies i la reserva del quadre.'};}
 const d=dimensions(materials,entries,config.rows),t=thermal(d.items,config);
 if(d.known.reduce((n,i)=>n+i.qty,0)>3000)return {...d,thermal:t,error:'Massa components per a un únic quadre compacte.'};
 const parts=blocks(d.known,c);
 let candidates=[];
 if(config.mode==='manual')candidates=[{ref:null,model:'Armari existent',plateWidthMm:config.manualW,plateHeightMm:config.manualH,installationDepthMm:config.manualD,doorClearWidthMm:config.manualDoorW,doorClearHeightMm:config.manualDoorH}];
 else if(config.mode==='auto'&&['55','66'].includes(String(config.ip)))candidates=catalog.filter(q=>Number(q.ipRating.slice(2))>=Number(config.ip)).sort((a,b)=>a.widthMm*a.heightMm*a.depthMm-b.widthMm*b.heightMm*b.depthMm||a.widthMm*a.heightMm-b.widthMm*b.heightMm||a.depthMm-b.depthMm);
 const fits=parts.length?candidates.map(q=>fit(q,parts,c)).filter(Boolean):[];
 const complete=!d.missing.length&&!d.issues.length&&config.confirmed===true&&!upstreamPartial&&parts.length>0;
 return {...d,thermal:t,config:c,parts,selected:fits[0]??null,alternatives:fits.slice(1,4),complete,upstreamPartial,addToBOM:complete&&!!fits[0]?.q.ref};
}
return {choose,fit,thermal,dimensions,combineAuxiliaries,defaults,labels};
});
