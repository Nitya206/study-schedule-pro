// Task: rename CSE205 -> CSE205A (recorded). Precondition records seeded via f11_seed3 snapshot (not measured).
const w=require('../../../walk.cjs'),fs=require('fs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const snap=JSON.parse(fs.readFileSync(S+'snapshot.json'))
;(async()=>{const b=await w.chromium.launch()
const dir=__dirname+'/../video/F11/t3raw';fs.mkdirSync(dir,{recursive:true})
const c=await b.newContext({viewport:{width:1440,height:960},colorScheme:'dark',serviceWorkers:'block',recordVideo:{dir}})
await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
await c.addInitScript(s=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');for(const[k,v]of Object.entries(s))localStorage.setItem(k,v)}},snap)
const p=await c.newPage();await p.goto(w.url);await p.waitForTimeout(1500)
let clicks=0,keys=0
await p.locator('#v8Nav [data-tab=more]').click();clicks++
await p.waitForTimeout(300)
const t=Date.now()
const first=p.locator('#subjectsEditor input.setting-input[type=text], #subjectsEditor input:not([type=number])').first()
await first.click();clicks++
await p.keyboard.press('End');await p.keyboard.type('A');keys+=2   // append A
await p.screenshot({path:S+'rn1.png'})
await p.locator('#subjectsSaveBtn').click();clicks++
await p.waitForLoadState('load');await p.waitForTimeout(1500)
console.log('clicks',clicks,'keys',keys,'rename->done ms',Date.now()-t)
console.log('subjects',await p.evaluate(()=>localStorage.getItem('study_subjects_v1')))
const ls=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])))
const has=(k)=>({old:(ls[k]||'').split('"CSE205"').length-1+(ls[k]||'').split('CSE205"').length-1, renamed:(ls[k]||'').includes('CSE205A')})
for(const k of ['todosState_v4','exams_v1','attendanceState_v1','marksState_v1','studypro_v7_srs','analyticsState_v4','studypro_v7_session_history','studypro_v7_deadlines','studypro_v7_planned','scheduleState_v4','subjectColors_v1']) console.log(k,JSON.stringify(has(k)),(ls[k]||'').length)
console.log('allocation keys',await p.evaluate(()=>Object.keys(allocation).join(',')),JSON.stringify(await p.evaluate(()=>JSON.parse(localStorage.getItem('todosState_v4')).allocation)))
// what the user sees per feature
const see=async(t,s,sel)=>{await w.go(p,t,s);console.log('--',s,(await p.locator(sel).first().innerText()).replace(/\n+/g,' ¦ ').slice(0,500))}
await see('today','today','#v8Today')
await see('plan','todos','#todosContent')
await see('plan','exams','#examSection')
await see('plan','attendance','#attendanceSection')
await see('plan','marks','#marksSection')
await see('review','srs','#srsDeckList')
await see('review','logs','#logsSection')
await see('review','analytics','#analyticsSection')
await p.screenshot({path:S+'rn2.png'})
const v=p.video();await c.close();console.log('video',await v.path())
await b.close()})()
