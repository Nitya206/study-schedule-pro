const { chromium, open, go, routes } = require('/Users/ntyamehta/Documents/Codex/2026-12-20/mission-you-are-the-lead-engineer/docs/upgrade/walk.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const dir = '/private/tmp/claude-501/s/415007735428/scratchpad/F11/reg-shots'
fs.mkdirSync(dir, { recursive: true })

async function suite(browser, width, theme){
  const page = await open(browser, width, theme)
  const label = theme+'-'+width
  const results = []
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  page.setDefaultTimeout(4500)
  const step = async(id, name, fn)=>{
    try { await fn(); results.push({id,name,pass:true}); }
    catch(e){results.push({id,name,pass:false,error:e.message.split('\n').slice(0,14).join('\n')}); console.log('FAIL',label,id,name,e.message.split('\n').slice(0,9).join(' | '));}
  }
  const click = selector=>page.locator(selector).first().click()
  const route = async(tab,sub)=>{
    await page.locator('#v8Nav [data-tab='+tab+']').click()
    await page.waitForFunction(tab=>document.body.dataset.activeTab===tab,tab)
    if(tab==='plan'||tab==='review'){
      await page.locator('#v8SubNav [data-sub='+sub+']').click()
    }
    await page.waitForFunction(sub=>document.body.dataset.activeSub===sub,sub)
    await page.waitForTimeout(200)
  }
  try {
    await step('F11','create subject and persist theme',async()=>{
      await route('more','settings')
      await page.locator('[data-feature=F11] [data-k="add:code"]').fill('CHEM')
      await page.locator('[data-feature=F11] [data-k="add:hours"]').fill('7')
      await page.locator('[data-feature=F11] [data-k="add:code"]').press('Enter')
      assert.equal(await page.evaluate(()=>subjectList.some(s=>s.code==='CHEM')),true)
      await page.reload()
      await page.waitForFunction(()=>typeof subjectList!=='undefined'&&typeof window.v8Render==='function')
      assert.equal(await page.evaluate(()=>subjectList.some(s=>s.code==='CHEM'&&s.weeklyHours===7)),true)
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.mode),theme)
    })
    await step('F01','capture task and find it',async()=>{
      await route('today','today')
      await page.keyboard.press('/')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'v8CaptureInput')
      await page.locator('#v8CaptureInput').fill('todo: Regression reading due tomorrow')
      await page.locator('#v8CaptureInput').press('Enter')
      assert.equal(await page.evaluate(()=>todos.some(t=>t.task==='Regression reading')),true)
    })
    await step('F02','create schedule block',async()=>{
      await route('plan','schedule')
      await page.locator('#scheduleSection button[onclick="openEditScheduleModal()"]:visible').first().click()
      await page.locator('.edit-slot-start').first().fill('13:00')
      await page.locator('.edit-slot-end').first().fill('14:30')
      await page.locator('.edit-slot-activity').first().fill('Revision workshop')
      await page.getByRole('button',{name:'Save Changes'}).click()
      assert.ok(await page.locator('.slot-activity-name').filter({hasText:'Revision workshop'}).count())
    })
    await step('F03','create direct task',async()=>{
      await route('plan','todos')
      await page.locator('#todoInput').fill('Direct task')
      await click('button.task-add')
      assert.equal(await page.evaluate(()=>todos.some(t=>t.task==='Direct task')),true)
    })
    await step('F04','quick session and pause',async()=>{
      await route('today','today')
      await page.getByRole('button',{name:'Quick 25',exact:true}).click()
      assert.equal(await page.evaluate(()=>document.body.dataset.activeSub),'timer')
      await click('#lobdellPauseBtn')
      assert.equal(await page.evaluate(()=>lobdellState.isPaused),true)
    })
    await step('F05','exam dialog to saved record',async()=>{
      await route('plan','exams')
      await click('button[onclick*="showAddExamModal"]:not([title="Edit"])')
      const modal=page.locator('#addExamModal')
      await modal.locator('button[onclick*="examPick"][onclick*="kind"]').first().click()
      const date=new Date();date.setDate(date.getDate()+30)
      await modal.getByLabel('Exam date').fill(date.toISOString().slice(0,10))
      await modal.getByRole('button',{name:'Add exam',exact:true}).click()
      assert.equal(await page.evaluate(()=>exams.length===1),true)
    })
    await step('F06','track course attendance',async()=>{
      await route('plan','attendance')
      await page.locator('#subjectName').fill('CHEM')
      await page.locator('#presentCount').fill('8')
      await page.locator('#totalCount').fill('10')
      await page.locator('#goalPercent').fill('80')
      await click('.track-btn')
      assert.equal(await page.evaluate(()=>attendanceState.subjects.some(s=>s.name==='CHEM'&&s.present===8)),true)
    })
    await step('F07','create semester',async()=>{
      await route('plan','marks')
      page.once('dialog',dlg=>dlg.accept('Term QA'))
      await page.getByRole('button',{name:'+ Semester',exact:true}).click()
      assert.ok(await page.evaluate(()=>marksState.semesters.some(s=>s.name==='Term QA')))
    })
    await step('F08','capture and review flashcard',async()=>{
      await route('today','today')
      await page.locator('#v8CaptureInput').fill('card CHEM | Sodium symbol | Na')
      await page.locator('#v8CaptureGo').click()
      assert.ok(await page.evaluate(()=>Object.values(v7.srs.CHEM||{}).some(c=>c.front==='Sodium symbol'&&c.back==='Na')))
      await route('review','srs')
      assert.match(await page.locator('#srsDeckList').innerText(),/CHEM/)
      await click('#srsReviewBtn')
      assert.ok(await page.locator('#srsModal').isVisible())
      await page.keyboard.press('Escape')
      if(await page.locator('#srsModal').isVisible()) await click('.srs-modal-close')
    })
    await step('F09','analytics renders with data',async()=>{
      await route('review','analytics')
      assert.equal(await page.locator('#analyticsSection').isVisible(),true)
      assert.match(await page.locator('#analyticsSection').innerText(),/CHEM|Study|Hours/)
    })
    await step('F10','save note',async()=>{
      await route('review','logs')
      await page.locator('#quickNotesInput').fill('Review sodium valence')
      await click('button[onclick="saveQuickNote()"]')
      assert.equal(await page.evaluate(()=>quickNotes.some(n=>n.text==='Review sodium valence')),true)
    })
    await step('F12','keyboard command navigates',async()=>{
      await page.keyboard.press('Control+k')
      if(!await page.locator('#commandInput').isVisible()) await page.keyboard.press('Meta+k')
      await page.locator('#commandInput').fill('attendance')
      await page.locator('#commandInput').press('Enter')
      assert.equal(await page.evaluate(()=>document.body.dataset.activeSub),'attendance')
    })
    await step('F11','reload retains feature data and active timer',async()=>{
      await page.reload()
      await page.waitForTimeout(850)
      const preserved=await page.evaluate(()=>({
        subject:subjectList.some(s=>s.code==='CHEM'),
        task:todos.some(t=>t.task==='Direct task'),
        exam:exams.length>0,
        attendance:attendanceState.subjects.some(s=>s.name==='CHEM'),
        marks:marksState.semesters.some(s=>s.name==='Term QA'),
        srs:!!Object.values(v7.srs.CHEM||{}).length,
        note:quickNotes.some(n=>n.text==='Review sodium valence'),
        paused:lobdellState.isPaused,
        schedule:Object.values(scheduleData).some(d=>d.slots.some(s=>s.activity==='Revision workshop'))
      }))
      assert.ok(Object.values(preserved).every(Boolean),JSON.stringify(preserved))
    })
    for(const [tab,subs] of Object.entries(routes))for(const sub of subs){
      await step('F12','route '+sub+' and capture',async()=>{
        await route(tab,sub)
        assert.equal(await page.evaluate(()=>document.body.dataset.activeTab),tab)
        assert.equal(await page.evaluate(()=>document.body.dataset.activeSub),sub)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow')
        await page.screenshot({path:path.join(dir,label+'-'+sub+'.png'),animations:'disabled'})
      })
    }
    await step('F12','page exception check',async()=>assert.deepEqual(errors,[]))
  } finally { await page.context().close() }
  fs.writeFileSync(path.join(dir,label+'.json'),JSON.stringify(results,null,2))
  const ok=results.filter(r=>r.pass).length
  console.log(label,ok+'/'+results.length)
  return results
}

;(async()=>{
  const browser=await chromium.launch()
  const combos=['dark','light'].flatMap(theme=>(process.env.WIDTHS?process.env.WIDTHS.split(',').map(Number):[390,820,1440]).map(w=>[w,theme]))
  const selection=process.env.REGRESSION_ONE?combos.slice(0,1):combos
  try{
    const results=[]
    for(let i=0;i<selection.length;i+=2)results.push(...await Promise.all(selection.slice(i,i+2).map(([w,t])=>suite(browser,w,t))))
    if(results.flat().some(r=>!r.pass))process.exitCode=1
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
