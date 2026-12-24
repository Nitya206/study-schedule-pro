// A demo frame is a practice copy of the app. It is sandboxed, keeps its made-up data in memory, has a fixed clock and cannot reach the network.
if(window!==window.top&&window.name.startsWith('tidy-demo:'))(()=>{
 const seed=JSON.parse(window.name.slice(10)),stores=new WeakMap(),proto=Storage.prototype
 const define=(on,name,value)=>{try{Object.defineProperty(on,name,{value,configurable:true,writable:true})}catch{}}
 proto.getItem=function(k){const m=stores.get(this);return m.has(String(k))?m.get(String(k)):null}
 proto.setItem=function(k,v){stores.get(this).set(String(k),String(v))}
 proto.removeItem=function(k){stores.get(this).delete(String(k))}
 proto.clear=function(){stores.get(this).clear()}
 proto.key=function(i){return[...stores.get(this).keys()][i]??null}
 const store=data=>{
  /** @type {Map<any,any>} */
  const m=new Map(Object.entries(data).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)]))
  const box=new Proxy(Object.create(proto),/** @type {any} */({
   get:(t,k)=>k==='length'?m.size:k in proto?proto[k]:m.get(k),set:(t,k,v)=>{m.set(k,String(v));return true},has:(t,k)=>k in proto||m.has(k),deleteProperty:(t,k)=>{m.delete(k);return true},
   ownKeys:()=>[...m.keys()],getOwnPropertyDescriptor:(t,k)=>m.has(k)?{value:m.get(k),enumerable:true,configurable:true,writable:true}:undefined}))
  stores.set(box,m)
  return box
 }
 define(window,'localStorage',store(seed.data));define(window,'sessionStorage',store({}));define(window,'indexedDB',{open(){
  // The device store answers from memory.
  const kept=new Map(),ask=fn=>{const r={result:undefined,onsuccess:null,onerror:null};setTimeout(()=>{r.result=fn();r.onsuccess?.({target:r})});return r}
  const table={get:k=>ask(()=>kept.get(k)),put:(v,k)=>ask(()=>{kept.set(k,v);return k}),delete:k=>ask(()=>{kept.delete(k)}),getAllKeys:()=>ask(()=>[...kept.keys()]),getAll:()=>ask(()=>[...kept.values()])}
  return ask(()=>({transaction:()=>({objectStore:()=>table}),createObjectStore:()=>table,close(){}}))
 }})
 for(const name of ['serviceWorker','share','wakeLock','storage'])try{delete window.Navigator.prototype[name]}catch{}
 const Real=Date,gap=new Real(seed.now).getTime()-Real.now()
 window.Date=/** @type {any} */(class extends Real{constructor(/** @type {any[]} */...a){super(.../** @type {[any]} */(a.length?a:[Real.now()+gap]))}static now(){return Real.now()+gap}})
 // The frame has no address of its own, so page history stays in memory.
 let state=null
 define(history,'pushState',s=>{state=s});define(history,'replaceState',s=>{state=s});define(history,'back',()=>{});define(history,'go',()=>{})
 try{Object.defineProperty(history,'state',{get:()=>state,configurable:true})}catch{}
 // Reminders read as allowed, and none is ever shown.
 define(window,'Notification',Object.assign(function(){},{permission:'granted',requestPermission:async()=>'granted'}))
 window.open=()=>null
 const meta=document.createElement('meta');meta.httpEquiv='Content-Security-Policy'
 meta.content="default-src 'unsafe-inline' 'unsafe-eval' data: blob:; img-src data: blob: 'self'; connect-src 'none'; form-action 'none'"
 document.head.append(meta)
 document.documentElement.classList.add('st-demo')
 Object.assign(window,{STUDY_DEMO:seed})
})()
