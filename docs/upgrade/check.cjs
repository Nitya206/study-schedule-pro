const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const cp = require('node:child_process');
const {Linter} = require('eslint');
const root = path.resolve(__dirname, '../..');
const outputs = path.join(root, 'outputs');
const original = path.join(__dirname, 'original.html');
// STUDY_FILE checks another build. Set STUDY_ONLY to the features it holds.
const draft = process.env.STUDY_FILE;
const current = draft || path.join(outputs, 'Study-Schedule-Pro.html');
delete process.env.STUDY_OUT;

function scripts(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(m => !/\bsrc\s*=|type\s*=\s*['"](?:application\/ld\+json|application\/json)/i.test(m[1]))
    .filter(m => m[2].trim())
    .map(m => ({text:m[2], module:/type\s*=\s*['"]module/i.test(m[1]), line:html.slice(0,m.index).split('\n').length}));
}

let errorCount = 0;
let scriptCount = 0;

// Exercise the real assembler without changing the distributed app.
const buildDir=fs.mkdtempSync(path.join(__dirname,'build-check-'));
try {
  fs.copyFileSync(path.join(root,'build.py'),path.join(buildDir,'build.py'));
  fs.cpSync(path.join(root,'src'),path.join(buildDir,'src'),{recursive:true});
  fs.mkdirSync(path.join(buildDir,'docs','upgrade'),{recursive:true});
  fs.mkdirSync(path.join(buildDir,'outputs'));
  fs.copyFileSync(original,path.join(buildDir,'docs','upgrade','original.html'));
  fs.symlinkSync(path.join(__dirname,'node_modules'),path.join(buildDir,'docs','upgrade','node_modules'),'dir');
  cp.execFileSync(process.env.PYTHON||'python3',[path.join(buildDir,'build.py')],{cwd:buildDir,stdio:'inherit'});
  const rebuilt=fs.readFileSync(path.join(buildDir,'outputs','Study-Schedule-Pro.html'));
  const exact=rebuilt.equals(fs.readFileSync(current));
  console.log('Assembly: isolated build succeeds; published HTML matches source:',exact);
  if(!exact) errorCount++;
} catch(error) {
  console.error('Assembly failed:',error.message); errorCount++;
} finally { fs.rmSync(buildDir,{recursive:true,force:true}); }

for (const filename of fs.readdirSync(outputs).filter(f => /\.(?:html|js)$/.test(f))) {
  const text = fs.readFileSync(filename==='Study-Schedule-Pro.html'?current:path.join(outputs,filename),'utf8');
  const parts = filename.endsWith('.js') ? [{text,line:1}] : scripts(text);
  for (const part of parts) {
    try { if (part.module) { const messages = new Linter().verify(part.text,{ languageOptions:{ecmaVersion:2023,sourceType:"module"},rules:{} }); if (messages.some(m=>m.fatal)) throw new Error(messages[0].message); } else new vm.Script(part.text, { filename, lineOffset:part.line-1 }); scriptCount++; }
    catch(error) { console.error(error.message, filename, part.line); errorCount++; }
  }
}
console.log('Syntax/build:',scriptCount,'scripts parsed; failures:',errorCount);

// Semantic lint of the generated code. Scan all inline JS as one classic global scope
// to preserve callback relationships, then compare stable rule/message fingerprints.
const browserGlobals = Object.fromEntries(
  'window document localStorage sessionStorage navigator history location console setTimeout clearTimeout setInterval clearInterval alert prompt confirm fetch URL URLSearchParams AbortController Element HTMLElement HTMLLabelElement HTMLButtonElement HTMLInputElement HTMLSelectElement Node Event CustomEvent MutationObserver IntersectionObserver ResizeObserver requestAnimationFrame cancelAnimationFrame scrollTo scrollY innerWidth innerHeight matchMedia performance atob btoa Blob File FileReader FormData Notification Audio AudioContext webkitAudioContext addEventListener removeEventListener indexedDB crypto self visualViewport Image DOMParser getComputedStyle CSS Option TextDecoder TextEncoder Worker caches structuredClone'.split(' ').map(name=>[name,'readonly'])
);
const linter = new Linter();
const rules = {
  'no-undef':'error',
  'no-unreachable':'error',
  'no-dupe-keys':'error',
  'no-dupe-args':'error',
  'no-invalid-regexp':'error',
  'no-unsafe-finally':'error',
  'no-unsafe-optional-chaining':'error',
  'no-cond-assign':['error','except-parens'],
  'use-isnan':'error',
  'valid-typeof':'error',
  'no-constant-binary-expression':'error',
  'no-self-assign':'error',
  'no-sparse-arrays':'error',
  'no-compare-neg-zero':'error',
  'no-setter-return':'error'
};
const lint = file => {
  const code = scripts(fs.readFileSync(file,'utf8')).map(p=>p.text).join('\n');
  const exposed = Object.fromEntries([...code.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)].map(m=>[m[1],'writable']));
  return linter.verify(code, {
  languageOptions:{ecmaVersion:2023, sourceType:'script',globals:{...browserGlobals,queueMicrotask:'readonly',Storage:'readonly',...exposed}},
  rules
});
};
const baseline = lint(original);
const after = lint(current);
const counts = {};
for (const m of baseline) counts[m.ruleId+' '+m.message] = (counts[m.ruleId+' '+m.message]||0)+1;
const newLint = after.filter(m=>{
  const key = m.ruleId+' '+m.message;
  if (counts[key]) { counts[key]--; return false; }
  return true;
});
console.log('ESLint errors: baseline',baseline.length,'current',after.length,'new',newLint.length);
for (const m of newLint) console.log(m.ruleId,m.line,m.message);
errorCount += newLint.length;
// TypeScript's allowJs/checkJs is a genuine whole-app check. The legacy page
// has hundreds of structural DOM and untyped-global diagnostics, so retain
// complete evidence and report the differential independently of lint.
const tsc = path.join(__dirname,'node_modules','.bin','tsc');
// Literal getElementById calls can know the concrete DOM type from the HTML.
// Conflicting IDs and elements with dynamic identifiers retain native DOM typing.
function domContracts(html,filename) {
  const mapping = new Map();
  const types = {input:'HTMLInputElement',textarea:'HTMLTextAreaElement',select:'HTMLSelectElement',button:'HTMLButtonElement',dialog:'HTMLDialogElement',canvas:'HTMLCanvasElement',form:'HTMLFormElement',a:'HTMLAnchorElement',img:'HTMLImageElement'};
  for(const match of html.matchAll(/<(input|textarea|select|button|dialog|canvas|form|a|img)\b[^>]*?\bid\s*=\s*["']([\w-]+)["'][^>]*>/gi)) {
    const tag = match[1].toLowerCase(), id = match[2], type = types[tag];
    if(!mapping.has(id))mapping.set(id,type);
    else if(mapping.get(id)!==type)mapping.set(id,null);
  }
  // Verify the ID has no other HTML element variant anywhere in the source.
  for(const match of html.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*?\bid\s*=\s*["']([\w-]+)["'][^>]*>/gi)) {
    if(mapping.has(match[2]) && mapping.get(match[2])!==types[match[1].toLowerCase()])mapping.set(match[2],null);
  }
  const entries=[...mapping].filter(([,type])=>type).map(([id,type]) =>
    '  getElementById(elementId: '+JSON.stringify(id)+'): '+type+' | null;');
  fs.writeFileSync(filename,'interface Document {\n'+entries.join('\n')+'\n}\n');
}
const typecheck = (label,source) => {
  const js = path.join(__dirname,'typecheck-'+label+'.js');
  const log = path.join(__dirname,'typecheck-'+label+'.log');
  fs.writeFileSync(js,scripts(fs.readFileSync(source,'utf8')).map(p=>p.text).join('\n'));
  const contracts = path.join(__dirname,'contracts.d.ts');
  const dom = path.join(__dirname,'typecheck-'+label+'-dom.d.ts');
  domContracts(fs.readFileSync(source,'utf8'),dom);
  const result = cp.spawnSync(tsc,['--allowJs','--checkJs','--noEmit','--strict','false','--skipLibCheck',
      '--target','ES2023','--lib','es2023,dom,dom.iterable','--pretty','false',contracts,dom,js],{encoding:'utf8',maxBuffer:8*1024*1024});
  const output = (result.stdout||'')+(result.stderr||'');
  fs.writeFileSync(log,output);
  if(result.error || (result.status && !/error TS\d+:/.test(output))) throw result.error||new Error(output);
  return [...output.matchAll(/error TS(\d+): ([^\n]+)/g)].map(m=>'TS'+m[1]+': '+m[2].trim());
};
const beforeTypes=typecheck('original',original);
const afterTypes=typecheck(draft?'draft':'current',current);
console.log('TypeScript diagnostics:',beforeTypes.length,'baseline,',afterTypes.length,'current. Full logs saved.');
if (afterTypes.length) console.log('TypeScript check remains incomplete. Run with --strict-types to enforce a zero-diagnostic gate.');
if (errorCount || (process.argv.includes('--strict-types')&&afterTypes.length)) process.exitCode=1;

// This extracts the actual distributed backup/recovery implementation, with
// two typed boundary functions from the legacy application runtime.
const backupScript = fs.readFileSync(current,'utf8').match(/<script id="study-backup-and-recovery">([\s\S]*?)<\/script>/);
if (!backupScript) throw new Error('Backup and recovery script is missing');
const backupJS = path.join(__dirname,'typecheck-backup.js');
const backupGlobals = path.join(__dirname,'typecheck-backup-globals.d.ts');
fs.writeFileSync(backupJS,backupScript[1]);
fs.writeFileSync(backupGlobals,'declare function showToast(message: string, type?: string): void;\ndeclare function localDate(date?: Date): string;\n');
const strictBackup = cp.spawnSync(tsc,['--allowJs','--checkJs','--noEmit','--strict','--target','ES2023',
  '--lib','es2023,dom,dom.iterable','--pretty','false',path.join(__dirname,'contracts.d.ts'),backupGlobals,backupJS],{encoding:'utf8'});
fs.writeFileSync(path.join(__dirname,'typecheck-backup.log'),strictBackup.stdout+strictBackup.stderr);
console.log('TypeScript strict backup/recovery contract:', strictBackup.status === 0 ? 'PASS' : 'FAIL');
if(strictBackup.status !== 0){ console.log(strictBackup.stdout+strictBackup.stderr); process.exitCode=1; }
