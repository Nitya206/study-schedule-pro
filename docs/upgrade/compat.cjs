const { chromium, open, url } = require('./walk.cjs')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
;(async () => {
  const browser=await chromium.launch()
  try{
    const page=await open(browser,390,'dark')
    const original=fs.readFileSync(path.join(__dirname,'original.html'),'utf8')
    const intercept=route=>route.fulfill({contentType:'text/html',body:original})
    await page.route(url,intercept)
    await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()})
    await page.reload()
    await page.waitForTimeout(900)
    const old=await page.evaluate(()=>{
      document.getElementById('todoKind').value='study'
      document.getElementById('todoInput').value='Legacy organic chemistry'
      document.getElementById('todoSubject').value='Other'
      document.getElementById('todoPriority').value='High'
      addTodo()
      openEditScheduleModal()
      if(!document.querySelector('.edit-slot-start'))addEditSlotRow()
      document.querySelector('.edit-slot-start').value='14:00'
      document.querySelector('.edit-slot-end').value='15:00'
      document.querySelector('.edit-slot-activity').value='Legacy lecture'
      saveEditScheduleModal()
      document.getElementById('subjectName').value='Legacy chemistry'
      document.getElementById('presentCount').value='12'
      document.getElementById('totalCount').value='15'
      document.getElementById('goalPercent').value='80'
      trackSubject()
      document.getElementById('quickNotesInput').value='Legacy review note'
      document.getElementById('quickNoteSubject').value='Other'
      saveQuickNote()
      const mark={id:661,name:'Legacy semester',targetSGPA:8.5,subjects:[]}
      marksState.semesters.push(mark)
      saveMarksState()
      document.getElementById('v8CaptureInput').value='card Other | Legacy element | Na'
      v8RunCapture()
      const srs=Object.values(v7.srs.Other||{}).some(c=>c.front==='Legacy element')
      if(!srs){
        // Original capture excluded the unconfigured subject Other. Create a
        // card with its underlying legacy on-disk schema in that circumstance.
        v7.srs.Other={legacyCard:{id:'legacyCard',front:'Legacy element',back:'Na',ef:2.5,interval:1,reps:0,lapses:0,due:Date.now()-500}}
        localStorage.setItem('studypro_v7_srs',JSON.stringify(v7.srs))
      }
      setTheme('light')
      localStorage.setItem('shopping_list_v1','[]')
      return {
        task:todos.find(t=>t.task==='Legacy organic chemistry'),
        slot:Object.values(scheduleData).flatMap(x=>x.slots).find(s=>s.activity==='Legacy lecture'),
        attendance:attendanceState.subjects.find(s=>s.name==='Legacy chemistry'),
        marks:mark,
        note:quickNotes.find(n=>n.text==='Legacy review note'),
        srs:Object.values(v7.srs.Other).find(c=>c.front==='Legacy element')
      }
    })
    for(const [k,v] of Object.entries(old))assert.ok(v,k+' seeded')
    await page.unroute(url,intercept)
    await page.reload()
    await page.waitForTimeout(1200)
    const restored=await page.evaluate(()=>({
      task:todos.find(t=>t.task==='Legacy organic chemistry'),
      slot:Object.values(scheduleData).flatMap(x=>x.slots).find(s=>s.activity==='Legacy lecture'),
      attendance:attendanceState.subjects.find(s=>s.name==='Legacy chemistry'),
      marks:marksState.semesters.find(s=>s.name==='Legacy semester'),
      note:quickNotes.find(n=>n.text==='Legacy review note'),
      srs:Object.values(v7.srs.Other||{}).find(c=>c.front==='Legacy element'),
      theme:document.documentElement.dataset.mode,
      shop:localStorage.getItem('shopping_list_v1')
    }))
    for(const kind of ['task','slot','attendance','marks','note','srs']){
      assert.ok(restored[kind],kind+' missing after upgrade')
      for(const [field,value] of Object.entries(old[kind]))assert.deepEqual(restored[kind][field],value,kind+'.'+field)
    }
    assert.equal(restored.theme,'light')
    assert.equal(restored.shop,'[]')
    const backup=await page.evaluate(()=>studyBackup.payload())
    assert.doesNotThrow(()=>JSON.stringify(backup))
    assert.ok(backup.storage.todosState_v4.includes('Legacy organic chemistry'))
    assert.ok(backup.storage.scheduleState_v4.includes('Legacy lecture'))
    assert.ok(backup.storage.studypro_v7_srs.includes('Legacy element'))
    console.log('PASS old-version persisted records: task, schedule, attendance, marks, note, SRS, theme, linked Hub storage; new complete backup includes legacy data')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
