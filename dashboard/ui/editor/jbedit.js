/* JBEdit | MIT License */
(function(){
const commands={'Undo':'↶','Redo':'↷','Block':'','Bold':'𝐁','Italic':'𝐼','Underline':'U̲','StrikeThrough':'S̶','ForeColor':'Colour','RemoveFormat':'Clear','JustifyLeft':'Left','JustifyCenter':'Centre','JustifyRight':'Right','InsertUnorderedList':'• List','InsertOrderedList':'1. List','Outdent':'←','Indent':'→','Link':'Link','Unlink':'Unlink','Image':'Image','Media':'Media','Table':'Table','+ Row':'+ Row','− Row':'− Row','+ Column':'+ Column','− Column':'− Column','Delete table':'Delete table','InsertHorizontalRule':'Rule'};
const instances=new WeakMap();
const iconBase=new URL('icons/',document.currentScript?.src||document.baseURI);
window.JBEdit={init(id,config={}){
 const target=document.getElementById(id);
 if(!(target instanceof HTMLTextAreaElement))throw new Error('JBEdit requires a textarea ID');
 if(instances.has(target))return instances.get(target);
 const moved=['ForeColor','Indent','Outdent','Table','+ Row','− Row','+ Column','− Column','Delete table'];
 const available=Object.keys(commands).filter(k=>!moved.includes(k));
 function normalise(items){
  if(!Array.isArray(items))throw new TypeError('Expected an array of toolbar commands');
  return [...new Set(items.map(item=>{
   const key=Object.keys(commands).find(name=>name.toLowerCase()===String(item).toLowerCase());
   if(!key)throw new RangeError('Unknown toolbar command: '+item);
   return key;
  }))].filter(key=>available.includes(key));
 }
 let allowed=normalise(config.toolbar??available);
 let updateToolbar=()=>{};
 const frame=document.createElement('iframe');
 frame.title='JBEdit '+id;
 frame.style.cssText='display:block;width:100%;border:0';
 frame.style.height=(config.height||600)+'px';
 const previous=target.style.display;
 const form=target.form;
 const enabled={
  css:config.enableCss!==false && (!config.menu||config.menu.includes('css')),
  js:config.enableJs!==false && (!config.menu||config.menu.includes('js'))
 };
 const user={css:'',js:''};
 function splitLegacy(html,clear=false){
  const parts={css:[],js:[]};
  const clean=html.replace(/<(css|js)>([\s\S]*?)<\/\1>/gi,(_,kind,text)=>{
   parts[kind.toLowerCase()].push(text);
   return '';
  });
  for(const key of ['css','js']){
   if(clear)user[key]='';
   if(parts[key].length)user[key]=[user[key],...parts[key]].filter(Boolean).join('\n');
  }
  return clean;
 }
 target.value=splitLegacy(target.value);
 const reset=event=>setTimeout(()=>{
  if(event.defaultPrevented||!instances.has(target))return;
  target.value=splitLegacy(target.value,true);
  for(const key of ['css','js']){
   if(attached[key]?.form===form&&attached[key].value)user[key]=attached[key].value;
   assigned[key]=false;
  }
  api.reload();
 },0);
 const focus=()=>frame.contentDocument.querySelector('#source:not([hidden]),#paper:not([hidden])')?.focus();
 const invalid=e=>{e.preventDefault();focus();frame.contentDocument.getElementById('status').textContent=target.validationMessage};
 const api={frame,getUserCss:()=>user.css,getUserJs:()=>user.js,getContent:()=>target.value,setContent(html){target.value=html;api.reload()},reload(){},destroy(){
 frame.remove();target.style.display=previous;instances.delete(target);
 form?.removeEventListener('reset',reset);target.removeEventListener('invalid',invalid)
 }};
let updateUserField=()=>{};
const attached={},assigned={};
function syncField(key,notify=true){
 const field=attached[key];
 if(!field||field.value===user[key])return;
 field.value=user[key];
 if(notify){
  field.dispatchEvent(new Event('input',{bubbles:true}));
  field.dispatchEvent(new Event('change',{bubbles:true}));
 }
}
function attachField(key,id){
 const field=document.getElementById(id);
 if(!(field instanceof HTMLTextAreaElement||field instanceof HTMLInputElement&&field.type==='hidden'))
  throw TypeError('Expected the ID of a textarea or hidden input');
 if(field===target||field===attached[key==='css'?'js':'css'])
  throw Error('Use separate fields for HTML, CSS and JavaScript');
 attached[key]=field;
 if(!assigned[key]&&!user[key]&&field.value){
  user[key]=field.value;
  updateUserField(key);
 }
 syncField(key,false);
 return api;
}
api.attachUserCss=id=>attachField('css',id);
api.attachUserJs=id=>attachField('js',id);
function setUserField(key,value){
 if(value!=null&&typeof value!=='string')throw TypeError('Expected a string or null');
 assigned[key]=true;
 user[key]=value??'';
 updateUserField(key);
 syncField(key);
 return api;
}
api.setUserCss=value=>setUserField('css',value);
api.setUserJs=value=>setUserField('js',value);
let theme='auto',accents=['#551177','#551177'],updateTheme=()=>{};
api.setTheme=(value='auto')=>{
 if(value==='system')value='auto';
 if(!['auto','dark','light'].includes(value))throw TypeError('Expected auto, dark or light');
 theme=value;
 updateTheme();
 return api;
};
function normaliseAccent(value){
 if(typeof value!=='string'||!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value))
  throw TypeError('Expected a hex colour such as #517 or #551177');
 return value.length===4?'#'+Array.from(value.slice(1),x=>x+x).join(''):value;
}
api.setAccentColour=(light='#517',dark=light)=>{
 accents=[normaliseAccent(light),normaliseAccent(dark)];
 updateTheme();
 return api;
};
api.setAccent=api.setAccentColour;
const palettes={light:{},dark:{}};
const colourKeys=['Background','Foreground','Separator','ToolbarBackground','ContentBackground','ContentForeground','CodeBackground','CodeForeground','HoverBackground','HoverForeground'];
for(const mode of ['dark','light']){
 for(const key of colourKeys){
  api[mode+key]=value=>{
   if(value==null)delete palettes[mode][key];
   else{
    if(typeof value!=='string'||!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value))
     throw TypeError('Expected a hex colour such as #517 or #551177');
    palettes[mode][key]=value;
   }
   updateTheme();
   return api;
  };
 }
}
function paletteRules(p,content){
 const rule=(selector,property,value)=>value?selector+'{'+property+':'+value+'}':'';
 if(content)return rule('body','background',p.ContentBackground||p.Background)+
  rule('body,h1,h2,h3','color',p.ContentForeground||p.Foreground)+
  rule('td,th','border-color',p.Separator);
 const hover='button:hover,button.active,button[aria-pressed=true],#choices label:hover,.popup button:hover,.popup button:focus-visible,#menus button[aria-expanded=true],.popup button[aria-expanded=true]';
 return rule('.editorShell,header,nav,footer,dialog,button,select,input,iframe,.popup','background-color',p.Background)+
  rule('header,nav,footer,header button,nav button,footer button,header input,nav select','background-color',p.ToolbarBackground)+
  rule('body,header,nav,footer,dialog,button,select,input,small,.popup','color',p.Foreground)+
  rule('.editorShell,header,nav,footer,input,select,iframe,textarea,.popup,button:not(nav button,.popup button),.popup[aria-label] button:nth-child(n)','border-color',p.Separator)+
  rule('textarea','background-color',p.CodeBackground||p.Background)+
  rule('textarea','color',p.CodeForeground||p.Foreground)+
  rule(hover,'background-color',p.HoverBackground)+rule(hover,'color',p.HoverForeground);
}
function themed(rules,content=false){
 const light=paletteRules(palettes.light,content),dark=paletteRules(palettes.dark,content);
 rules+=theme==='auto'?'@media(prefers-color-scheme:light){'+light+'}@media(prefers-color-scheme:dark){'+dark+'}':theme==='dark'?dark:light;

 function variables(accent){
 const channels=accent.slice(1).match(/../g).map(hex=>{
  const n=parseInt(hex,16)/255;
  return n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4;
 });
 const [r,g,b]=channels;
 const bright=0.2126*r+0.7152*g+0.0722*b>0.179;
 const ink=bright?'color-mix(in srgb,'+accent+',black 58%)':accent;
 return ':root{color-scheme:'+(theme==='auto'?'light dark':theme)+';--accent:'+accent+
  ';--onAccent:'+(bright?'black':'white')+';--ink:'+ink+';--focus:color-mix(in srgb,'+accent+',white 34%)}';
 }
 const vars=theme==='auto'?variables(accents[0])+'@media(prefers-color-scheme:dark){'+variables(accents[1])+'}':variables(accents[theme==='dark'?1:0]);
 return vars+(theme==='auto'?rules:rules.replaceAll('@media(prefers-color-scheme:dark)',theme==='dark'?'@media all':'@media not all'));
}
function contentLinks(value){
 const list=Array.isArray(value)?value:value?[value]:[];
 return list.map(path=>{
  const url=new URL(path,target.baseURI);
  if(url.protocol!=='https:' && !(location.protocol==='file:' && url.protocol==='file:') &&
     !(location.protocol==='http:' && url.origin===location.origin))
    throw new TypeError('Use HTTPS or a local stylesheet');
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href=url.href;
  return link;
 });
}
api.setToolbar=items=>{
 allowed=normalise(items);
 updateToolbar();
 return api;
};
const endpoints={};
function enabledCommand(key){
 if(key==='Image')return !!endpoints.image;
 if(key==='Media')return !!endpoints.media;
 return true;
}
function toolbarItems(){return allowed.filter(enabledCommand)}
function setEndpoint(kind,path){
 if(path==null||typeof path==='string'&&!path.trim()){
  delete endpoints[kind];
  updateToolbar();
  return api;
 }
 if(typeof path!=='string'||!path.trim())throw TypeError('Expected an upload URL');
 const url=new URL(path,target.baseURI);
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&url.origin===location.origin))
  throw TypeError('Use HTTPS or a same-origin HTTP endpoint');
 endpoints[kind]=url.href;
 updateToolbar();
 return api;
}
api.setImageUploadURL=path=>setEndpoint('image',path);
api.setMediaUploadURL=path=>setEndpoint('media',path);
let sheets=[];
let updateStyles=()=>{};
api.setContentCSS=value=>{
 const next=contentLinks(value);
 sheets.forEach(link=>link.remove());
 sheets=next;
 updateStyles();
 return api;
};
 let showTitle=false,title='';
 api.getTitle=()=>title;
 api.setTitle=value=>{
  title=String(value??'');
  const field=frame.contentDocument?.getElementById('title');
  if(field)field.value=title;
  return api;
 };
 api.addTitleBox=()=>{
  showTitle=true;
  const field=frame.contentDocument?.getElementById('title');
  if(field)field.hidden=false;
  return api;
 };
 api.ready=new Promise(resolve=>{
 frame.onload=()=>{frame.onload=null;mount(frame.contentWindow,target,config,api,resolve)};
 frame.srcdoc=`<!doctype html><html lang=en-GB><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>JBEdit — HTML editor</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#222b35;font:14px system-ui}header,nav,footer,.row{display:flex;align-items:center;gap:8px}header,nav,footer{background:white;padding:12px 3%;border-bottom:1px solid #dde2e6;flex-wrap:wrap}header strong{font: bold 26px Georgia;letter-spacing:-1px;margin-right:14px}header strong img{vertical-align:middle;object-fit:contain;margin-right:9px;position:relative;top:-2px}button,select,input{font:inherit;color:inherit;background:white;border:1px solid #d9dfe4;border-radius:7px;padding:8px 12px}button,select{cursor:pointer}button:hover,button.active,button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 12%,white);color:var(--ink)}button.primary{background:var(--accent);color:var(--onAccent);border-color:transparent}#title{border:0;width:175px;font-weight:550}small,footer{color:#66717e;font-size:12px}.push{margin-left:auto}nav{gap:3px;padding-block:8px}nav button{border-color:transparent;min-width:34px;padding:6px}nav i{height:21px;border-left:1px solid #ddd;margin:0 5px}.editorShell{height:100dvh;display:flex;flex-direction:column;overflow:auto;background:#eef1f4;border:1px solid #dbe2e5;border-radius:10px}main{display:flex;gap:1px;flex:1;min-height:120px;background:#8999a566}iframe,textarea{border:0;background:white;flex:1 1 0;min-width:0;min-height:0}textarea{background:#182532;color:#f2f3fa;font:15px/1.65 monospace;padding:24px;tab-size:2;resize:none}dialog{border:none;border-radius:14px;width:min(500px,95vw);color:inherit;padding:24px}dialog::backdrop{background:#10213166}h2{margin-top:0}label{display:block;margin:9px 0}#choices{columns:2;max-height:54vh;overflow:auto;column-fill:balance}footer{border-top:1px solid #ddd}#tableTools{display:flex;flex-wrap:wrap;gap:4px}[hidden]{display:none!important}@media(max-width:700px){main{flex-direction:column}button,select{padding:5px}header,nav{padding:5px}#status{display:none}}
#choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:4px}#choices label{margin:0;padding:6px;border-radius:5px}#choices label:hover{background:color-mix(in srgb,var(--accent) 8%,white)}input{accent-color:var(--accent)}.icons [data-icon]{font-size:0;position:relative;height:34px}.icons [data-icon]:before{content:attr(data-icon);font:16px/1 JBIcons;display:inline-block}.icons [data-command=Unlink]:after{content:'';position:absolute;left:16px;top:5px;height:21px;border-left:2px solid currentColor;box-shadow:1px 0 white;transform:rotate(-45deg)}@media(prefers-color-scheme:dark){:root{color-scheme:dark}body{color:#e4ebef}.editorShell{background:#11171d;border-color:#394854}header,nav,footer,dialog,button,select,input,iframe{background:#202932;color:#e4ebef;border-color:#3a4852}button:hover,button.active,button[aria-pressed=true],#choices label:hover{color:var(--onAccent);background:var(--accent)}button.primary{background:var(--accent)}small,footer{color:#bccbd4}textarea{background:#101820;border-color:#394854}dialog::backdrop{background:#0009}}footer{gap:4px}footer button{padding:7px 9px}#blocks{padding-block:5px}#blocks button{padding:5px 10px;font-size:13px}#blocks button[data-tag^=h]{font-weight:600}#blocks button[data-tag=blockquote]{font-style:italic}#blocks button[data-tag=pre]{font-family:monospace}#menus{border:0;padding:0;gap:1px}#menus button{padding:7px 10px}#menus button[aria-expanded=true],.popup button[aria-expanded=true]{background:color-mix(in srgb,var(--accent) 24%,transparent)}#menus button:disabled{opacity:.45;cursor:default}.popup{position:fixed;z-index:10;background:white;padding:5px;width:min(210px,96vw);border:1px solid #d9dfe4;border-radius:10px;box-shadow:0 8px 28px #09162530;max-height:calc(100vh - 8px);overflow:auto}.popup button{background:transparent;border:0;text-align:left;display:flex;justify-content:space-between;width:100%;padding:8px 11px}.popup button:hover,.popup button:focus-visible{background:color-mix(in srgb,var(--accent) 24%,transparent);color:inherit}.popup span{font-size:12px;opacity:.7}.popup[aria-label=Edit] button:nth-child(3),.popup[aria-label=File] button:last-child,.popup[aria-label=Format] button:nth-child(5),.popup[aria-label=Table] button:last-child{border-top:1px solid #8999a544;border-radius:0;margin-top:3px}@media(prefers-color-scheme:dark){.popup{background:#232e38;border-color:#435361}}.modal{width:min(390px,94vw);max-height:94vh;box-shadow:0 16px 55px #0004}.modal h2{font-size:20px;margin:0 0 16px}.modal p{line-height:1.55;overflow-wrap:anywhere}.fields,.actions{display:flex;gap:14px}.fields label{flex:1;min-width:0;margin:0;font-weight:500}.fields input{display:block;width:100%;margin-top:7px;height:40px}.fields input:focus{outline:2px solid var(--focus);outline-offset:1px}.actions{justify-content:flex-end;margin-top:22px;gap:8px}.actions button{min-width:78px}</style>
<div class="editorShell"><header><strong><img src="https://www.jamiebalfour.scot/assets/images/Favicon.png" width="32" height="32" alt="">JBEdit</strong><input hidden id=title aria-label="Document name" placeholder="Untitled"><nav id=menus aria-label="Editor menus"></nav><small class=push id=status></small></header>
<nav id=bar></nav><nav id=blocks aria-label="Block formatting" hidden></nav>
<main><iframe title="Visual editor" id=paper sandbox="allow-same-origin"></iframe><textarea id=source spellcheck=false aria-label="HTML source" hidden></textarea>${enabled.css ? "<textarea id=cssSource aria-label=\"CSS source\" spellcheck=false hidden></textarea>" : ''}${enabled.js ? "<textarea id=jsSource aria-label=\"JavaScript source\" spellcheck=false hidden></textarea>" : ''}<iframe title="Live preview" sandbox id=preview hidden></iframe></main>
<footer><button id=visual class=active>Write</button><button id=code>&lt;/&gt; Code</button>${enabled.css ? "<button id=css>CSS</button>" : ''}${enabled.js ? "<button id=js>JS</button>" : ''}<button id=live class=push>Live preview</button><span id=count></span></footer></div>
<dialog id=options><h2>Customise toolbar</h2><div id=choices></div><p class=row><button id=reset>Show all</button><button id=done class="primary push">Done</button></p></dialog>
<input hidden type=file id=file>
`;
 target.after(frame);
 });
 target.style.display='none';
 form?.addEventListener('reset',reset);target.addEventListener('invalid',invalid);
 instances.set(target,api);
 return api
