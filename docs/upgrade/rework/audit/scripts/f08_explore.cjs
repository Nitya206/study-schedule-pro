const {open,go,chromium}=require('../../../walk.cjs')
;(async()=>{const b=await chromium.launch();
for(const w of [1440,390]){
const p=await open(b,w,'dark');await go(p,'review','srs');
console.log(w,'TEXT',(await p.locator('#srsSection').innerText()).slice(0,700));
console.log('buttons',await p.locator('#srsSection button:visible').allInnerTexts());
await p.screenshot({path:'rework/audit/shots/F08-'+w+'-empty.png'});
await p.locator('#srsSection .newCard').click();await p.waitForTimeout(400);
console.log('modal',(await p.locator('#srsModal').innerText()).slice(0,500));
console.log('active',await p.evaluate(()=>document.activeElement.id||document.activeElement.tagName));
console.log('subjects/decks',await p.evaluate(()=>[Object.keys(v7.srs), typeof subjectList!=='undefined'&&subjectList.map(s=>s.code)]));
await p.screenshot({path:'rework/audit/shots/F08-'+w+'-add.png'});
await p.context().close()}
await b.close()})()
