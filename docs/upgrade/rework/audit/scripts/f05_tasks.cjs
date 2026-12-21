const {open,go,chromium}=require('../../../walk.cjs');const fs=require('fs')
const V=__dirname+'/../video/F05/', SP='/private/tmp/claude-501/s/415007735428/scratchpad/'
const W=+process.argv[2]||1440
const SUBJ=()=>{localStorage.setItem('study_subjects_v1',JSON.stringify(['CSE205','MTH166','PHY110','CSE121','ECE249'].map(c=>({code:c,weeklyHours:4}))))}
function Ctr(p){const c={clicks:0,keys:0,dialogs:[]};
 p.on('dialog',d=>{c.dialogs.push(d.type()+': '+d.message());d.accept()});return c}
async function click(p,c,sel,opt){c.clicks++;await p.locator(sel).first().click(opt)}
async function type(p,c,sel,txt,enter){c.keys+=txt.length+(enter?1:0);await p.locator(sel).first().click();c.clicks++;await p.keyboard.type(txt);if(enter)await p.keyboard.press('Enter')}
async function seed(p,exams){await p.evaluate(([e,f])=>{localStorage.setItem('study_subjects_v1',JSON.stringify(['CSE205','MTH166','PHY110','CSE121','ECE249'].map(c=>({code:c,weeklyHours:4}))));if(e)localStorage.setItem('exams_v1',JSON.stringify(e));location.reload()},[exams,0]);await p.waitForTimeout(1200)}
const fin=async(p,name)=>{const v=p.video();await p.context().close();const f=await v.path();fs.renameSync(f,V+name+'-'+W+'.webm')}
const isoPlus=d=>{const x=new Date(2026,11,22+d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
;(async()=>{const b=await chromium.launch()
 // T1/T2 add MTE + ETE via typed date
 let p=await open(b,W,'dark',V);let c=Ctr(p);await seed(p,null);await go(p,'plan','exams');
 await p.screenshot({path:SP+'f05-empty-'+W+'.png'})
 await click(p,c,'button:has-text("Add Exam")');
 // subject defaults CSE205 (0 actions)
 await click(p,c,'#addExamModal .exam-chips button:has-text("Mid Term")')
 // date: click date input then type 8 digits ddmmyyyy per en-GB; fall back to fill
 const di=p.locator('#addExamModal input[type=date]');await di.click();c.clicks++;
 const loc=await p.evaluate(()=>navigator.language);const ph=await p.evaluate(()=>{const i=document.createElement('input');i.type='date';return new Date(2027,0,12).toLocaleDateString(navigator.language)})
 console.log('locale',loc,ph)
 await p.keyboard.type('12012027');c.keys+=8
 console.log('date val',await di.inputValue())
 await p.screenshot({path:SP+'f05-form-'+W+'.png'})
 let t0=Date.now();await click(p,c,'#addExamModal .btn-primary');await p.waitForTimeout(300)
 console.log('T1 typed-date',JSON.stringify(c),'ms',Date.now()-t0)
 // T2 ETE via calendar route
 let c2={clicks:0,keys:0};c.clicks=0;c.keys=0
 await click(p,c,'button:has-text("Add Exam")')
 await click(p,c,'#addExamModal .exam-chips button:has-text("End Term")')
 await p.locator('#addExamModal input[type=date]').fill(isoPlus(40));c.keys+=8;c.clicks++
 await click(p,c,'#addExamModal .btn-primary');await p.waitForTimeout(300)
 console.log('T2',JSON.stringify(c))
 await p.screenshot({path:SP+'f05-list-'+W+'.png'})
 console.log('exams',await p.evaluate(()=>localStorage.getItem('exams_v1')))
 console.log((await p.locator('#examSection').innerText()).replace(/\n+/g,' | ').slice(0,900))
 await fin(p,'T1T2-add-mte-ete')
 // T1b: calendar route
 p=await open(b,W,'dark',V);c=Ctr(p);await seed(p,null);await go(p,'plan','exams')
 await click(p,c,'.record-calendar-grid button[data-date="2027-01-12"], .record-calendar [aria-label*="January 12"]').catch(e=>console.log('cal miss'))
 console.log('cal after day click:',await p.evaluate(()=>!!document.getElementById('addExamModal')),await p.locator('.record-calendar-grid').count())
 await p.screenshot({path:SP+'f05-cal-'+W+'.png'})
 await click(p,c,'[data-add-date]').catch(e=>console.log('no add-date',e.message.slice(0,80)))
 console.log('modal',await p.evaluate(()=>[!!document.getElementById('addExamModal'),document.querySelector('#addExamModal input[type=date]')?.value]))
 await click(p,c,'#addExamModal .exam-chips button:has-text("Mid Term")');await click(p,c,'#addExamModal .btn-primary');await p.waitForTimeout(300)
 console.log('T1b calendar route',JSON.stringify(c))
 await fin(p,'T1b-add-via-calendar')
 await b.close()})()
