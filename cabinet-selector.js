(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEECabinet=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const num=(v,min=0,max=100000)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
const zones=['drive','power','plc','control','terminal','door'];
const labels={drive:'Variadors',power:'Potència',plc:'PLC i mòduls locals',control:'Maniobra i control',terminal:'Borns',door:'Porta',wall:'Envolupant'};
const columnLabels={power:'Potència · esquerra',control:'Maniobra · dreta',full:'Placa única',terminal:'Borns · inferior',door:'Porta'};
const defaults={mode:'auto',layout:'split',split:'auto',centralDuct:60,terminalReserve:100,ip:'55',reserve:20,edge:20,sideDuct:60,rowDuct:60,gap:10,front:30,doorGap:30,manualW:'',manualH:'',manualD:'',manualDoorW:'',manualDoorH:'',manualLeftW:'',manualRightW:'',confirmed:false,rows:[],thermal:false,ambient:'',target:'',altitude:'',lossMode:'components',totalLoss:'',extraLoss:'',thermalConfirmed:false,ventilation:false};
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
   if(materials[key].hostMounted){issues.push('Accessori muntat sobre born: no té dimensions independents: '+ref);continue;}
   if(overrides.has(key)){issues.push('Referència duplicada: '+ref);continue;}
   overrides.set(key,raw);
  }else if(raw.type==='extra'){if(Object.entries(materials).some(([k,v])=>k.toUpperCase()===ref.toUpperCase()&&(v.layoutTerminalKind||v.layoutGroup==='Relés d’interfície'))){issues.push('Material ja inclòs al selector: '+ref+'; no es duplica al croquis.');continue;}const qty=num(raw.qty,1,1000);if(!Number.isInteger(qty)){issues.push('Quantitat incorrecta: '+ref);continue;}extras.push({ref,desc:'Material addicional',qty,raw});}
  else issues.push('Tipus de fila manual desconegut: '+ref);
 }
 for(const [ref,m] of Object.entries(materials))if(!m.hostMounted)items.push({ref,desc:m.desc,qty:m.n,raw:overrides.get(ref),layoutGroup:m.layoutGroup,layoutZone:m.layoutZone,layoutTerminalKind:m.layoutTerminalKind,layoutUsages:m.layoutUsages??[]});
 items.push(...extras);
 for(const x of items){
  const found=x.desc==='Material addicional'?{}:(entries[x.ref]??{}),raw=x.raw??{}, manual=!!x.raw;
  const dim=k=>raw[k]!==''&&raw[k]!=null?num(raw[k],0.1,10000):num(found[k],0.1,10000);
  // Functional use wins over inconsistent catalogue zone for 24 V power supplies.
  // An explicit manual override remains the user's choice.
  const functionalZone=x.layoutGroup==='Fonts 24 V DC'||x.layoutGroup==='Distribució 24 V DC'?'control':x.layoutZone;
  const zone=raw.zone&&raw.zone!=='auto'?raw.zone:functionalZone??found.zone;
  const mount=raw.mount&&raw.mount!=='auto'?raw.mount:found.mount;
  Object.assign(x,{w:dim('w'),h:dim('h'),d:dim('d'),zone,mount,lossW:raw.lossW!==''&&raw.lossW!=null?num(raw.lossW):num(found.lossW),source:found.source,manual,basis:found.basis??'',top:Math.max(found.top??0,num(raw.top)??0),bottom:Math.max(found.bottom??0,num(raw.bottom)??0),side:Math.max(found.side??0,num(raw.side)??0),front:Math.max(found.front??0,num(raw.front)??0)});
  x.valid=Number.isInteger(x.qty)&&x.qty>0&&x.qty<=1000&&x.w!==null&&x.h!==null&&x.d!==null&&zones.includes(zone)&&((zone==='door'&&mount==='door')||(zone!=='door'&&['din','plate'].includes(mount)));
  if(manual&&['top','bottom','side','front','lossW'].some(k=>raw[k]!==''&&raw[k]!=null&&num(raw[k])===null))issues.push('Dada manual no vàlida: '+x.ref);
 }
 return {items,issues,missing:items.filter(i=>!i.valid),known:items.filter(i=>i.valid)};
}
function role(i){
 if(i.zone==='drive')return 'drive';
 if(i.zone==='plc')return 'plc';
 if(i.zone==='terminal')return 'terminal';
 if(i.zone==='door')return 'door';
 const g=i.layoutGroup??'',d=String(i.desc??'');
 if(i.zone==='power'){
  if(g==='Proteccions generals'||/Interruptor general|Seccionador general|Diferencial general/i.test(d))return 'incomer';
  if(g==='Proteccions de motor'||/Guardamotor|Protecció entrada|Protecció d’entrada/i.test(d))return 'motorProtection';
  if(g==='Contactors'||/Contactor/i.test(d))return 'contactor';
  if(g==='Arrencadors suaus')return 'starter';
  return 'power';
 }
 if(g==='Fonts 24 V DC'||/Font 24 V/i.test(d))return 'supply';
 if(g==='Distribució 24 V DC')return 'distribution';
 if(g==='Seguretat')return 'safety';
 if(g==='Xarxa')return 'network';
 if(g==='Ventilació')return 'ventilation';
 return 'control';
}
const roleLabels={incomer:'Entrada i proteccions generals',motorProtection:'Guardamotors i proteccions de motor',contactor:'Contactors',starter:'Arrencadors',power:'Potència auxiliar',drive:'Variadors',supply:'Fonts 24 V',distribution:'Distribució 24 V',plc:'PLC i mòduls locals',safety:'Seguretat',network:'Xarxa i comunicacions',ventilation:'Control de ventilació',control:'Maniobra i control',terminal:'Borns',door:'Porta'};
const leftRoles=['incomer','power','motorProtection','contactor','starter','drive'];
const rightRoles=['supply','distribution','plc','safety','network','control','ventilation'];
const isPower=b=>b.zone==='power'||b.zone==='drive';
function blocks(items,c){
 const result=[],plcs=[],terminalGroups=new Map();
 for(const i of items){
  if(i.zone==='plc'){plcs.push(i);continue;}
  if(i.zone==='terminal'&&i.mount==='din'&&['terminal','cover','clamp'].includes(i.layoutTerminalKind)&&i.layoutUsages?.length===i.qty&&i.layoutUsages.every(Boolean)){
   for(const usage of i.layoutUsages){if(!terminalGroups.has(usage))terminalGroups.set(usage,[]);terminalGroups.get(usage).push({...i,usage});}
   continue;
  }
  for(let n=0;n<i.qty;n++){
   const body={ref:i.ref,desc:i.desc,usage:i.layoutUsages?.[n]??'',w:i.w,h:i.h,d:i.d,x:i.side,y:i.top};
   result.push({zone:i.zone,role:role(i),mount:i.mount,ref:i.ref,usage:body.usage,w:i.w+2*i.side,h:i.h+i.top+i.bottom,d:i.d+Math.max(i.front,c.front),members:[body]});
  }
 }
 // Each declared homogeneous terminal group includes two end brackets and a cover only if required.
 // Keep it together as an indivisible rail block, with zero pitch gap between bodies.
 for(const [usage,group] of terminalGroups){
  const ends=group.filter(i=>i.layoutTerminalKind==='clamp'),centres=group.filter(i=>i.layoutTerminalKind==='terminal'),covers=group.filter(i=>i.layoutTerminalKind==='cover');
  const members=[],ordered=[...ends.slice(0,1),...centres,...covers,...ends.slice(1)];
  const side=Math.max(...group.map(i=>i.side)),top=Math.max(...group.map(i=>i.top)),bottom=Math.max(...group.map(i=>i.bottom));
  const h=Math.max(...group.map(i=>i.h));let x=side;
  for(const i of ordered){members.push({ref:i.ref,desc:i.desc,usage,w:i.w,h:i.h,d:i.d,x,y:top+(h-i.h)/2});x+=i.w;}
  result.push({zone:'terminal',role:'terminal',mount:'din',ref:usage,usage,w:x+side,h:h+top+bottom,d:Math.max(...group.map(i=>i.d+Math.max(i.front,c.front))),members});
 }
 if(plcs.length){ // Never split a CPU/local I/O group across rails.
  const side=Math.max(...plcs.map(i=>i.side)),top=Math.max(...plcs.map(i=>i.top)),members=[];let x=side;
  for(const i of plcs)for(let n=0;n<i.qty;n++){members.push({ref:i.ref,desc:i.desc,usage:i.layoutUsages?.[n]??'',w:i.w,h:i.h,d:i.d,x,y:top});x+=i.w}
  result.push({zone:'plc',role:'plc',mount:'din',ref:plcs.map(i=>i.ref).join(' + '),w:x+side,h:Math.max(...plcs.map(i=>i.h))+top+Math.max(...plcs.map(i=>i.bottom)),d:Math.max(...plcs.map(i=>i.d+Math.max(i.front,c.front))),members});
 }
 return result;
}
function shelves(blocks,width,gap,ordered=false){
 if(width<=0)return null;
 const rows=[],sorted=ordered?[...blocks].sort((a,b)=>String(a.usage??'').localeCompare(String(b.usage??''),undefined,{numeric:true})||String(a.ref).localeCompare(String(b.ref))):[...blocks].sort((a,b)=>b.h-a.h||b.w-a.w);
 for(const b of sorted){
  if(b.w>width+1e-8)return null;
  let row=ordered?rows.at(-1):rows.find(r=>r.used+gap+b.w<=width);
  if(row&&row.used+gap+b.w>width)row=null;
  if(!row){row={zone:b.zone,role:b.role??b.zone,mount:b.mount,used:0,height:0,parts:[]};rows.push(row);}
  row.used+=b.w+(row.parts.length?gap:0);row.height=Math.max(row.height,b.h);row.parts.push(b);row.roles=[...new Set([...(row.roles??[]),b.role??b.zone])];
 }
 return rows;
}
function reservedWidth(width,c){return Math.ceil(width*c.reserve/100);}
// A rail may hold adjacent compatible functional groups. Retain the full
// envelopes (including manufacturer clearances) and gap between each block.
// Never mix the power/control lanes, plate-mounted drives, the PLC block or
// terminal groups across rails. Motor protections/contactors remain separate
// groups for wiring and ordering; first combine only general and auxiliary AC
// protection rows on the left, then try motor DIN groups if height is insufficient. On the right, group DIN control rows
// without interrupting the contiguous PLC/IO block.
function compactAdjacent(rows,width,c){
 const n=rows.length,best=Array(n+1);best[n]={cost:0,count:0};
 const family=r=>rightRoles.includes(r.role)?'control':['incomer','power'].includes(r.role)?'power-aux':c.compactPower&&['motorProtection','contactor'].includes(r.role)?'motor-din':'';
 const compatible=r=>r.mount==='din'&&!!family(r);
 for(let i=n-1;i>=0;i--){
  let used=0,height=0,parts=[],roles=[];
  for(let j=i;j<n;j++){
   const r=rows[j];
   if(j>i&&(!compatible(rows[i])||!compatible(r)||family(r)!==family(rows[i])))break;
   used+=r.used+(j>i?c.gap:0);if(used>width+1e-8)break;
   height=Math.max(height,r.height);parts=[...parts,...r.parts];roles=[...new Set([...roles,...(r.roles??[r.role])])];
   const row={...rows[i],used,height,parts,roles};
   const next=best[j+1],cost=height+c.rowDuct+next.cost,count=1+next.count;
   if(!best[i]||cost<best[i].cost-1e-8||Math.abs(cost-best[i].cost)<1e-8&&count<best[i].count)
    best[i]={cost,count,row,next:j+1};
  }
 }
 const out=[];for(let i=0;i<n;){if(!best[i])return rows;out.push(best[i].row);i=best[i].next;}return out;
}
function rowGroups(parts,width,c,compact=false){
 const rows=[];
 const groups=compact?zones.filter(z=>!['door','terminal'].includes(z)):[...leftRoles,...rightRoles];
 for(const group of groups)for(const mount of ['din','plate']){
  const selected=parts.filter(b=>(compact?b.zone:b.role)===group&&b.mount===mount);
  if(selected.length){const rr=shelves(selected,width,c.gap,['motorProtection','contactor','starter','drive'].includes(group));if(!rr)return null;rows.push(...rr);}
 }
 return compact?rows:compactAdjacent(rows,width,c);
}
function rowBand(rows,duct){return rows.length?rows.reduce((s,r)=>s+r.height,0)+duct*(rows.length+1):0;}
function placeRows(rows,col,x,y,width,gap,duct){
 let at=y+duct;
 return rows.map((r,index)=>{
  let px=x;const parts=r.parts.map((b,i)=>{if(i)px+=gap;const q={...b,x:px,y:at+(r.height-b.h)/2};px+=b.w;return q;});
  const result={...r,parts,x,y:at,width,col,index:index+1};at+=r.height+duct;return result;
 });
}
function rect(x,y,w,h,kind){return w>0&&h>0?{x,y,w,h,kind}:null}
function fit(q,parts,c,diagnostic=null){
 c={...defaults,...c};
 const fail=message=>{if(diagnostic)diagnostic.message=message;return null;};
 const mm=n=>Math.ceil(n*10)/10;
 const brief=b=>b?.ref??'equip';
 const pw=num(q.plateWidthMm,1,10000),ph=num(q.plateHeightMm,1,10000),depth=num(q.installationDepthMm,1,10000);
 if(pw===null||ph===null||depth===null)return fail('Falten cotes útils de placa (amplada, alçada o profunditat).');
 if(ph<=2*c.edge)return fail('L’alçada útil no supera els dos marges superior i inferior.');
 const door=parts.filter(b=>b.zone==='door'),internal=parts.filter(b=>b.zone!=='door'),terminal=internal.filter(b=>b.zone==='terminal'),ordinary=internal.filter(b=>b.zone!=='terminal');
 const dw=num(q.doorClearWidthMm,1,10000),dh=num(q.doorClearHeightMm,1,10000);
 if(door.length&&(dw===null||dh===null))return fail('Falten l’amplada i/o l’alçada útils de la porta per situar '+door.map(brief).join(', ')+'. Introdueix les cotes de la fulla; no cal canviar l’armari sense comprovar-les.');
 const doorRowsRaw=door.length&&dw!==null&&dh!==null?shelves(door,dw-2*c.doorGap,c.doorGap):door.length?null:[];
 if(!doorRowsRaw){const b=[...door].sort((a,b)=>b.w-a.w)[0];return fail('Porta massa estreta per '+brief(b)+': necessita '+mm(b.w+2*c.doorGap)+' mm amb marges; disponibles '+dw+' mm.');}
 const requiredDoorH=doorRowsRaw.reduce((s,r)=>s+r.height,0)+Math.max(0,doorRowsRaw.length-1)*c.doorGap+2*c.doorGap;
 if(door.length&&requiredDoorH>dh)return fail('Alçada útil de la porta insuficient: '+mm(requiredDoorH)+' mm necessaris; disponibles '+dh+' mm.');
 const doorDepth=door.length?Math.max(...door.map(b=>b.d)):0;
 const requiredDepth=Math.max(0,...internal.map(b=>b.d))+doorDepth;
 if(requiredDepth>depth){const b=[...internal].sort((a,b)=>b.d-a.d)[0];return fail('Profunditat insuficient: '+mm(requiredDepth)+' mm requerits amb marges'+(b?' ('+brief(b)+')':'')+(doorDepth?' i equips de porta':'')+'; disponibles '+depth+' mm.');}
 let doorY=c.doorGap;
 const doorRows=doorRowsRaw.map((r,index)=>{let x=c.doorGap;const parts=r.parts.map((b,i)=>{if(i)x+=c.doorGap;const pos={...b,x,y:doorY+(r.height-b.h)/2};x+=b.w;return pos});const row={...r,x:c.doorGap,y:doorY,width:dw-2*c.doorGap,col:'door',index:index+1,parts};doorY+=r.height+c.doorGap;return row});
 const wantedSplit=q.panels?.length===2||c.layout==='split'&&ordinary.some(isPower)&&ordinary.some(b=>!isPower(b));
 const side=c.edge+c.sideDuct,usableWidth=pw-2*side,interiorH=ph-2*c.edge;
 if(usableWidth<=0)return fail('No queda amplada útil després dels marges i les canaletes laterals.');
 function lane(key,x,w,blocks,compact=false){
  if(w<=0)return null;
  const reserved=reservedWidth(w,c),usable=w-reserved,rows=rowGroups(blocks,usable,c,compact);
  return rows?{key,x,w,reserved,usable,rows,band:rowBand(rows,c.rowDuct)}:null;
 }
 function terminalLane(x,w,list,key='terminal'){
  const reserved=reservedWidth(w,c),usable=w-reserved;
  const rows=list.length?shelves(list,usable,c.gap,true):[];
  if(!rows)return null;
  const actual=rowBand(rows,c.rowDuct),band=Math.max(c.terminalReserve,actual);
  return {key,x,w,reserved,usable,rows,actual,band,y:ph-c.edge-band};
 }
 let bestHeight=Infinity;
 function heightMessage(){return Number.isFinite(bestHeight)?'Alçada insuficient en la millor distribució provada: '+mm(bestHeight)+' mm necessaris (amb files, canaletes, marges i borns); disponibles '+ph+' mm.':'No hi ha prou amplada per encabir les files amb la reserva declarada.';}
 function finalize(cols,terminals,central,panels,compact){
  const requiredH=2*c.edge+Math.max(0,...cols.map(col=>col.band+((terminals.find(t=>t.for===col.key)??terminals.find(t=>t.for==='all'))?.band??0)));
  bestHeight=Math.min(bestHeight,requiredH);
  const rows=[],ducts=[],reserves=[],borders=[];
  let freeHeight=Infinity,usedHeight=0,railMm=0,ductMm=0;
  const addD=(x,y,w,h,kind,col,position,rowIndex=null)=>{const d=rect(x,y,w,h,kind);if(d){ducts.push({...d,col,position,rowIndex});ductMm+=kind==='vertical'?h:w}}
  const addR=(x,y,w,h,kind)=>{const d=rect(x,y,w,h,kind);if(d)reserves.push(d)};
  for(const panel of panels){borders.push({x:panel.x,y:0,w:panel.w,h:ph});addD(panel.x+c.edge,c.edge,c.sideDuct,interiorH,'vertical','lateral','esquerra');addD(panel.x+panel.w-c.edge-c.sideDuct,c.edge,c.sideDuct,interiorH,'vertical','lateral','dreta')}
  for(const col of cols){
   const t=terminals.find(t=>t.for===col.key)??terminals.find(t=>t.for==='all');
   const terminalBand=t?.band??0,available=interiorH-terminalBand;
   if(col.band>available+1e-8)return null;
   freeHeight=Math.min(freeHeight,available-col.band);
   usedHeight=Math.max(usedHeight,2*c.edge+terminalBand+col.band);
   col.topFree=available-col.band;col.usedHeight=col.band;col.terminalBand=terminalBand;
   if(col.rows.length){
    const placed=placeRows(col.rows,col.key,col.x,c.edge,col.w,c.gap,c.rowDuct);rows.push(...placed);
    addD(col.x,c.edge,col.w,c.rowDuct,'horizontal',col.key,'superior',1);
    for(const r of placed){addD(col.x,r.y+r.height,col.w,c.rowDuct,'horizontal',col.key,'inferior',r.index);if(r.mount==='din')railMm+=col.w;}
   }
   addR(col.x+col.usable,c.edge,col.reserved,available,'lateral');
  }
  for(const t of terminals){
   if(t.band<=0)continue;
   if(t.y<c.edge)return null;
   const start=ph-c.edge-t.actual;
   if(t.rows.length){
    const placed=placeRows(t.rows,t.key,t.x,start,t.w,c.gap,c.rowDuct);rows.push(...placed);
    addD(t.x,start,t.w,c.rowDuct,'horizontal',t.key,'superior',1);
    for(const r of placed){addD(t.x,r.y+r.height,t.w,c.rowDuct,'horizontal',t.key,'inferior',r.index);if(r.mount==='din')railMm+=t.w}
   }
   if(t.band>t.actual)addR(t.x,t.y,t.w,t.band-t.actual,'terminal');
   if(t.actual)addR(t.x+t.usable,start,t.reserved,t.actual,'lateral');
  }
  if(central)addD(central.x,c.edge,central.w,Math.max(0,central.bottom-c.edge),'vertical','central','central');
  const reserved=cols.reduce((n,x)=>n+x.reserved,0),channelW=cols.reduce((n,x)=>n+x.w,0);
  return {q,rows,doorRows,reserved,usable:channelW-reserved,channelW,usedHeight,requiredDepth,doorDepth,railMm,ductMm,freeHeight:Number.isFinite(freeHeight)?freeHeight:0,columns:cols.map(({rows,...rest})=>rest),terminals:terminals.map(({rows,...rest})=>({...rest,count:rows.reduce((n,r)=>n+r.parts.reduce((k,b)=>k+(b.members?.length??1),0),0)})),ducts,reserves,panels:borders,layout:compact?'rows':wantedSplit?'split':'single',compactPower:c.compactPower===true};
 }
 if(q.panels?.length===2){
  const [a,b]=q.panels,laneW=a.w-2*side,rightW=b.w-2*side;
  const L=lane('power',a.x+side,laneW,ordinary.filter(isPower)),R=lane('control',b.x+side,rightW,ordinary.filter(x=>!isPower(x)));
  if(!L||!R){const key=!L?'potència (esquerra)':'maniobra (dreta)',bs=ordinary.filter(x=>!L?isPower(x):!isPower(x)),b=[...bs].sort((a,b)=>b.w-a.w)[0];return fail('Amplada insuficient a la placa de '+key+(b?' per '+brief(b)+' (cos i marges '+mm(b.w)+' mm)':'')+'. Revisa canals i reserva lateral.');}
  // A terminal rail cannot cross an enclosure boundary. Try distributing the
  // groups across both separate mounting plates based on free bottom space.
  const picked=[[],[]],columns=[L,R];
  for(const block of [...terminal].sort((a,b)=>b.w-a.w||b.h-a.h)){
   const choices=columns.flatMap((col,j)=>{if(block.w>col.usable)return [];const t=terminalLane(col.x,col.w,[...picked[j],block],col.key+'-terminal');return t&&t.band+col.band<=interiorH?[{j,t,free:interiorH-col.band-t.band}]:[]}).sort((a,b)=>b.free-a.free||a.j-b.j);
   if(!choices.length)return fail('La regleta '+brief(block)+' no cap a cap placa amb l’amplada i l’alçada inferior disponibles; cal conservar-la sencera.');picked[choices[0].j].push(block);
  }
  const terms=columns.map((col,j)=>{const t=terminalLane(col.x,col.w,picked[j],col.key+'-terminal');return t?{...t,for:col.key}:null});
  if(terms.some(t=>!t))return fail('No hi ha prou amplada per situar les regletes dins de les plaques.');
  return finalize(columns,terms,null,q.panels,false)??fail(heightMessage());
 }
 const t=terminalLane(side,usableWidth,terminal);
 if(!t){const b=[...terminal].sort((a,b)=>b.w-a.w)[0];return fail('La regleta '+brief(b)+' necessita '+mm(b?.w??0)+' mm (amb marges); no cap a l’amplada útil de '+(usableWidth-reservedWidth(usableWidth,c))+' mm.');}
 if(t.band>interiorH)return fail('Alçada insuficient per la zona inferior de borns: '+mm(t.band)+' mm necessaris; disponibles '+interiorH+' mm.');
 const terms=[{...t,for:'all'}],onePanel=[{x:0,w:pw}];
 if(!wantedSplit){
  const one=lane('full',side,usableWidth,ordinary,c.layout==='rows');if(!one){const b=[...ordinary].sort((a,b)=>b.w-a.w)[0];return fail('Amplada útil insuficient per '+brief(b)+': '+mm(b?.w??0)+' mm necessaris amb marges; disponibles '+(usableWidth-reservedWidth(usableWidth,c))+' mm.');}
  return finalize([one],terms,null,onePanel,c.layout==='rows')??fail(heightMessage());
 }
 const available=usableWidth-c.centralDuct;if(available<=0||c.centralDuct<=0)return fail('No queda amplada per a les dues zones i la canaleta central obligatòria.');
 const left=ordinary.filter(isPower),right=ordinary.filter(b=>!isPower(b));
 const minWidth=bs=>{const required=Math.max(1,...bs.map(b=>b.w));let width=Math.ceil(required/(1-c.reserve/100));while(width-reservedWidth(width,c)<required)width++;return width;};
 const lo=minWidth(left),hi=available-minWidth(right);if(lo>hi)return fail('Amplada insuficient per les zones separades: mínim geomètric '+mm(lo+minWidth(right)+c.centralDuct+2*side)+' mm amb reserva i canaletes; disponibles '+pw+' mm.');
 let widths;
 if(c.split==='auto'){
  const vals=[lo,hi,available/2];
  for(let i=0;i<=24;i++)vals.push(lo+(hi-lo)*i/24);
  widths=[...new Set(vals.map(v=>Math.max(lo,Math.min(hi,Math.round(v)))))];
 }else {
  const w=available*Number(c.split)/100;
  if(w+1e-8<lo||available-w+1e-8<minWidth(right)){const leftTooSmall=w<lo,b=[...(leftTooSmall?left:right)].sort((a,b)=>b.w-a.w)[0];return fail('Repartiment fix insuficient per '+brief(b)+' a '+(leftTooSmall?'potència':'maniobra')+'. Prova repartiment automàtic o canvia els percentatges.');}
  widths=[w];
 }
 const fits=[];
 for(const w of widths){
  const L=lane('power',side,w,left),R=lane('control',side+w+c.centralDuct,available-w,right);
  if(!L||!R)continue;
  const f=finalize([L,R],terms,{x:side+w,w:c.centralDuct,bottom:ph-c.edge-t.band},onePanel,false);
  if(f)fits.push(f);
 }
 return fits.sort((a,b)=>a.usedHeight-b.usedHeight||Math.abs(a.columns[0].w-available/2)-Math.abs(b.columns[0].w-available/2)||Math.abs(a.columns[0].usedHeight-a.columns[1].usedHeight)-Math.abs(b.columns[0].usedHeight-b.columns[1].usedHeight))[0]??fail(heightMessage());
}
// Produce one record per actual drawn DIN rail or duct rectangle. Coordinates are
// local to its mounting plate; the rail Y is its axis (not a drill position).
function cutList(f,partial=true){
 if(!f||!Array.isArray(f.panels)||!f.panels.length||!Array.isArray(f.rows)||!Array.isArray(f.ducts))return null;
 const eps=1e-7,finite=(...v)=>v.every(Number.isFinite),positive=(...v)=>finite(...v)&&v.every(n=>n>0);
 const zoneLabels={...columnLabels,lateral:'Laterals',central:'Separació potència / maniobra','power-terminal':'Borns · esquerra','control-terminal':'Borns · dreta'};
 const pieces=[];
 function panelFor(x,y,w,h){
  if(!finite(x,y,w,h)||w<=0||h<0)return null;
  const i=f.panels.findIndex(p=>positive(p.w,p.h)&&x>=p.x-eps&&x+w<=p.x+p.w+eps&&y>=p.y-eps&&y+h<=p.y+p.h+eps);
  return i<0?null:{plate:i+1,localX:x-f.panels[i].x,localY:y-f.panels[i].y};
 }
 function rowNo(col,index){const n=f.rows.findIndex(r=>r.col===col&&r.index===index);return n<0?null:n+1;}
 for(const [i,r] of f.rows.entries()){
  if(r.mount!=='din')continue;
  const axis=r.y+r.height/2,panel=panelFor(r.x,axis,r.width,0);if(!panel||!positive(r.width,r.height))return null;
  pieces.push({id:'R'+String(pieces.length+1).padStart(2,'0'),type:'rail',sourceIndex:i,plate:panel.plate,zone:zoneLabels[r.col]??r.col,position:'Fila '+(i+1),orientation:'Horitzontal',widthMm:null,lengthMm:r.width,x:panel.localX,y:panel.localY,globalX:r.x,globalY:axis,coordinate:'Eix del carril'});
 }
 for(const [i,d] of f.ducts.entries()){
  if(!['vertical','horizontal'].includes(d.kind)||!positive(d.w,d.h))return null;
  const panel=panelFor(d.x,d.y,d.w,d.h);if(!panel)return null;
  const vertical=d.kind==='vertical',n=rowNo(d.col,d.rowIndex);
  if(!vertical&&!n)return null;
  const position=vertical?(d.col==='central'?'Canaleta central':'Lateral '+d.position):(d.position==='superior'?'Sobre la fila ':'Sota la fila ')+n;
  pieces.push({id:'C'+String(i+1).padStart(2,'0'),type:'duct',sourceIndex:i,plate:panel.plate,zone:zoneLabels[d.col]??d.col,position,orientation:vertical?'Vertical':'Horitzontal',widthMm:vertical?d.w:d.h,lengthMm:vertical?d.h:d.w,x:panel.localX,y:panel.localY,globalX:d.x,globalY:d.y,coordinate:'Cantonada superior esquerra'});
 }
 const rail=pieces.filter(p=>p.type==='rail'),duct=pieces.filter(p=>p.type==='duct'),total=a=>a.reduce((n,p)=>n+p.lengthMm,0),railMm=total(rail),ductMm=total(duct);
 // Fail closed rather than show a cut schedule that disagrees with the sketch.
 if(!finite(f.railMm,f.ductMm)||Math.abs(railMm-f.railMm)>eps||Math.abs(ductMm-f.ductMm)>eps)return null;
 const groups=new Map();
 for(const p of pieces){
  const k=[p.type,p.widthMm,p.lengthMm].join('|'),g=groups.get(k)??{type:p.type,widthMm:p.widthMm,lengthMm:p.lengthMm,qty:0,ids:[]};g.qty++;g.ids.push(p.id);groups.set(k,g);
 }
 const grouped=[...groups.values()].sort((a,b)=>a.type===b.type?(a.widthMm??0)-(b.widthMm??0)||b.lengthMm-a.lengthMm:a.type==='rail'?-1:1);
 return {pieces,grouped,railMm,ductMm,railCount:rail.length,ductCount:duct.length,partial:partial===true,panels:f.panels.length,plateSizes:f.panels.map((p,i)=>({plate:i+1,widthMm:p.w,heightMm:p.h})),plateWidthMm:Number(f.q.plateWidthMm),plateHeightMm:Number(f.q.plateHeightMm),cabinet:f.q.model,reference:f.q.ref??''};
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
 for(const [k,min,max] of [['reserve',0,80],['centralDuct',0,300],['terminalReserve',0,1000],['edge',0,200],['sideDuct',0,300],['rowDuct',0,300],['gap',0,100],['front',0,300],['doorGap',0,200]]){c[k]=num(config[k],min,max);if(c[k]===null)return {error:'Revisa les distàncies i la reserva del quadre.'};}
 if(!['split','rows'].includes(config.layout)||!['auto','40','50','60','70'].includes(String(config.split)))return {error:'Revisa el tipus de distribució i repartiment de les zones.'};
 c.layout=config.layout;c.split=String(config.split);
 const d=dimensions(materials,entries,config.rows),t=thermal(d.items,config);
 if(d.known.reduce((n,i)=>n+i.qty,0)>3000)return {...d,thermal:t,error:'Massa components per a un únic quadre compacte.'};
 const parts=blocks(d.known,c);
 let candidates=[];
 if(config.mode==='manual')candidates=[{ref:null,model:'Armari existent',plateWidthMm:config.manualW,plateHeightMm:config.manualH,installationDepthMm:config.manualD,doorClearWidthMm:config.manualDoorW,doorClearHeightMm:config.manualDoorH}];
 else if(config.mode==='two-plates'){
  const left=num(config.manualLeftW,1,5000),right=num(config.manualRightW,1,5000);
  if(left===null||right===null)return {...d,thermal:t,error:'Declara les amplades útils de les dues plaques.'};
  candidates=[{ref:null,model:'Dos armaris / plaques existents',plateWidthMm:left+right,plateHeightMm:config.manualH,installationDepthMm:config.manualD,doorClearWidthMm:config.manualDoorW,doorClearHeightMm:config.manualDoorH,panels:[{x:0,w:left},{x:left,w:right}]}];
 }
 else if(config.mode==='auto'&&['55','66'].includes(String(config.ip)))candidates=catalog.filter(q=>Number(q.ipRating.slice(2))>=Number(config.ip)).sort((a,b)=>a.widthMm*a.heightMm*a.depthMm-b.widthMm*b.heightMm*b.depthMm||a.widthMm*a.heightMm-b.widthMm*b.heightMm||a.depthMm-b.depthMm);
 const attempts=parts.length?candidates.map(q=>{
  const diagnostic={};let result=fit(q,parts,c,diagnostic);
  // Only when a separated-row layout cannot fit, consider shared DIN rails
  // for motor protection and contactors, still on the same power side.
  // Never reduce any documented envelope, gap or reserve.
  if(!result&&c.layout==='split'&&/Alçada insuficient/.test(diagnostic.message??'')&&parts.some(b=>b.role==='motorProtection'&&b.mount==='din')&&parts.some(b=>b.role==='contactor'&&b.mount==='din'))
   result=fit(q,parts,{...c,compactPower:true},diagnostic);
  return {q,fit:result,reason:diagnostic.message};
 }):[];
 const fits=attempts.map(a=>a.fit).filter(Boolean);
 const last=attempts.at(-1),blocker=!parts.length?'No hi ha equips amb cotes i muntatge verificats per dibuixar la placa.':!candidates.length?'No hi ha envolupants del catàleg per aquest mode/IP.':last?.reason;
 const diagnostics=fits.length||!blocker?[]:[config.mode==='auto'&&last?.q?.model?'En el darrer armari de catàleg provat ('+last.q.model+'): '+blocker:blocker];
 const complete=!!fits[0]&&!d.missing.length&&!d.issues.length&&config.confirmed===true&&!upstreamPartial&&parts.length>0;
 return {...d,thermal:t,config:c,parts,selected:fits[0]??null,alternatives:fits.slice(1,4),diagnostics,complete,upstreamPartial,addToBOM:complete&&!!fits[0]?.q.ref};
}
return {choose,fit,cutList,thermal,dimensions,combineAuxiliaries,defaults,labels,columnLabels,roleLabels};
});
