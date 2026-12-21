// T2 paste 5 subjects; T5 daily goal change; T6 find a setting. Each in its own recorded context.
const w=require('../../../walk.cjs'),fs=require('fs'),S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const snap=JSON.parse(fs.readFileSync(S+'snapshot.json'))
const V=__dirname+'/../video/F11/'
async function ctx(b,name,seed){fs.mkdirSync(V+name,{recursive:true})
 const c=await b.newContext({viewport:{width:1440,height:960},colorScheme:'dark',serviceWorkers:'block',recordVideo:{dir:V+name}})
 await c.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8472/')?r.continue():r.abort())
 if(seed)await c.addInitScript(s=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');for(const[k,v]of Object.entries(s))localStorage.setItem(k,v)}},snap)
 const p=await c.newPage();p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message().slice(0,80));d.dismiss()});await p.goto(w.url);await p.waitForTimeout(1500);return [c,p]}
;(async()=>{const b=await w.chromium.launch()
// T2
if(!process.env.ONLY||process.env.ONLY==='2'){const [c,p]=await ctx(b,'t2raw',false);let k=0,ks=0
 await p.getByRole('button',{name:/Add subjects/i}).first().click();k++
 await p.getByRole('button',{name:'Paste a list'}).click();k++
 const txt='CSE205 6\nMTH166 5\nPHY110 4\nCSE121 6\nECE249 4';await p.locator('#subjectPasteText').click();k++
 await p.keyboard.type(txt,{delay:3});ks+=txt.length   // newlines in a textarea are Enter keys
 await p.getByRole('button',{name:'Use this list'}).click();k++
 await p.screenshot({path:S+'t2a.png'})
 const t=Date.now();await p.locator('#subjectsSaveBtn').click();k++;await p.waitForLoadState('load');await p.waitForTimeout(1200)
 console.log('T2 clicks',k,'keys',ks,'subjects',await p.evaluate(()=>localStorage.getItem('study_subjects_v1')),'save ms',Date.now()-t)
 const v=p.video();await c.close();console.log(await v.path())}
// T5
if(!process.env.ONLY||process.env.ONLY==='5'){const [c,p]=await ctx(b,'t5raw',true);let k=0,ks=0
 await p.locator('button[aria-label*="goal" i], [aria-label*="Edit" i]').first().click();k++;await p.waitForTimeout(500)
 const day='#dailyGoal_'+new Date().getDay()
 await p.locator(day).click();k++;await p.keyboard.press('Meta+A');await p.keyboard.type('6');await p.keyboard.press('Tab');ks+=3
 await p.waitForTimeout(500)
 console.log('T5 toasts',await p.locator('.toast').allInnerTexts(),'weekly cmp',await p.locator('#weekComparison').innerText(),'settings_v4',await p.evaluate(()=>localStorage.getItem('settings_v4')))
 await p.locator('#v8Nav [data-tab=today]').click();k++;await p.waitForTimeout(500)
 console.log('T5 today goal text',(await p.locator('#v8Today').innerText()).match(/\d+m ?\/ ?\d+h|\/ ?\d+h/g))
 console.log('T5 clicks',k,'keys',ks)
 await p.screenshot({path:S+'t5.png'})
 const v=p.video();await c.close();console.log(await v.path())}
// T6
if(!process.env.ONLY||process.env.ONLY==='6'){const [c,p]=await ctx(b,'t6raw',true);let k=0,ks=0
 await p.locator('#v8Nav [data-tab=more]').click();k++;await p.waitForTimeout(400)
 await p.locator('#settingFinder input').click();k++;await p.keyboard.type('haptic',{delay:20});ks+=6;await p.waitForTimeout(400)
 console.log('T6 status',await p.locator('#settingFinder small').innerText(),'found',await p.locator('.foundSetting').allInnerTexts())
 await p.screenshot({path:S+'t6a.png'})
 await p.keyboard.press('Enter');ks++;await p.waitForTimeout(600)
 console.log('T6 focus',await p.evaluate(()=>document.activeElement.id+'|'+document.activeElement.type))
 await p.screenshot({path:S+'t6b.png'})
 // vague term test
 await p.locator('#settingFinder input').fill('');for(const q of ['dark','week','sound','color','reminder','name']){await p.locator('#settingFinder input').fill(q);await p.waitForTimeout(150);console.log('query',q,'->',await p.locator('#settingFinder small').innerText(),'|',(await p.locator('.foundSetting .setting-label').allInnerTexts()).join(','))}
 console.log('T6 clicks',k,'keys',ks)
 const v=p.video();await c.close();console.log(await v.path())}
await b.close()})()
