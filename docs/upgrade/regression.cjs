const { chromium, open, go, routes } = require('./walk.cjs')
// node regression.cjs [width] [theme] runs one part. WIDTHS=390,820 also narrows the run.
const assert = require('node:assert/strict')
const os = require('node:os')
const fs = require('node:fs')
const path = require('node:path')
const dir = path.resolve(__dirname, process.env.SHOTS || path.join(os.tmpdir(), 'study-checks', 'regression'))
fs.mkdirSync(dir, { recursive: true })

async function suite(browser, width, theme){
  const page = await open(browser, width, theme)
  const label = theme+'-'+width
  const results = []
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  page.on('dialog', d=>{errors.push('native dialog '+d.message());d.dismiss()})
  page.setDefaultTimeout(4500)
  const step = async(id, name, fn)=>{
    try { await fn(); results.push({id,name,pass:true}); }
    catch(e){results.push({id,name,pass:false,error:e.message.split('\n').slice(0,14).join('\n')}); console.log('FAIL',label,id,name,e.message.split('\n')[0]);}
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
      await click('[data-feature=F02] [data-do=add]:visible')
      await page.locator('#f02-name').fill('Revision workshop')
      // The block stays away from the present hour. Just before a block Today offers a shorter session than Quick 25.
      const near=[11,12,13,14].includes(new Date().getHours())
      await page.locator('#f02-start').fill(near?'18:00':'13:00')
      await page.locator('#f02-end').fill(near?'19:30':'14:30')
      await page.locator('#f02-end').press('Enter')
      await page.locator('[data-feature=F02] .f02-row .title').filter({hasText:'Revision workshop'}).first().waitFor()
    })
    await step('F03','create direct task',async()=>{
      await route('plan','todos')
      await page.locator('#todoInput').fill('Direct task')
      await click('button.task-add:visible')
      assert.equal(await page.evaluate(()=>todos.some(t=>t.task==='Direct task')),true)
      // craft:tasks
    })
    await step('F04','quick session and pause',async()=>{
      await route('today','today')
      const hasF01=await page.evaluate(()=>Study.replaced.has('F01'))
      await click(hasF01?'[data-feature=F01] [data-do=quick]':'.quickStart')
      if(hasF01){
        assert.equal(await page.evaluate(()=>document.body.dataset.activeSub),'today')
        await click('[data-feature=F01] [data-do=timer]')
      }
      assert.equal(await page.evaluate(()=>document.body.dataset.activeSub),'timer')
      assert.equal(await page.evaluate(()=>Study.session.current().plannedSec),1500)
      await click('[data-feature=F04] [data-f04-do=toggle]')
      assert.equal(await page.evaluate(()=>lobdellState.isPaused),true)
    })
    await step('F05','exam dialog to saved record',async()=>{
      await route('plan','exams')
      await click('[data-feature=F05] [data-form]')
      const modal=page.locator('dialog[open]')
      await modal.locator('[data-formkind]').first().click()
      const date=new Date();date.setDate(date.getDate()+30)
      await modal.locator('#f05-f-date').fill(await page.evaluate(t=>localDate(new Date(t)),date.getTime()))
      await modal.locator('footer .primary').click()
      assert.equal(await page.evaluate(()=>exams.length===1),true)
      // craft:exam
    })
    await step('F06','track course attendance',async()=>{
      await route('plan','attendance')
      await click('[data-feature=F06] [data-do=add]')
      const form=page.locator('dialog[open]')
      await form.locator('[name=code]').selectOption('CHEM')
      await form.locator('[name=present]').fill('8')
      await form.locator('[name=held]').fill('10')
      await form.locator('[name=goal]').fill('80')
      await form.locator('footer .primary').click()
      assert.equal(await page.evaluate(()=>attendanceState.subjects.some(s=>s.name==='CHEM'&&s.present===8&&s.total===10&&+s.goal===80)),true)
      // craft:attendance
    })
    await step('F07','create semester',async()=>{
      await route('plan','marks')
      await page.locator('[data-feature=F07] [name=term]').fill('Term QA')
      await page.locator('[data-feature=F07]').getByRole('button',{name:'Start term',exact:true}).click()
      assert.ok(await page.evaluate(()=>marksState.semesters.some(s=>s.name==='Term QA')))
      // craft:marks
    })
    await step('F08','capture and review flashcard',async()=>{
      await route('today','today')
      await page.locator('#v8CaptureInput').fill('card CHEM | Sodium symbol | Na')
      await page.locator('#v8CaptureGo').click()
      assert.ok(await page.evaluate(()=>Object.values(v7.srs.CHEM||{}).some(c=>c.front==='Sodium symbol'&&c.back==='Na')))
      await route('review','srs')
      assert.match(await page.locator('[data-feature=F08] .f08-library').innerText(),/CHEM/)
      await click('[data-feature=F08] .f08-go')
      await page.locator('.st-f08-run').waitFor()
      assert.match(await page.locator('.st-f08-run').innerText(),/Sodium symbol/)
      await page.keyboard.press('Escape')
      await page.locator('.st-f08-run').waitFor({state:'detached'})
    })
    await step('F09','analytics renders with data',async()=>{
      await route('review','analytics')
      assert.equal(await page.locator('[data-feature=F09]').isVisible(),true)
      assert.match(await page.locator('[data-feature=F09]').innerText(),/CHEM|Study|Hours/i)
    })
    await step('F10','save note',async()=>{
      await route('review','logs')
      await page.locator('[data-feature=F10] [name=f10note]').fill('Review sodium valence')
      await page.locator('[data-feature=F10]').getByRole('button',{name:'Save note',exact:true}).click()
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
  const [argWidth,argTheme]=process.argv.slice(2)
  const widths=argWidth?[+argWidth]:process.env.WIDTHS?process.env.WIDTHS.split(',').map(Number):[390,820,1440]
  const combos=(argTheme?[argTheme]:['dark','light']).flatMap(theme=>widths.map(w=>[w,theme]))
  const selection=process.env.REGRESSION_ONE?combos.slice(0,1):combos
  try{
    const results=[]
    for(let i=0;i<selection.length;i+=2)results.push(...await Promise.all(selection.slice(i,i+2).map(([w,t])=>suite(browser,w,t))))
    if(results.flat().some(r=>!r.pass))process.exitCode=1
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
