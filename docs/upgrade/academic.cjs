const assert = require('node:assert/strict');
const { open, go, chromium } = require('./walk.cjs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

(async () => {
    const browser = await chromium.launch();
    try {
        const page = await open(browser, 390, 'light');
        if (process.env.PATCH_ACADEMIC) {
            const root = path.resolve(__dirname, '../..');
            const html = execFileSync(process.env.PYTHON||'python3', ['-c', "from src.academic import patch;from pathlib import Path; print(patch(Path('outputs/Study-Schedule-Pro.html').read_text()))"], {cwd: root, maxBuffer: 8e6});
            await page.route('**/Study-Schedule-Pro.html', route => route.fulfill({contentType:'text/html', body:html}));
            await page.reload();
            await page.waitForTimeout(900);
        }
        await go(page, 'plan', 'exams');
        const exam = await page.evaluate(() => {
            const date = new Date(); date.setDate(date.getDate() + 12);
            const exam = {id: 100010, subject: 'Testing', name:'Testing exam', date:localDate(date), cat:'regular', v:2};
            exams.push(exam);
            saveExams(); renderExamCountdown();
            return exam.id;
        });
        await page.locator('[data-plan="100010"]').click();
        await page.locator('dialog[open] [data-mode=classic]').click();
        await page.locator('dialog[open] footer .primary').click();
        assert.equal(await page.locator('[data-plan="100010"]').count(),0);
        await page.evaluate(id=>createExamStudyPlan(id),exam);
        assert.match(await page.locator('dialog[open]').innerText(),/Everything here is already planned/);
        assert.equal(await page.locator('dialog[open] footer .primary').count(),0);
        await page.locator('dialog[open] .st-close').click();
        assert.equal(await page.evaluate(id=>todos.filter(t=>t.examPlanId===id).length,exam),4);
        assert.equal(await page.evaluate(id=>todos.filter(t=>t.examPlanId===id).every(t=>['high','medium'].includes(String(t.priority).toLowerCase())),exam),true);
        await page.locator('[data-topics="100010"]').last().click();
        await page.locator('[data-newtopic="100010"]').fill('Vector <b>algebra</b>');
        await page.locator('[data-newtopic="100010"]').press('Enter');
        assert.equal(await page.locator('dialog[open]').count(),1);
        assert.equal(await page.locator('.f05-topic b').count(),0);
        assert.ok(await page.locator('.f05-topic').filter({hasText:'Vector <b>algebra</b>'}).count());
        await page.locator('.f05-topic input[type=checkbox]').check();
        assert.equal(await page.evaluate(()=>exams.find(e=>e.id===100010).topics[0].done),true);
        await page.locator('dialog[open] .st-close').click();
        await go(page, 'plan', 'attendance');
        await page.locator('[data-feature=F06] [data-do=add]').first().click();
        await page.locator('dialog[open] select[name=code]').selectOption('__new');
        const subjDlg = page.locator('dialog[open]').last();
        await subjDlg.locator('input').first().fill('Physics');
        await subjDlg.locator('footer .primary').click();
        const addDlg = page.locator('dialog[open]').last();
        await addDlg.locator('input[name=present]').fill('-1');
        await addDlg.locator('input[name=held]').fill('10');
        await addDlg.locator('footer .primary').click();
        assert.equal(await page.evaluate(()=>attendanceState.subjects.some(x=>x.name==='Physics')),false);
        await addDlg.locator('input[name=present]').fill('8');
        await addDlg.locator('input[name=goal]').fill('90');
        await addDlg.locator('footer .primary').click();
        assert.equal(await page.evaluate(()=>attendanceState.subjects.some(x=>x.name==='Physics'&&x.present===8&&x.total===10)),true);
        assert.match(await page.locator('.f06-course').first().innerText(),/80\.0%/);
        await go(page, 'plan', 'marks');
        const marks = await page.evaluate(()=>{
            const subj={id:100012,name:'Physics',credits:4,grade:null,components:[{id:100013,label:'End Term',weight:50,scored:40,total:50}]};
            const sem={id:100011,name:'Term',subjects:[subj]};
            marksState.semesters.push(sem);
            const incomplete=marksEffectiveGrade(subj);
            const bad=updateComponent(sem.id,subj.id,subj.components[0].id,'scored','60');
            const retained=subj.components[0].scored;
            updateComponent(sem.id,subj.id,subj.components[0].id,'weight','100');
            return {incomplete,bad,retained,complete:marksSubjectProgress(subj).complete,grade:marksEffectiveGrade(subj)};
        });
        assert.equal(marks.incomplete,null);
        assert.equal(marks.bad,false);
        assert.equal(marks.retained,40);
        assert.equal(marks.complete,true);
        assert.ok(marks.grade);
        await page.reload();
        await page.waitForTimeout(900);
        assert.equal(await page.evaluate(()=>attendanceState.subjects.some(s=>s.name==='Physics')&&exams.find(e=>e.id===100010).topics[0].done),true);
        console.log('Academic checks passed: duplicate plans, topics, invalid attendance, live preview, marks, persistence.');
    } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
