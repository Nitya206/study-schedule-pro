const {chromium,open,go}=require('./walk.cjs')
;(async()=>{let b=await chromium.launch();try{let p=await open(b,1440,'light');await go(p,'plan','schedule')
console.log(await p.evaluate(()=>[...document.querySelectorAll('.mast-inner,#mast,#main-content,#scheduleSection,#scheduleSection .section-title,#scheduleSection .section-header-collapsible,#scheduleContent,#scheduleContent>div,#v8SubNavWrap,#v8NavTools,#v8Today')].map(e=>{let c=getComputedStyle(e);return [e.id||e.className,e.parentElement.id||e.parentElement.className,c.display,c.margin,c.padding,c.color,c.fontSize,c.width,c.background.slice(0,80)]})))
}finally{await b.close()}})()
