// Runs the regression suite with one extra reading on each rebuilt page. Takes the same arguments.
const fs=require('fs'),os=require('os'),path=require('path')
process.env.SHOTS||=path.join(os.tmpdir(),'study-checks','craft-check')
const base=fs.existsSync(path.join(__dirname,'regression.next.cjs'))?'regression.next.cjs':'regression.cjs'
let script=fs.readFileSync(path.join(__dirname,base),'utf8')
const check=(marker,code)=>{
 if(!script.includes(marker))throw new Error(marker)
 script=script.replace(marker,()=>marker+'\n'+code)
}
// The week strip shows the load of all seven days.
check("await route('plan','schedule')",`assert.equal(await page.locator('[data-feature=F02] .f02-load').count(),7)
 assert.match(await page.locator('[data-feature=F02] .f02-side').last().innerText(),/Study against targets/i)`)
// Task groups show their counts, and wide screens count Today and Overdue on the filter.
check("// craft:tasks",`const groups=page.locator('[data-feature=F03] .f03-group')
 await groups.first().waitFor()
 for(const group of await groups.all())assert.equal(Number(await group.locator('h3 small').innerText()),await group.locator('.f03-row').count())
 assert.ok(await groups.locator('.f03-row').filter({hasText:'Direct task'}).count())
 if(width>=820)for(const status of ['today','overdue'])assert.match(await page.locator('[data-feature=F03] [data-status='+status+']').innerText(),/\\d/)`)
// The calendar marks every day of the run up to the next exam.
check("// craft:exam",`const run=page.locator('[data-feature=F05] .f05-days button.run')
 let marked=await run.count()
 const month=await page.evaluate(()=>exams[0].date.slice(0,7))
 while(!(await page.locator('[data-feature=F05] .f05-days [data-day^="'+month+'"]').count())){await click('[data-feature=F05] [data-month="1"]');marked+=await run.count()}
 assert.equal(marked,29)`)
// 8 of 10 classes: one miss reads 8 of 11.
check("// craft:attendance",`await click('[data-feature=F06] [data-expand]')
 await page.locator('[data-feature=F06] .f06-course').filter({hasText:'72.7'}).first().waitFor({timeout:3000})`)
check("await route('review','srs')","assert.equal(await page.locator('[data-feature=F08] .f08-forecast li').count(),14)")
// The readings need one finished session.
check("await route('review','analytics')",`await route('today','today')
 await page.locator('#v8CaptureInput').fill('logged 45m CHEM')
 await page.locator('#v8CaptureInput').press('Enter')
 await route('review','analytics')
 assert.equal(await page.locator('[data-feature=F09] .f09-stat').filter({hasText:'45m'}).first().isVisible(),true)
 assert.ok(await page.locator('[data-feature=F09] .f09-stat').count()>=4)`)
// The timeline filters by kind and by date.
check("await route('review','logs')",`const kind=name=>page.locator('[data-feature=F10] [data-kind='+name+']')
 await kind('sessions').click();assert.equal(await kind('sessions').getAttribute('aria-pressed'),'true');await kind('all').click()
 await page.locator('[data-feature=F10] [name=fdate]').fill(await page.evaluate(()=>localDate()))
 await page.locator('[data-feature=F10] .f10-days').filter({hasText:'CHEM'}).waitFor()
 await page.locator('[data-feature=F10] [name=fdate]').fill('2020-01-01')
 await page.locator('[data-feature=F10] .f10-days').filter({hasNotText:'CHEM'}).waitFor()
 await page.locator('[data-feature=F10] [name=fdate]').fill('')`)
// Aims try out a result and leave grades and scores as they were.
check("// craft:marks",`const host=page.locator('[data-feature=F07]')
 for(const [name,credits] of [['Plan A','3'],['Plan B','4']]){
  const add=host.locator('form.f07-add').last()
  await add.locator('[name=name]').fill(name);await add.locator('[name=credits]').fill(credits);await add.locator('[name=credits]').press('Enter')
  await host.locator('.f07-line').filter({hasText:name}).waitFor()
 }
 const entered=()=>page.evaluate(()=>JSON.stringify(marksState.semesters.flatMap(t=>t.subjects.map(c=>[c.name,c.credits,c.grade,c.components]))))
 const before=await entered()
 for(const [name,aim] of [['Plan A','A'],['Plan B','O']]){
  const line=host.locator('.f07-line').filter({hasText:name})
  for(let i=0;i<8&&!new RegExp('aim '+aim+'$').test((await line.locator('.f07-aim > span').innerText()).trim());i++)await line.locator('[data-do="aim:up"]').click()
  assert.equal((await line.locator('.f07-aim > span').innerText()).trim(),'aim '+aim)
 }
 assert.match(await host.locator('.f07-plan').innerText(),/TGPA is 9\\.14/)
 assert.equal(await entered(),before)`)
eval(script)
