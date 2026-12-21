const L=require('./f04_lib.cjs');const fs=require('fs')
const VD='rework/audit/video/F04/'
const st=p=>p.evaluate(()=>JSON.stringify({run:lobdellState.isRunning,paused:lobdellState.isPaused,subj:lobdellState.subject,step:lobdellState.currentStep,rem:lobdellState.timeRemaining,linked:lobdellState.linkedTodoId,at:activeTimerId,tpaused:isPaused,sess:lobdellState.sessionsToday,alloc:Object.fromEntries(Object.entries(allocation).filter(([k,v])=>v.studied).map(([k,v])=>[k,v.studied]))}))
function counter(p){const c={click:0,keys:0,waits:[],log:[]};return {c,
 async click(sel,label){c.click++;c.log.push('click '+(label||sel));await p.locator(sel).first().click()},
 async sel(sel,v,label){c.click++;c.log.push('select '+(label||v));await p.selectOption(sel,v)},
 async type(sel,t){c.keys+=t.length;c.log.push('type '+t);await p.locator(sel).first().fill(t)},
 async key(k){c.keys++;c.log.push('key '+k);await p.keyboard.press(k)},
 async nav(tab,sub){c.click+=sub?2:1;c.log.push('nav '+tab+'/'+(sub||''));await L.go(p,tab,sub)}}}
async function addTask(p,name,subj){await L.go(p,'plan','todos');await p.fill('#todoInput',name);await p.selectOption('#todoSubject',subj);await p.click('button[onclick="addTodo()"]');await p.waitForTimeout(300)}
async function newCtx(b,name,w=1440){const ctx=await b.newContext({viewport:{width:w,height:w===390?844:960},colorScheme:'dark',serviceWorkers:'block',recordVideo:{dir:VD+'_'+name}})
 await ctx.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 await ctx.addInitScript(s=>{if(!localStorage.getItem('study_subjects_v1')&&!sessionStorage.getItem('seeded')){localStorage.setItem('study_subjects_v1',s);sessionStorage.setItem('seeded','1')}},JSON.stringify(L.SUBJ))
 const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('dialog',d=>{console.log('  !!NATIVE DIALOG',d.type(),d.message());d.accept()})
 await p.goto(L.url);await p.waitForTimeout(1200);await p.reload();await p.waitForTimeout(1800);return p}
