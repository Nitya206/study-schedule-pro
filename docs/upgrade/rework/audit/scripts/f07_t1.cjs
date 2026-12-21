const {open,go,chromium}=require('../../../walk.cjs')
const W=+process.argv[2]||1440
;(async()=>{
const b=await chromium.launch()
const p=await open(b,W,'dark','rework/audit/video/F07/raw')
const T={clicks:0,keys:0}
const dialogs=[];p.on('dialog',async d=>{dialogs.push(d.type());T.keys+=6+1;await d.accept(d.type()==='prompt'?'Term 3':undefined)})
const click=async(sel,opt)=>{await p.locator(sel).first().click(opt);T.clicks++}
const fill=async(sel,v)=>{await p.locator(sel).first().click();T.clicks++;await p.locator(sel).first().fill(v);T.keys+=String(v).length}
const sel=async(s,v)=>{await p.locator(s).first().selectOption(v);T.clicks+=2}
const mark=(n)=>{console.log(n,JSON.stringify(T),dialogs.length+' dialogs');}
await p.locator('#v8Nav [data-tab=plan]').click();T.clicks++
await p.locator('#v8SubNav [data-sub=marks]').click();T.clicks++
await p.waitForTimeout(300)
await click('text=+ Semester'); await p.waitForTimeout(200)
await click('#marksModeBtn'); mark('sem+adv')
const semId=await p.evaluate(()=>marksState.semesters[0].id)
const subs=[['CSE205: Data Structures',4,'theoryMte'],['MTH166: Differential Equations',4,'theoryNoMte'],['PHY110: Physics',3,'theoryMte'],['ECE249: Electrical Engineering',3,'theoryMte'],['CSE121: Programming in C Lab',2,'practical']]
for(const [n,c,pr] of subs){
 await fill('#newSubjName-'+semId,n); await fill('#newSubjCredits-'+semId,String(c)); await sel('#newSubjPreset-'+semId,pr); await click('button[onclick="addSubject('+semId+')"]')
 await p.waitForTimeout(150)
}
mark('5 subjects')
await p.screenshot({path:'rework/audit/scripts/f07_after5.png',fullPage:true})
console.log((await p.locator('#marksSection').innerText()).slice(0,3500))
await p.context().close();await b.close()})()
