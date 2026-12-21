const w=require('../../../walk.cjs')
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
await w.go(p,'more','settings')
await p.getByRole('button',{name:'+ Add subject'}).click()
console.log('focus after add:',await p.evaluate(()=>document.activeElement.tagName+'|'+document.activeElement.className))
// type in field, Tab, see
await p.locator('#subjectsEditor input').first().click()
await p.keyboard.type('CSE205');await p.keyboard.press('Tab')
console.log('after tab:',await p.evaluate(()=>document.activeElement.type+'|'+document.activeElement.value+'|sel='+document.activeElement.selectionStart+'-'+document.activeElement.selectionEnd))
await p.keyboard.type('6');
console.log('hours value',await p.locator('#subjectsEditor input[type=number]').first().inputValue())
// Enter key behaviour
await p.keyboard.press('Enter');await p.waitForTimeout(200)
console.log('rows after Enter',await p.locator('#subjectsEditor input.setting-input').count())
// duplicate/other invalid input
await p.getByRole('button',{name:'+ Add subject'}).click()
await p.locator('#subjectsEditor input.setting-input').nth(2).fill('cse205');await p.locator('#subjectsEditor input[type=number]').nth(1).fill('3')
await p.getByRole('button',{name:'Paste a list'}).click()
await p.locator('#subjectPasteText').fill('MATH101 10\nPHYS102, 8h\nChem:4\nENG')
await p.getByRole('button',{name:'Use this list'}).click()
console.log('after paste rows',await p.evaluate(()=>[...document.querySelectorAll('#subjectsEditor .setting-input')].map(e=>e.value).join('|')))
console.log('pasted-draft replaces existing? yes if above lacks CSE205')
console.log('count bar',await p.locator('#courseLoad').innerHTML())
await b.close()})()
