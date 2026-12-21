// T7 export + import into a fresh context; T8 reset settings + clear all data.
const w=require('../../../walk.cjs'),fs=require('fs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const snap=JSON.parse(fs.readFileSync(S+'snapshot.json'))
const V=__dirname+'/../video/F11/'
async function ctx(b,name,seed,accept){fs.mkdirSync(V+name,{recursive:true})
 const c=await b.newContext({viewport:{width:1440,height:960},colorScheme:'dark',serviceWorkers:'block',acceptDownloads:true,recordVideo:{dir:V+name}})
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 if(seed)await c.addInitScript(s=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');for(const[k,v]of Object.entries(s))localStorage.setItem(k,v)}},snap)
 const p=await c.newPage();p.on('dialog',d=>{console.log('  DIALOG',d.type(),'|',d.message().slice(0,160));d.accept(accept&&d.type()==='prompt'?accept:undefined)});await p.goto(w.url);await p.waitForTimeout(1500);return [c,p]}
;(async()=>{const b=await w.chromium.launch()
let file
{const [c,p]=await ctx(b,'t7raw_export',true);let k=0
 // make settings non-default so we can see they survive
 await p.locator('#v8Nav [data-tab=more]').click();k++;await p.waitForTimeout(400)
 const [dl]=await Promise.all([p.waitForEvent('download'),(async()=>{await p.locator('#tideGroups h3 button',{hasText:'Data Management'}).click();await p.getByRole('button',{name:'Export All Data'}).click()})()])
 k+=2
 file=S+dl.suggestedFilename();await dl.saveAs(file)
 console.log('T7 export clicks',k,'(incl. opening Data Management group) file',dl.suggestedFilename(),fs.statSync(file).size,'bytes')
 const j=JSON.parse(fs.readFileSync(file));console.log(' format',j.format,j.version,'storage keys',Object.keys(j.storage).length,'nonnull',Object.values(j.storage).filter(x=>x!==null).length)
 const live=await p.evaluate(()=>Object.keys(localStorage));const missing=live.filter(k=>!(k in j.storage));console.log(' live keys not in backup:',missing.join(','))
 const v=p.video();await c.close();console.log(await v.path())}
{const [c,p]=await ctx(b,'t7raw_import',false);let k=0
 await p.locator('#v8Nav [data-tab=more]').click();k++;await p.waitForTimeout(400)
 await p.locator('#tideGroups h3 button',{hasText:'Data Management'}).click();k++
 const t=Date.now()
 const chooser=p.waitForEvent('filechooser'),dl=p.waitForEvent('download')
 await p.getByRole('button',{name:'Import Data'}).click();k++
 const fc=await chooser;await fc.setFiles(file)   // stands in for the OS file dialog (2+ actions in real use)
 const d=await dl;console.log('T7 import auto-download:',d.suggestedFilename())
 await p.waitForLoadState('load');await p.waitForTimeout(1500)
 console.log('T7 import clicks',k,'+ native confirm OK + OS file picker; ms',Date.now()-t)
 console.log(' subjects after',await p.evaluate(()=>localStorage.getItem('study_subjects_v1')),'| landing',await p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub))
 console.log(' todos',(await p.evaluate(()=>localStorage.getItem('todosState_v4'))).includes('Linked list'),'exams',(await p.evaluate(()=>localStorage.getItem('exams_v1'))).includes('CSE205'))
 await p.screenshot({path:S+'t7.png'})
 const v=p.video();await c.close();console.log(await v.path())}
// T8
{const [c,p]=await ctx(b,'t8raw',true,'DELETE');let k=0
 await p.locator('#v8Nav [data-tab=more]').click();k++;await p.waitForTimeout(400)
 await p.locator('#tideGroups h3 button',{hasText:'Data Management'}).click();k++
 await p.getByRole('button',{name:'Reset Settings'}).click();k++;await p.waitForTimeout(600)
 console.log('T8 after Reset Settings toasts',await p.locator('.toast').allInnerTexts())
 const dl=p.waitForEvent('download')
 await p.getByRole('button',{name:'Clear All Data'}).click();k++
 const d=await dl;console.log('T8 clear auto-download:',d.suggestedFilename())
 await p.waitForLoadState('load');await p.waitForTimeout(1500)
 console.log('T8 clicks',k,'keys 6 (DELETE) + native prompt; subjects after',await p.evaluate(()=>localStorage.getItem('study_subjects_v1')),'keys left',await p.evaluate(()=>Object.keys(localStorage).join(',')))
 console.log(' landing',await p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub))
 await p.screenshot({path:S+'t8.png'})
 const v=p.video();await c.close();console.log(await v.path())}
await b.close()})()
