const assert = require('node:assert/strict');
const { open, go, chromium } = require('./walk.cjs');
const {execFileSync} = require('node:child_process');
const path = require('node:path');

(async () => {
    const browser = await chromium.launch();
    try {
        const page = await open(browser,390,'light');
        if (process.env.PATCH_DATA) {
            const html = execFileSync(process.env.PYTHON||'python3',['-c',"from src.data import patch;from pathlib import Path; print(patch(Path('outputs/Study-Schedule-Pro.html').read_text()))"],{cwd:path.resolve(__dirname,'../..'),maxBuffer:8e6});
            await page.route('**/Study-Schedule-Pro.html',route => route.fulfill({contentType:'text/html',body:html}));
            await page.reload();
            await page.waitForTimeout(900);
        }
        const check = await page.evaluate(() => {
            localStorage.setItem('study_subjects_v1',JSON.stringify([{code:'DATA TEST',weeklyHours:4}]));
            localStorage.setItem('study_custom_timer',JSON.stringify({work:45,process:15,break:8}));
            localStorage.setItem('studypro_v7_srs',JSON.stringify({'DATA TEST':{1:{id:1,front:'question',back:'answer'}}}));
            localStorage.setItem('scheduleState_v4',JSON.stringify({currentDay:'monday',slotsByDay:{monday:[{time:'10:00-11:00',activity:'DATA TEST',type:'study'}]}}));
            localStorage.setItem('settings_v4',JSON.stringify({themeMode:'light'}));
            localStorage.setItem('shopping_list_v1','[]');
            localStorage.setItem('deviceId','not-for-export');
            const data = studyBackup.payload();
            const values = studyBackup.prepare(data);
            const valid = values.study_subjects_v1 && values.study_custom_timer && values.studypro_v7_srs && values.scheduleState_v4;
            let invalidRejected = false;
            const corrupt = structuredClone(data);
            corrupt.storage.todosState_v4 = '{"todos":{}}';
            try { studyBackup.prepare(corrupt); } catch (_) { invalidRejected = true; }
            const unchanged = localStorage.getItem('study_subjects_v1') === data.storage.study_subjects_v1;
            const legacy = studyBackup.prepare({version:'5.0',exported:'2026-12-19',todos:[{id:1,task:'Legacy task',subject:'Other'}],settings:{themeMode:'dark'}});
            studyBackup.apply(legacy);
            const legacyTask = JSON.parse(localStorage.getItem('todosState_v4')).todos[0].task;
            const legacyKept = localStorage.getItem('studypro_v7_srs') === data.storage.studypro_v7_srs;
            studyBackup.apply(values);
            return {valid:!!valid, invalidRejected, unchanged, legacyTask, legacyKept, excludes:!Object.hasOwn(data.storage,'deviceId')&&!Object.hasOwn(data.storage,'shopping_list_v1')};
        });
        assert.deepEqual(check,{valid:true,invalidRejected:true,unchanged:true,legacyTask:'Legacy task',legacyKept:true,excludes:true});
        await page.evaluate(()=> {
            localStorage.setItem('exams_v1','{}');
            localStorage.setItem('attendanceState_v1','{"subjects":1}');
            localStorage.setItem('todosState_v4','{"todos":{}}');
        });
        await page.reload();
        await page.waitForTimeout(900);
        assert.ok(await page.evaluate(()=>studyBackup.payload().recovery.some(entry=>entry.key==='todosState_v4'&&entry.raw==='{"todos":{}}')));
        await go(page,'plan','exams');
        await go(page,'plan','attendance');
        await go(page,'plan','todos');
        await go(page,'more','settings');
        const download = page.waitForEvent('download');
        await page.evaluate(()=> exportData());
        assert.match((await download).suggestedFilename(),/study-app-backup-.*\.json/);
        const restored = await page.evaluate(()=> {
            const backup = studyBackup.payload();
            backup.storage.quickNotes_v1 = JSON.stringify([{id:365,text:'restored note',subject:'Other',createdAt:new Date().toISOString()}]);
            return JSON.stringify(backup);
        });
        const chooser = page.waitForEvent('filechooser');
        await page.evaluate(()=> importData());
        await (await chooser).setFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(restored)});
        await Promise.all([page.waitForEvent('load'), page.locator('dialog[open]').getByRole('button',{name:'Replace',exact:true}).click()]);
        await page.waitForTimeout(900);
        assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('quickNotes_v1'))[0].text),'restored note');
        assert.ok(await page.evaluate(async()=>(await Study.device.get('points')).some(p=>p.label==='Before importing a backup')));
        await page.evaluate(()=> { clearAllData(); });
        await page.locator('dialog[open]').getByLabel('Type DELETE to confirm').fill('DELETE');
        const preReset = page.waitForEvent('download');
        await Promise.all([page.waitForEvent('load'), page.locator('dialog[open]').getByRole('button',{name:'Clear everything',exact:true}).click()]);
        assert.match((await preReset).suggestedFilename(),/^study-before-reset-/);
        await page.waitForTimeout(900);
        assert.equal(await page.evaluate(()=>localStorage.getItem('quickNotes_v1')),null);
        assert.equal(await page.evaluate(()=>localStorage.getItem('shopping_list_v1')),'[]');
        console.log('PASS backup completeness, validation, legacy merge, malformed startup recovery, actual download, restore and scoped reset');
    } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