function mount(win,target,config,api,resolve){
'use strict';
const document=win.document;
const $=id=>document.getElementById(id), paper=$('paper'),src=$('source'),pv=$('preview'),titleField=$('title');
titleField.hidden=!showTitle;
titleField.value=title;
titleField.oninput=()=>{title=titleField.value};
const policy=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' 'self' https: ${location.protocol==='file:'?'file:':location.origin}; font-src 'self' https: data:; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; form-action 'none'; base-uri 'none'">`;
const contentRules='body{box-sizing:border-box;min-height:100vh;margin:0;padding:clamp(12px,2vw,24px);font:17px/1.7 system-ui;color:#273241;overflow-wrap:anywhere;outline:none}h1,h2,h3{font-family:Georgia;line-height:1.14;color:#282032}h1{font-size:2.55em;margin-top:0}blockquote{border-left:3px solid var(--accent);padding-left:20px;color:var(--ink);font:italic 1.25em/1.5 Georgia}img,video,audio{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #abbac4;padding:8px}pre{white-space:pre-wrap;background:#eef2f5;padding:14px}a{color:var(--ink)}@media(prefers-color-scheme:dark){:root{color-scheme:dark}body{background:#192129;color:#e3e9ed}h1,h2,h3{color:#f2f6f8}blockquote,a{color:color-mix(in srgb,var(--accent),white 68%)}pre{background:#28343d}}';
function applyStyles(){
 for(const link of sheets){
  link.onerror=()=>console.warn('JBEdit could not load',link.href);
  doc.head.append(link);
 }
 updateUserStyle();
}
updateStyles=()=>{
 if(doc)applyStyles();
 if(!pv.hidden)flush();
};
const preferenceKey='JBEdit.toolbar.v1.'+target.id;
function readHidden(){
 if(config.menu&&!config.menu.includes('settings'))return [];
 try{
  const saved=JSON.parse(window.localStorage.getItem(preferenceKey));
  if(Array.isArray(saved))return available.filter(key=>saved.includes(key));
 }catch{/* Storage may be unavailable or contain invalid JSON. */}
 return [];
}
let doc,mode='',hidden=readHidden(),timer;
const chromeStyle=document.querySelector('style');
const chromeRules=chromeStyle.textContent;
updateTheme=()=>{
 chromeStyle.textContent=themed(chromeRules);
 if(doc)doc.getElementById('jbBase').textContent=themed(contentRules,true);
 if(!pv.hidden)flush();
};
updateTheme();
function baseStyle(){return '<style id="jbBase">'+themed(contentRules,true)+'</style>'}
const panes={code:src};
for(const key of ['css','js'])if(enabled[key])panes[key]=$(key+'Source');
let userStyle;
function updateUserStyle(){
 if(!enabled.css||!doc)return;
 if(!userStyle)userStyle=doc.createElement('style');
 userStyle.textContent=user.css;
 if(doc.head.lastElementChild!==userStyle)doc.head.append(userStyle);
}
updateUserField=key=>{
 if(!enabled[key])return;
 panes[key].value=user[key];
 if(key==='css'){
  updateUserStyle();
  if(!pv.hidden)flush();
 }
};
function readFields(){
 src.value=target.value=splitLegacy(target.value);
 for(const key of ['css','js']){
  if(enabled[key])panes[key].value=user[key];
  syncField(key,false);
 }
 updateUserStyle();
}
readFields();
let renderedSource;
function render(){
 if(!doc||src.value===renderedSource)return;
 colourUndo.length=colourRedo.length=0;
 doc.body.innerHTML=src.value;
 renderedSource=src.value;
}
function sync(){
 if(!mode){
  let body=doc.body;
  if(body.querySelector('font[color]')){
   body=body.cloneNode(true);
   for(const font of body.querySelectorAll('font[color]')){
    const span=doc.createElement('span');
    for(const attr of font.attributes){
     if(attr.name!=='color')span.setAttribute(attr.name,attr.value);
    }
    if(!span.style.color)span.style.color=font.getAttribute('color');
    span.append(...font.childNodes);
    font.replaceWith(span);
   }
  }
  renderedSource=src.value=body.innerHTML;
 }
 refresh()
}
function refresh(){
 if(target.value!==src.value){
 target.value=src.value;
 target.dispatchEvent(new Event('input',{bubbles:true}));
 target.dispatchEvent(new Event('change',{bubbles:true}));
 }
 clearTimeout(timer);timer=setTimeout(flush,220);
 $('status').textContent=''
}
function flush(){
 const html=src.value;
 if(!pv.hidden){
  const css=(enabled.css?user.css:'').replace(/<\/style/gi,'<\\/style');
  pv.srcdoc='<!doctype html><html lang=en-GB>'+policy+baseStyle()+sheets.map(link=>link.outerHTML).join('')+'<style>'+css+'</style><body>'+html;
 }
 $('count').textContent=(html.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').match(/\S+/g)||[]).length+' words';
 $('status').textContent='';
}
function switchMode(next){
 if(mode===next)return;
 mode=next;
 paper.hidden=!!mode;
 for(const [id,pane] of Object.entries(panes))pane.hidden=id!==mode;
 for(const id of ['visual',...Object.keys(panes)]){
  const active=id===(mode||'visual');
  $(id).classList.toggle('active',active);
  $(id).setAttribute('aria-pressed',String(active));
 }
 if(!mode)render();
 toolbar();
 (panes[mode]||doc.body).focus();
}
$('visual').onclick=()=>switchMode('');
for(const [id,pane] of Object.entries(panes)){
 $(id).onclick=()=>switchMode(id);
 pane.oninput=()=>{
  if(id!=='code'){assigned[id]=true;user[id]=pane.value;syncField(id)}
  if(id==='css')updateUserStyle();
  if(id==='code')render();
  refresh();
 };
 pane.onkeydown=e=>{
  if(e.key!=='Tab'||e.shiftKey)return;
  e.preventDefault();
  pane.setRangeText('  ',pane.selectionStart,pane.selectionEnd,'end');
  pane.oninput();
 };
}
$('live').onclick=()=>{pv.hidden=!pv.hidden;$('live').classList.toggle('active',!pv.hidden);flush()};
function modal(title,fields=[],action='OK',message=''){
 closeMenus();
 const selection=doc.getSelection();
 const range=!mode&&selection.rangeCount?selection.getRangeAt(0).cloneRange():null;
 const dialog=document.createElement('dialog');
 dialog.className='modal';
 dialog.setAttribute('aria-labelledby','modal-heading');
 dialog.innerHTML='<form><h2 id="modal-heading"></h2><p id="description"></p><div class="fields"></div><div class="actions"><button type="button">Cancel</button><button class="primary" type="submit"></button></div></form>';
 const form=dialog.querySelector('form');
 form.querySelector('h2').textContent=title;
 const description=form.querySelector('p');
 description.textContent=message;
 description.hidden=!message;
 if(message)dialog.setAttribute('aria-describedby','description');
 const inputs=fields.map(([label,value,type='text'])=>{
  const wrapper=document.createElement('label');
  const input=document.createElement('input');
  input.type=type;
  input.value=value;
  if(type==='number')Object.assign(input,{min:'1',max:'50',step:'1',required:true});
  if(label==='Link URL'){
   input.required=true;
   input.pattern='(?:https?://|mailto:|tel:|#|/).+|/';
   input.title='Enter a web address, email link, telephone link, anchor or site path.';
  }
  wrapper.append(label,input);
  form.querySelector('.fields').append(wrapper);
  return input;
 });
 const cancel=form.querySelector('button');
 cancel.hidden=!fields.length&&action==='OK';
 cancel.onclick=()=>dialog.close();
 form.querySelector('.primary').textContent=action;
 document.body.append(dialog);
 return new Promise(resolve=>{
  let result=null;
  form.onsubmit=e=>{
   e.preventDefault();
   result=inputs.map(input=>input.value);
   dialog.close();
   finish();
  };
  dialog.onclose=finish;
  function finish(){
   dialog.onclose=null;
   dialog.remove();
   focusEditor();
   if(range&&range.startContainer.isConnected){
    selection.removeAllRanges();selection.addRange(range);
   }
   resolve(result);
  };
  dialog.showModal();
  if(inputs.length){inputs[0].focus();if(inputs[0].type!=='color')inputs[0].select()}
 });
}
function notice(message){return modal('JBEdit',[],'OK',message)}
function exec(name,value){doc.body.focus();if(colourHistory(name))return;doc.execCommand(name,false,value);sync()}
function pick(accept,callback){
 const f=$('file');f.value='';f.accept=accept;f.onchange=()=>{if(f.files[0])return callback(f.files[0])};f.click()
}
async function upload(file,kind,url){
 const form=new FormData();
 form.append('file',file);
 form.append('type',kind);
 const response=await fetch(url,{method:'POST',body:form,credentials:'same-origin',
  headers:{'X-JBEdit-Upload':'1'},redirect:'error'});
 if([401,403].includes(response.status))throw Error('Sign in with upload permission and try again.');
 const data=await response.json().catch(()=>null);
 if(!response.ok||data?.success!==true||typeof data.url!=='string'||!data.url.trim())
  throw Error(data?.error||'Upload failed. Check the file and your upload settings.');
 const result=new URL(data.url,response.url);
 if(result.protocol!=='https:'&&!(result.protocol==='http:'&&result.origin===location.origin))
  throw Error('Unsupported file URL.');
 return result.origin===location.origin&&!result.pathname.startsWith('//')?result.pathname+result.search+result.hash:result.href;
}
function media(image){
 const selection=doc.getSelection();
 const range=selection.rangeCount?selection.getRangeAt(0).cloneRange():null;
 const kind=image?'image':'media';
 const url=endpoints[kind];
 if(!url)return;
 pick(image?'image/*':'video/*,audio/*',async file=>{
 if(!(image?/^image\/(png|jpeg|webp|gif|avif)$/:/^(audio|video)\//).test(file.type))return notice('Choose a supported media file.');
 const alt=image?(await modal('Insert image',[['Image description','']],'Insert image'))?.[0]??null:'';
 if(alt===null||endpoints[kind]!==url)return;
 try{
 const el=doc.createElement(image?'img':file.type.split('/')[0]);
 $('status').textContent='Uploading…';
 el.setAttribute('src',await upload(file,kind,url));
 if(endpoints[kind]!==url)return;
 if(image)el.alt=alt;else el.controls=true;
 if(!frame.isConnected||mode||!doc.body.isContentEditable)return;
 if(range){selection.removeAllRanges();selection.addRange(range)}
 exec('insertHTML',el.outerHTML+'<p><br></p>');
 }catch(error){notice(error.message)}
 finally{$('status').textContent=''}
 })
}
async function table(action){
 if(action==='Table'){
  const size=await modal('Insert table',[['Rows','3','number'],['Columns','3','number']],'Insert table');
  if(!size)return;
  const [rows,columns]=size.map(Number);
  return exec('insertHTML','<table><tbody>'+('<tr>'+'<td><br></td>'.repeat(columns)+'</tr>').repeat(rows)+'</tbody></table><p><br></p>')
 }
 let n=doc.getSelection().anchorNode;
 const cell=(n?.nodeType===1?n:n?.parentElement)?.closest('td,th');
 if(!cell)return notice('Place the cursor inside a table cell.');
 const row=cell.parentElement,t=row.closest('table'),i=cell.cellIndex;
 if(action==='Delete table'||action==='− Row'&&t.rows.length===1||action==='− Column'&&row.cells.length===1)t.remove();
 else if(action==='− Row')row.remove();
 else if(action==='+ Row'){let r=t.insertRow(row.rowIndex+1);for(const c of row.cells)r.insertCell().innerHTML='<br>'}
 else for(const r of t.rows){if(action==='+ Column')r.insertCell(Math.min(i+1,r.cells.length)).innerHTML='<br>';else r.cells[i]?.remove()}
 sync()
}
const glyphs={
 Undo:0xe965,Redo:0xe966,Bold:0xea62,Underline:0xea63,Italic:0xea64,
 StrikeThrough:0xea65,RemoveFormat:0xe900,JustifyLeft:0xea77,
 JustifyCenter:0xea78,JustifyRight:0xea79,InsertUnorderedList:0xe9ba,
 InsertOrderedList:0xe9b9,Link:0xe9cb,Unlink:0xe9cb,Image:0xe90d,
 Media:0xe92a,InsertHorizontalRule:0xea0b
};
const fontSources=['woff','ttf'].map(ext=>{
 const url=new URL('icomoon.'+ext,iconBase);
 return 'url("'+url.href+'") format("'+(ext==='woff'?'woff':'truetype')+'")';
});
const icons=new win.FontFace('JBIcons',fontSources.join(','));
document.fonts.add(icons);
icons.load().then(()=>document.body.classList.add('icons')).catch(()=>{});
updateToolbar=()=>{
 $('options').close();
 $('choices').replaceChildren();
 toolbar();
};
const colourUndo=[],colourRedo=[];
function colourHistory(name){
 const undo=name.toLowerCase()==='undo';
 if(!undo&&name.toLowerCase()!=='redo')return false;
 const from=undo?colourUndo:colourRedo,to=undo?colourRedo:colourUndo;
 const entry=from.at(-1);
 if(!entry||doc.body.innerHTML!==(undo?entry.after:entry.before))return false;
 to.push(from.pop());
 doc.body.innerHTML=undo?entry.before:entry.after;
 sync();
 return true;
}
function applyColour(range,colour){
 const before=doc.body.innerHTML;
 const walker=doc.createTreeWalker(doc.body,4);
 const parts=[];
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  if(!range.intersectsNode(node)||!node.parentElement.isContentEditable||
     node.parentElement.closest('script,style'))continue;
  const start=node===range.startContainer?range.startOffset:0;
  const end=node===range.endContainer?range.endOffset:node.length;
  if(end>start)parts.push({node,start,end});
 }
 if(!parts.length)return;
 for(const part of parts){
  const {node,start,end}=part;
  const parent=node.parentElement;
  if(parent.localName==='span'&&parent.childNodes.length===1&&start===0&&end===node.length){
   parent.style.setProperty('color',colour,parent.style.getPropertyPriority('color'));
  }else{
   if(end<node.length)node.splitText(end);
   if(start)part.node=node.splitText(start);
   const span=doc.createElement('span');
   span.style.color=colour;
   part.node.before(span);
   span.append(part.node);
  }
 }
 const last=parts.at(-1).node;
 doc.getSelection().setBaseAndExtent(parts[0].node,0,last,last.length);
 const after=doc.body.innerHTML;
 if(after!==before){
  colourRedo.length=0;
  colourUndo.push({before,after});
  if(colourUndo.length>30)colourUndo.shift();
  sync();
 }
}
async function run(k){
 if(k==='Link'){
  const result=await modal('Insert link',[['Link URL','https://']],'Insert link');
  if(result)exec('createLink',result[0]);
  return
 }
 if(k==='ForeColor'){
  const result=await modal('Set colour',[['Text colour',win.getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),'color']],'Apply');
  if(result){
   const selection=doc.getSelection();
   const range=selection.rangeCount?selection.getRangeAt(0):null;
   if(range&&!range.collapsed)return applyColour(range,result[0]);
   const previous=doc.queryCommandState('styleWithCSS');
   doc.execCommand('styleWithCSS',false,true);
   try{exec(k,result[0])}
   finally{doc.execCommand('styleWithCSS',false,previous)}
  }
  return
 }
 if(k==='Image'||k==='Media')return media(k==='Image');
 if(/table|row|column/i.test(k))return table(k);

 exec(k)
}
const blocks=$('blocks');
function markBlock(){
 const node=doc?.getSelection()?.anchorNode;
 const element=node?.nodeType===1?node:node?.parentElement;
 const tag=element?.closest('blockquote,pre,h1,h2,h3,p')?.localName||'p';
 for(const button of blocks.children)button.setAttribute('aria-pressed',String(button.dataset.tag===tag));
}
for(const [tag,name] of Object.entries({p:'Paragraph',h1:'Heading 1',h2:'Heading 2',h3:'Heading 3',blockquote:'Quote',pre:'Code block'})){
 const button=document.createElement('button');
 button.textContent=name;
 button.dataset.tag=tag;
 button.onmousedown=e=>e.preventDefault();
 button.onclick=()=>{exec('formatBlock',tag);markBlock()};
 blocks.append(button);
}
// Keep pointer interaction in the menu from collapsing the editing selection.
const menus=$('menus');
const mod=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl+';
const shortcuts={Undo:'Z',Redo:'Shift+Z',Cut:'X',Copy:'C',Paste:'V','Select all':'A'};
const panels=[];
function closeMenus(keep=0){
 while(panels.length>keep){
  const {panel,trigger}=panels.pop();
  panel.hidden=true;
  trigger.setAttribute('aria-expanded','false');
 }
}
function focusEditor(){(panes[mode]||doc.body).focus()}
async function editCommand(name){
 const pane=panes[mode], context=pane?document:doc;
 focusEditor();
 if(!pane&&colourHistory(name))return;
 if(name==='Select all'){
  if(pane)pane.select();else doc.execCommand('selectAll');
  return;
 }
 if(name==='Paste'){
  try{
   const text=await navigator.clipboard.readText();
   if(text){
    focusEditor();
    if(!context.execCommand('insertText',false,text))throw Error();
   }
  }catch{await notice('Use '+mod+'V to paste directly into the editor.');focusEditor()}
 }else if(!context.execCommand(name.toLowerCase())&&['Copy','Cut'].includes(name)){
  notice('Use '+mod+shortcuts[name]+' to '+name.toLowerCase()+' the selection.');
 }
 if(pane)pane.oninput();else sync();
}
function menuButton(container,label,action,hint=''){
 const b=document.createElement('button');
 b.type='button';b.textContent=label;
 if(hint){
  const span=document.createElement('span');span.textContent=hint;
  span.setAttribute('aria-hidden','true');b.append(span);
 }
 b.onmousedown=e=>e.preventDefault();
 b.onclick=()=>{closeMenus();action()};
 container.append(b);
 return b;
}
function dropdown(container,label,depth=0){
 const trigger=menuButton(container,label,()=>{},depth?'›':'');
 const panel=document.createElement('div');
 panel.className='popup';panel.hidden=true;
 panel.setAttribute('role','menu');panel.setAttribute('aria-label',label);
 document.body.append(panel);
 trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
 function open(){
  if(trigger.disabled||!panel.hidden)return;
  closeMenus(depth);
  panel.hidden=false;
  trigger.setAttribute('aria-expanded','true');
  panels.push({panel,trigger});
  const r=trigger.getBoundingClientRect(),w=panel.offsetWidth;
  let x=depth?r.right:r.left;
  if(depth&&x+w>win.innerWidth)x=r.left-w;
  panel.style.left=Math.max(4,Math.min(x,win.innerWidth-w-4))+'px';
  panel.style.top=Math.max(4,Math.min(depth?r.top:r.bottom+4,win.innerHeight-panel.offsetHeight-4))+'px';
 }
 trigger.onclick=()=>panel.hidden?open():depth?open():closeMenus();
 trigger.onpointerenter=e=>{if(e.pointerType==='mouse'&&panels.length)open()};
 trigger.onkeydown=e=>{
  if(e.key===(depth?'ArrowRight':'ArrowDown')){
   e.preventDefault();e.stopPropagation();open();
   panel.querySelector('button:not([hidden])')?.focus();
  }
 };
 panel.onkeydown=e=>{
  const buttons=[...panel.children].filter(b=>!b.hidden&&!b.disabled);
  const i=buttons.indexOf(e.target);
  if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();
  }else if(e.key==='ArrowLeft'&&depth){closeMenus(1);trigger.focus()}
 };
 return {panel,trigger};
}
const fileMenu=dropdown(menus,'File');
for(const [id,label] of Object.entries({fresh:'New',download:'Download',settings:'Customise'})){
 const button=menuButton(fileMenu.panel,label,()=>{});button.id=id;
 button.addEventListener('click',()=>closeMenus());
}
const editMenu=dropdown(menus,'Edit');
for(const [name,key] of Object.entries(shortcuts))
 menuButton(editMenu.panel,name,()=>editCommand(name),mod+key);
const formatMenu=dropdown(menus,'Format');
for(const [label,key] of Object.entries({'Set colour':'ForeColor','Align left':'JustifyLeft','Align centre':'JustifyCenter','Align right':'JustifyRight',Indent:'Indent',Outdent:'Outdent'}))
 menuButton(formatMenu.panel,label,()=>run(key));
const insertMenu=dropdown(menus,'Insert');
const tableMenu=dropdown(insertMenu.panel,'Table',1);
for(const [label,key] of Object.entries({'Insert table':'Table','Add row':'+ Row','Delete row':'− Row','Add column':'+ Column','Delete column':'− Column','Delete table':'Delete table'}))
 menuButton(tableMenu.panel,label,()=>table(key));
for(const b of document.querySelectorAll('.popup button'))b.setAttribute('role','menuitem');
function dismiss(e){
 if(e.key==='Escape'&&panels.length){
  const last=panels[panels.length-1];closeMenus(panels.length-1);
  if(document.activeElement?.closest('.popup'))last.trigger.focus();
 }else if(e.key==='Tab')closeMenus();
}
document.addEventListener('keydown',dismiss);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menus,.popup'))closeMenus()});
win.addEventListener('resize',()=>closeMenus());
win.addEventListener('blur',()=>closeMenus());

function commandLabel(key){
 return ({JustifyCenter:'Align centre',JustifyLeft:'Align left',JustifyRight:'Align right',ForeColor:'Text colour',Block:'Block formatting',InsertOrderedList:'Numbered list',InsertUnorderedList:'Bulleted list',RemoveFormat:'Clear formatting',StrikeThrough:'Strikethrough',InsertHorizontalRule:'Horizontal rule'})[key]||key;
}
function toolbar(){
 const items=toolbarItems();
 formatMenu.trigger.disabled=insertMenu.trigger.disabled=!!mode;

 blocks.hidden=!!mode||!allowed.includes('Block')||hidden.includes('Block');
 markBlock();
 const bar=$('bar');bar.replaceChildren();
 if(mode)bar.append({code:'HTML source',css:'CSS · Applied in Write and live preview',js:'JavaScript · Stored without running'}[mode]);
 bar.hidden=!mode&&!items.some(k=>k!=='Block'&&!hidden.includes(k));
 $('settings').hidden=!items.length||!!(config.menu&&!config.menu.includes('settings'));
 fileMenu.trigger.hidden=Array.from(fileMenu.panel.children).every(b=>b.hidden);
 for(const k of toolbarItems()){
 const label=commands[k];
 if(hidden.includes(k)||mode||k==='Block')continue;
 const b=document.createElement('button');b.title=commandLabel(k);b.setAttribute('aria-label',b.title);
 b.textContent=label;
 if(glyphs[k]){
  b.dataset.icon=String.fromCodePoint(glyphs[k]);
  b.dataset.command=k;
 }
 b.onmousedown=e=>e.preventDefault();b.onclick=()=>run(k)
 bar.append(b)
 }
}
$('settings').onclick=()=>{
 $('choices').replaceChildren();
 for(const k of toolbarItems()){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=k;c.checked=!hidden.includes(k);l.append(c,commandLabel(k));$('choices').append(l)}
 $('options').showModal()
};
$('reset').onclick=()=>document.querySelectorAll('#choices input').forEach(c=>c.checked=true);
$('done').onclick=()=>{
 const prefs=new Set(hidden);
 for(const input of document.querySelectorAll('#choices input')){
  if(input.checked)prefs.delete(input.value);
  else prefs.add(input.value);
 }
 hidden=[...prefs];
 try{
  if(hidden.length)window.localStorage.setItem(preferenceKey,JSON.stringify(hidden));
  else window.localStorage.removeItem(preferenceKey);
 }catch{/* Keep the choices in memory when browser storage is blocked. */}
 toolbar();
 $('options').close();
};
async function load(html,name){if(!await modal('Replace current content?',[],'Replace','This clears the HTML, CSS and JavaScript in this editor.'))return;target.value=splitLegacy(html,true);readFields();api.setTitle(name);render();refresh();flush()}
$('fresh').onclick=()=>load('','');
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([src.value],{type:'text/html;charset=utf-8'}));a.download=(titleField.value||'Untitled')+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)};
for(const id of ['fresh','download','settings','live','code'])if(config.menu&&!config.menu.includes(id))$(id).hidden=true;

api.reload=()=>{readFields();render();flush()};
Object.defineProperty(api,'commands',{get:()=>available.filter(enabledCommand)});
paper.onload=()=>{doc=paper.contentDocument;updateTheme();doc.onselectionchange=markBlock;
doc.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
 const key=e.key.toLowerCase();
 if((key==='z'||key==='y')&&colourHistory(key==='y'||e.shiftKey?'redo':'undo'))e.preventDefault();
});
doc.addEventListener('keydown',dismiss);doc.addEventListener('pointerdown',()=>closeMenus());applyStyles();doc.body.contentEditable='true';doc.body.oninput=sync;doc.onclick=e=>{if(e.target.closest('a'))e.preventDefault()};doc.onsubmit=e=>e.preventDefault();render();toolbar();flush();resolve(api)};
paper.srcdoc='<!doctype html><html lang=en-GB>'+policy+baseStyle()+'<body></body>';

}
}};
})();