const only=process.argv[2]
const T={
async t1(b){const p=await newCtx(b,'t1');const a=counter(p)
 await a.nav('plan','timer');await a.sel('#lobdellSubject','MTH166');await a.click('#enterFocus','Focus view');await p.waitForTimeout(400)
 await a.click('#sceneOptions button:nth-child(3)','25 min');await a.click('#focusBegin','Start');await p.waitForTimeout(500)
 console.log('T1 path A',JSON.stringify(a.c),await st(p));await p.waitForTimeout(800);return p},
async t1b(b){const p=await newCtx(b,'t1b');const a=counter(p)
 console.log('today text', (await p.locator('#v8TodayHero, .v8-hero, body').first().innerText()).slice(0,200).replace(/\n/g,' | '))
 await a.click('text=Quick 25','Quick 25');await p.waitForTimeout(700)
 console.log('T1 path B (Today Quick 25)',JSON.stringify(a.c),await st(p),'tab',await p.evaluate(()=>location.hash+'|'+document.querySelector('#v8Nav .active,#v8Nav [aria-current]')?.textContent));await p.waitForTimeout(500);return p},
async t2(b){const p=await newCtx(b,'t2');await addTask(p,'Solve BST problems ch.4','CSE205');const a=counter(p)
 // Path A: Focus view, choose task, 25
 await a.nav('plan','timer');await a.click('#enterFocus','Focus view');await p.waitForTimeout(400)
 await a.sel('#sceneTask',{index:1},'task');await a.click('#sceneOptions button:nth-child(3)','25 min');await a.click('#focusBegin','Start');await p.waitForTimeout(600)
 console.log('T2 pathA',JSON.stringify(a.c),await st(p));await p.screenshot({path:VD+'t2-task-focus.png'});return p},
async t2b(b){const p=await newCtx(b,'t2b');await addTask(p,'Solve BST problems ch.4','CSE205');const a=counter(p)
 console.log('task row buttons',await p.evaluate(()=>[...document.querySelectorAll('#todoList [onclick],.todo-item [onclick]')].map(e=>e.getAttribute('onclick')+'|'+e.textContent.trim().slice(0,14)).join(' ; ')))
 const btn=await p.locator('[onclick^="startTimerWithCyclePicker"]').first();console.log('start btn count',await p.locator('[onclick^="startTimerWithCyclePicker"]').count())
 await a.click('[onclick^="startTimerWithCyclePicker"]','task start');await p.waitForTimeout(400)
 console.log('picker visible',await p.locator('#fmCyclePicker').isVisible());await p.screenshot({path:VD+'t2b-picker.png'})
 await a.click('#fmCyclePicker >> text=Pomodoro','Pomodoro');await p.waitForTimeout(700)
 console.log('T2 pathB',JSON.stringify(a.c),await st(p),'overlay',await p.locator('#focusOverlay.active').count());return p},
async t3(b){const p=await newCtx(b,'t3');await addTask(p,'Solve BST problems ch.4','CSE205');const a=counter(p)
 await a.click('[onclick^="startTimerWithCyclePicker"]','task start');await a.click('#fmCyclePicker >> text=Pomodoro');await p.waitForTimeout(600)
 console.log(' running',await st(p))
 await a.click('#fmLobdellPauseBtn','Pause');await p.waitForTimeout(500);console.log(' after pause',await st(p),JSON.stringify(a.c))
 const r1=await p.evaluate(()=>lobdellState.timeRemaining);await p.waitForTimeout(2200);const r2=await p.evaluate(()=>lobdellState.timeRemaining);console.log(' remaining frozen?',r1,r2)
 await a.click('#fmLobdellResumeBtn','Resume');await p.waitForTimeout(500);console.log('T3 pause+resume',JSON.stringify(a.c),await st(p));
 // keyboard: space
 await p.keyboard.press('Space');await p.waitForTimeout(300);console.log(' space ->',await st(p));await p.keyboard.press('Space');await p.waitForTimeout(300);console.log(' space ->',await st(p))
 // Escape then state
 await p.keyboard.press('Escape');await p.waitForTimeout(400);console.log(' after Esc overlay',await p.locator('#focusOverlay.active').count(),await st(p));return p},

async t4(b){ // finish a subject-only 25 min session
 const p=await newCtx(b,'t4');const a=counter(p)
 await a.nav('plan','timer');await a.sel('#lobdellSubject','MTH166');await a.click('#enterFocus');await p.waitForTimeout(300);await a.click('#sceneOptions button:nth-child(3)');await a.click('#focusBegin');await p.waitForTimeout(400)
 await p.evaluate(()=>{lobdellState.deadline=Date.now()+1500});await p.waitForTimeout(2600)
 console.log('T4 subject-only finished',await st(p));console.log(' overlay text:',(await p.locator('#focusOverlay').innerText()).replace(/\n/g,' | ').slice(0,300))
 console.log(' completion card?',await p.locator('#fmCompletionCard').count(),'modals:',await p.evaluate(()=>[...document.querySelectorAll('.auth-modal,.session-notes-modal,[role=dialog]')].filter(e=>e.offsetWidth).map(e=>e.id).join(',')))
 await p.screenshot({path:VD+'t4-subject-done.png'})
 console.log(' storage',await p.evaluate(()=>JSON.stringify({sessionRatings:localStorage.getItem('sessionRatings_v1'),lobdellSessions:localStorage.getItem('lobdellSessions_v1'),timerHistory:localStorage.getItem('timerHistory_v1'),analytics:(localStorage.getItem('analyticsState_v4')||'').slice(0,400)})))
 return p},
async t4b(b){ // finish a task-tied session; stop task timer -> notes/rating
 const p=await newCtx(b,'t4b');await addTask(p,'Solve BST problems ch.4','CSE205');const a=counter(p)
 await a.click('[onclick^="startTimerWithCyclePicker"]');await a.click('#fmCyclePicker >> text=Pomodoro');await p.waitForTimeout(500)
 await p.evaluate(()=>{const t=todos.find(x=>x.id===activeTimerId);t.accumulatedSeconds=1500;t.lastStartTime=Date.now();lobdellState.deadline=Date.now()+1500});await p.waitForTimeout(2600)
 console.log('T4b task-tied finished',await st(p),' card?',await p.locator('#fmCompletionCard').count());console.log(' overlay',(await p.locator('#focusOverlay').innerText()).replace(/\n/g,' | ').slice(0,300))
 await p.screenshot({path:VD+'t4b-card.png'})
 console.log(' card buttons',await p.evaluate(()=>[...document.querySelectorAll('#fmCompletionCard button')].map(b=>b.textContent.trim())))
 // Press Continue? first check "End task" flow: click End task button
 await p.evaluate(()=>{});const stopSel='#focusTodoStopBtn';console.log(' end task btn visible',await p.locator(stopSel).isVisible())
 return p},
async t4c(b){ // End task -> notes modal rating
 const p=await newCtx(b,'t4c');await addTask(p,'Solve BST problems ch.4','CSE205');const a=counter(p)
 await a.click('[onclick^="startTimerWithCyclePicker"]');await a.click('#fmCyclePicker >> text=Pomodoro');await p.waitForTimeout(500)
 await p.evaluate(()=>{const t=todos.find(x=>x.id===activeTimerId);t.accumulatedSeconds=1500;t.lastStartTime=Date.now()})
 console.log(' visible buttons',await p.evaluate(()=>[...document.querySelectorAll('#sceneButtons button')].filter(e=>e.offsetWidth).map(e=>e.id+':'+e.textContent)))
 await a.click('#fmLobdellStopBtn','End session');await p.waitForTimeout(600)
 console.log(' after End session',await st(p),'modals',await p.evaluate(()=>[...document.querySelectorAll('.auth-modal,.session-notes-modal,[role=dialog]')].filter(e=>e.offsetWidth).map(e=>e.id+':'+e.innerText.slice(0,80).replace(/\n/g,' ')).join(' || ')))
 await p.screenshot({path:VD+'t4c-after-end.png'})
 return p},
async t4d(b){ // task timer only stop -> notes modal rating
 const p=await newCtx(b,'t4d');await addTask(p,'Solve BST problems ch.4','CSE205');const a=counter(p)
 await a.click('[onclick^="startTimerWithCyclePicker"]');await a.click('#fmCyclePicker >> text=Pomodoro');await p.waitForTimeout(500)
 await p.evaluate(()=>{const t=todos.find(x=>x.id===activeTimerId);t.accumulatedSeconds=1500;t.lastStartTime=Date.now()})
 await a.click('#focusTodoStopBtn','End task');await p.waitForTimeout(600)
 console.log(' after End task',await st(p),'modals',await p.evaluate(()=>[...document.querySelectorAll('.auth-modal,.session-notes-modal,[role=dialog]')].filter(e=>e.offsetWidth).map(e=>e.id+':'+e.innerText.slice(0,120).replace(/\n/g,' ')).join(' || ')))
 await p.screenshot({path:VD+'t4d-notes-modal.png'})
 await a.click('.rating-star[data-rating="4"]','4 stars');await a.type('#sessionNotesInput','Did BST insert/delete, 8 problems');await a.click('text=Save & Finish','Save')
 await p.waitForTimeout(600)
 console.log('T4d rate+note',JSON.stringify(a.c),await st(p),await p.evaluate(()=>JSON.stringify(todos[0].sessionNotes)))
 console.log(' after save overlay',await p.locator('#focusOverlay.active').count(),'tab?',await p.evaluate(()=>[...document.querySelectorAll('#v8Nav .active')].map(e=>e.textContent.trim())))
 return p},
async t5(b){ // distraction mid-session
 const p=await newCtx(b,'t5');const a=counter(p)
 await a.nav('plan','timer');await a.click('#enterFocus');await p.waitForTimeout(300);await a.click('#focusBegin');await p.waitForTimeout(400)
 const c0=a.c.click
 console.log(' distraction ctrl inside focus overlay?',await p.evaluate(()=>!![...document.querySelectorAll('#focusOverlay *')].find(e=>/distract/i.test(e.textContent+e.id+(e.getAttribute('onclick')||'')))))
 await p.keyboard.press('Control+k');await p.waitForTimeout(400);console.log(' ctrl+k palette open?',await p.evaluate(()=>[...document.querySelectorAll('[role=dialog],.cmd,#cmdk,[id*=palette i]')].filter(e=>e.offsetWidth).map(e=>e.id||e.className).join(',')))
 await p.keyboard.press('Escape');await p.waitForTimeout(300)
 console.log(' still in focus?',await p.locator('#focusOverlay.active').count())
 // route A: exit focus, go to Review>analytics, click log distraction
 await a.key('Escape');await p.waitForTimeout(400);await a.nav('review','analytics');await p.waitForTimeout(400)
 console.log(' distraction btn vis',await p.locator('.distraction-btn').isVisible())
 await a.click('.distraction-btn','Log Distraction');console.log(' count',await p.locator('#distractionCount').innerText(),'storage',await p.evaluate(()=>localStorage.getItem('distractions_v1')))
 console.log('T5 via analytics (from Focus view, incl. exit)',JSON.stringify(a.c))
 return p},

async t5b(b){
 const p=await newCtx(b,'t5b');const a=counter(p)
 await a.nav('plan','timer');await a.click('#enterFocus');await a.click('#focusBegin');await p.waitForTimeout(400)
 const k0=a.c.keys
 await a.key('Control+k');await p.waitForTimeout(300);await a.type('#commandInput, .command-input, #command-palette input, input[placeholder*="command" i]','distract');await p.waitForTimeout(300)
 console.log(' palette results',await p.evaluate(()=>[...document.querySelectorAll('#commandOverlay .cmd-item, #commandOverlay [role=option], #command-palette li, #commandOverlay button')].filter(e=>e.offsetWidth).map(e=>e.textContent.trim().slice(0,40)).slice(0,6)))
 await a.key('Enter');await p.waitForTimeout(400)
 console.log(' count after palette:',await p.evaluate(()=>distractions.count),'focus still on?',await p.locator('#focusOverlay.active').count(),'run',await p.evaluate(()=>lobdellState.isRunning))
 console.log('T5b via palette',JSON.stringify(a.c))
 await p.reload();await p.waitForTimeout(1500)
 console.log(' after reload count:',await p.evaluate(()=>distractions.count),'storage',await p.evaluate(()=>localStorage.getItem('distractions_v1')))
 await p.screenshot({path:VD+'t5b-after-reload.png'})
 return p},
async t6(b){ // switch subject mid-cycle
 const p=await newCtx(b,'t6');const a=counter(p)
 await a.nav('plan','timer');await a.sel('#lobdellSubject','MTH166');await a.click('#lobdellStartBtn','Start Session');await p.waitForTimeout(500)
 console.log(' subject select disabled while running:',await p.locator('#lobdellSubject').isDisabled(),await st(p))
 await p.evaluate(()=>{lobdellState.deadline=Date.now()+(lobdellState.totalTime-600)*1000;});await p.waitForTimeout(600) // 10 min elapsed
 console.log(' elapsed fake',await st(p))
 const c0=JSON.stringify(a.c)
 await a.click('#lobdellStopBtn, [onclick="lobdellStop()"]','End/Stop');await p.waitForTimeout(500)
 console.log(' after stop',await st(p))
 await a.sel('#lobdellSubject','CSE205');await a.click('#lobdellStartBtn','Start');await p.waitForTimeout(400)
 console.log('T6 switch subject mid-cycle (end+restart)',JSON.stringify(a.c),await st(p))
 return p},
async t6b(b){ // linked task attach / switch task in focus
 const p=await newCtx(b,'t6b');await addTask(p,'Solve BST problems ch.4','CSE205');await addTask(p,'DE first-order worksheet','MTH166');const a=counter(p)
 await a.nav('plan','timer');await a.click('#enterFocus');await a.click('#sceneOptions button:nth-child(3)');await a.click('#focusBegin');await p.waitForTimeout(500)
 console.log(' running free study',await st(p),'attachTask visible',await p.locator('#attachTask').isVisible(),'sceneTask',await p.locator('#sceneTask').isVisible())
 await a.sel('#attachTask',{index:1},'attach CSE205 task');await p.waitForTimeout(500);console.log(' after attach',await st(p),'attach visible',await p.locator('#attachTask').isVisible())
 console.log(' can change task now? sceneTask vis',await p.locator('#sceneTask').isVisible(),' buttons',await p.evaluate(()=>[...document.querySelectorAll('#sceneButtons button')].filter(e=>e.offsetWidth).map(e=>e.textContent)))
 await p.screenshot({path:VD+'t6b-attached.png'});console.log('T6b attach task mid-session',JSON.stringify(a.c))
 return p},
async t7(b){ // enter/exit focus
 const p=await newCtx(b,'t7');const a=counter(p)
 console.log('Enter via F key from Today:');await a.key('f');await p.waitForTimeout(500);console.log(' on?',await p.locator('#focusOverlay.active').count())
 await a.key('Escape');await p.waitForTimeout(500);console.log(' Esc off?',await p.locator('#focusOverlay.active').count())
 await a.nav('plan','timer');await a.click('#enterFocus');await p.waitForTimeout(500);console.log(' button on?',await p.locator('#focusOverlay.active').count())
 await a.click('.focus-exit','X close');await p.waitForTimeout(500);console.log(' X off?',await p.locator('#focusOverlay.active').count())
 // with a running session, exit & re-enter; Today shows session?
 await a.click('#lobdellStartBtn');await a.click('#enterFocus');await p.waitForTimeout(400);await a.key('Escape');await p.waitForTimeout(300)
 console.log(' running after exit',await st(p));await L.go(p,'today');console.log(' today text',(await p.locator('main, #v8Today, body').first().innerText()).replace(/\n/g,' | ').slice(250,620))
 await p.screenshot({path:VD+'t7-today-running.png'})
 return p},
async t8(b){ // wrong-subject correction
 const p=await newCtx(b,'t8');const a=counter(p)
 await a.nav('plan','timer');await a.sel('#lobdellSubject','MTH166');await a.click('#enterFocus');await a.click('#sceneOptions button:nth-child(2)','15');await a.click('#focusBegin');await p.waitForTimeout(400)
 await p.evaluate(()=>{lobdellState.deadline=Date.now()+1500});await p.waitForTimeout(2500)
 await p.keyboard.press('Escape');await p.waitForTimeout(400)
 await L.go(p,'review','logs');await p.waitForTimeout(500)
 console.log(' logs text',(await p.locator('body').innerText()).replace(/\n/g,' | ').slice(150,1400))
 console.log(' logs controls',await p.evaluate(()=>[...document.querySelectorAll('#sessionLog *, .journal-sessions *')].filter(e=>e.matches('button,select,input,[onclick],[contenteditable]')).map(e=>e.tagName+'|'+(e.getAttribute('onclick')||'')+'|'+e.textContent.trim().slice(0,20))))
 await p.screenshot({path:VD+'t8-logs.png'})
 await L.go(p,'review','analytics');console.log(' analytics session controls',await p.evaluate(()=>[...document.querySelectorAll('[onclick*=ession],[onclick*=delete],[onclick*=edit]')].filter(e=>e.offsetWidth).map(e=>e.getAttribute('onclick')).slice(0,15)))
 return p},
}
;(async()=>{const b=await L.chromium.launch();try{for(const k of Object.keys(T)){if(only&&!only.split(',').includes(k))continue;console.log('=====',k);const p=await T[k](b);await p.context().close()}}finally{await b.close()}})()
