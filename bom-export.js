(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AEEBOMExport=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// Simple, dependency-free OOXML writer: inline strings (not formula cells), numeric quantities,
// frozen headers, autofilters and uncompressed ZIP records. No remote service or private data transfer.
const xml=v=>String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function col(n){let s='';for(n++;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function sheet(rows,widths){
 const max=Math.max(1,...rows.map(r=>r.length)),area='A1:'+col(max-1)+Math.max(1,rows.length);
 const cols=Array.from({length:max},(_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(widths?.[i]??22)+'" customWidth="1"/>').join('');
 const cells=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{const a=' r="'+col(j)+(i+1)+'"'+(i===0?' s="1"':'');return typeof v==='number'&&Number.isFinite(v)?'<c'+a+'><v>'+v+'</v></c>':'<c'+a+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';}).join('')+'</row>').join('');
 return decl+'<worksheet xmlns="'+ns+'"><dimension ref="'+area+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+cells+'</sheetData>'+(rows.length>1?'<autoFilter ref="'+area+'"/>':'')+'</worksheet>';
}
const styles=decl+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF087E83"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0;});
function crc(b){let c=0xFFFFFFFF;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){
 const enc=new TextEncoder(),locals=[],centrals=[];let offset=0,centralSize=0;
 const bytes=(length,fields)=>{const b=new Uint8Array(length),v=new DataView(b.buffer);for(const [p,n,size] of fields)size===2?v.setUint16(p,n,true):v.setUint32(p,n,true);return b;};
 for(const [name,data] of Object.entries(files)){
  const n=enc.encode(name),b=enc.encode(data),c=crc(b),l=b.length;
  const local=bytes(30,[[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[12,33,2],[14,c,4],[18,l,4],[22,l,4],[26,n.length,2]]);
  const central=bytes(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[14,33,2],[16,c,4],[20,l,4],[24,l,4],[28,n.length,2],[42,offset,4]]);
  locals.push(local,n,b);centrals.push(central,n);offset+=local.length+n.length+b.length;centralSize+=central.length+n.length;
 }
 const count=Object.keys(files).length,end=bytes(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,centralSize,4],[16,offset,4]]);
 const out=new Uint8Array(offset+centralSize+22);let p=0;for(const a of [...locals,...centrals,end]){out.set(a,p);p+=a.length}return out;
}
function workbook(sheets){
 if(!sheets.length||sheets.length>32)throw Error('Nombre de fulls invàlid');
 const files={};
 files['[Content_Types].xml']=decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 files['_rels/.rels']=decl+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files['xl/workbook.xml']=decl+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']=decl+'<Relationships xmlns="'+pkg+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>';
 files['xl/styles.xml']=styles;sheets.forEach((s,i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(s.rows,s.widths));
 return zip(files);
}
return {workbook,sheet,xml};
});
