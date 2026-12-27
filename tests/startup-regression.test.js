'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),inline=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function calculate()'))[1];
const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
const legacy={name:'Projecte de prova guardat',client:'Client de prova',number:'123',machine:'Test',notes:'No esborrar',motors:[{name:'M1',kw:'7.5',type:'G120C',plate:'14.3'}],io:{DI:'12',DO:'3',AI:'1',AO:'0'},amps:''};
function createApp(saved){
 const nodes=new Map(),storage=new Map([['aee_projects',JSON.stringify(saved)]]),writes=[];
 function parse(markup){
  for(const match of markup.matchAll(/<([\w-]+)\b([^>]*?)\bid="([^"]+)"([^>]*?)>/g)){
   const [,tag,pre,id,post]=match,attrs=pre+post;
   const node={tagName:tag.toUpperCase(),id,checked:/\bchecked\b/.test(attrs),disabled:false,hidden:/\bhidden\b/.test(attrs),value:attrs.match(/\bvalue="([^"]*)"/)?.[1]??'',textContent:'',classList:{toggle(){},add(){},remove(){}},dataset:{},style:{}};
   let content='';Object.defineProperty(node,'innerHTML',{get:()=>content,set:v=>{content=String(v);parse(content);}});
   nodes.set(id,node);
  }
  for(const m of markup.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)){const node=nodes.get(m[1]);const options=[...m[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)];const opt=options.find(o=>/\bselected\b/.test(o[1]))??options[0];if(node&&opt)node.value=opt[1].match(/\bvalue="([^"]*)"/)?.[1]??opt[2];}
 }
 parse(html.split('<script')[0]);
 const context={console,document:{getElementById:id=>nodes.get(id)??null,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{writes.push(k);storage.set(k,String(v));}},navigator:{},alert(){},fetch:async(url)=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,url.split('?')[0]),'utf8'))})};
 context.window=context;context.scrollTo=()=>{};vm.createContext(context);
 for(const script of scripts)vm.runInContext(fs.readFileSync(path.join(root,script),'utf8'),context,{filename:script});
 vm.runInContext(inline,context,{filename:'index.html'});
 return {context,nodes,writes,storage,run:s=>vm.runInContext(s,context)};
}
test('real HTML IDs: startup fully executes, old saved project visible, storage is not written',()=>{
 const app=createApp([legacy]);
 assert.match(app.nodes.get('recent').innerHTML,/Projecte de prova guardat/);
 assert.equal(app.nodes.get('home').hidden,false);assert.equal(app.nodes.get('cabIP').value,'55');
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
 app.run('openSaved(0)');assert.equal(app.nodes.get('name').value,legacy.name);
 assert.equal(app.nodes.get('notes').value,legacy.notes);assert.equal(app.nodes.get('cabEnabled').value,'no');
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
});
test('new cabinet settings save and reopen the same project without affecting others',()=>{
 const other={...legacy,name:'Un altre projecte'},app=createApp([legacy,other]);
 app.run('openSaved(0)');app.nodes.get('cabEnabled').value='yes';app.nodes.get('cabIP').value='66';app.nodes.get('cabReserve').value='25';
 app.run('save()');
 const data=JSON.parse(app.storage.get('aee_projects'));assert.equal(data.length,2);assert.equal(data[0].cabinetConfig.enabled,true);assert.equal(data[0].cabinetConfig.ip,'66');assert.equal(data[0].cabinetConfig.reserve,'25');assert.deepEqual(data[1],other);
 const restored=createApp(data);restored.run('openSaved(0)');assert.equal(restored.nodes.get('cabEnabled').value,'yes');assert.equal(restored.nodes.get('cabIP').value,'66');
});
test('catalog loads the expanded physical dimensions and does not change saved projects',async()=>{
 const app=createApp([legacy]);
 const [c,e]=await app.run('loadCabData()');
 assert.equal(c.length,28);assert.equal(Object.values(e).filter(x=>[x.w,x.h,x.d].every(n=>Number.isFinite(n)&&n>0)).length,2930);
 await app.run('loadCatalog()');
 assert.match(app.nodes.get('catalogCount').textContent,/2958 amb cotes/);
 app.nodes.get('catalogSearch').value='5SL6114-7';app.run('catalogReset()');
 assert.match(app.nodes.get('catalogVerified').innerHTML,/18 × 90 × 70 mm/);
 assert.equal(app.storage.get('aee_projects'),JSON.stringify([legacy]));assert.deepEqual(app.writes,[]);
});
