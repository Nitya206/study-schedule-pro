const {open,go,chromium}=require('../walk.cjs');
// node shot.cjs out.png width theme tab section. STUDY_FILE picks the build.
(async()=>{const [out,w,t,tab,sub]=process.argv.slice(2);const b=await chromium.launch(),p=await open(b,+w,t);await go(p,tab,sub);await p.waitForTimeout(500);await p.screenshot({path:out});await b.close()})()
