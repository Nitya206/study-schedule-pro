const fs=require('fs'),vm=require('node:vm')
const page=fs.readFileSync(__dirname+'/../../outputs/Study-Schedule-Pro.html','utf8')
let n=0
for(const [,code] of page.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)){
 if(code.trim())new vm.Script(code,{filename:'inline-'+(++n)})
}
console.log(n,'inline scripts compiled')
