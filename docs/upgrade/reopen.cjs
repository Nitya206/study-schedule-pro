const {chromium,open}=require('./walk.cjs')
;(async()=>{const b=await chromium.launch();try{
 const p=await open(b,390);await p.evaluate(()=>{sessionStorage.setItem('study_reopen_settings','1');localStorage.setItem('v8_last_tab','more')})
 await p.reload();await p.waitForTimeout(650);await p.evaluate(()=>jump('schedule'))
 await p.waitForTimeout(900);console.log('Schedule after rapid navigation',await p.evaluate(()=>document.body.dataset.activeSub))
}finally{await b.close()}})()
