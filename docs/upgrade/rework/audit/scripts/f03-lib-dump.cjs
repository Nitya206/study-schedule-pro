const {w,fresh,T,iso}=require('./f03lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await w.chromium.launch()
for(const width of [1440,390]){
const p=await fresh(b,width,'tmpx',{video:false,todos:[T('Implement BST insertion','CSE205',{priority:'High',dueDate:iso(-2),estimatedMinutes:45}),T('Optics tutorial','PHY110',{dueDate:iso(0)})]})
await p.screenshot({path:S+'lib-'+width+'.png',fullPage:true})
console.log(width,await p.evaluate(()=>[...document.querySelectorAll('#todosContent details')].map(d=>d.className+' open='+d.open+' summary='+d.querySelector('summary').innerText+' btns='+[...d.querySelectorAll('button')].filter(b=>b.offsetParent).length)))
console.log(await p.evaluate(()=>{const d=[...document.querySelectorAll('#todosContent details')].find(d=>/More filters/.test(d.innerText));return d?d.className+' '+d.open+' parent:'+d.parentElement.id+' | '+[...d.querySelectorAll('button')].map(x=>x.innerText.trim()).join(',') :'none'}))
await p.context().close()}
await b.close()})()
