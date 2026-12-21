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
        await page.getByRole('button',{name:'Plan',exact:true}).last().click();
        await page.getByRole('button',{name:'Plan',exact:true}).last().click();
        assert.equal(await page.evaluate(id=>todos.filter(t=>t.examPlanId===id).length,exam),4);
        assert.equal(await page.evaluate(id=>todos.filter(t=>t.examPlanId===id).every(t=>['high','medium'].includes(t.priority)),exam),true);
        await page.getByRole('button',{name:'Topics',exact:true}).click();
        await page.locator('#newTopicInput').fill('Vector <b>algebra</b>');
        await page.locator('#newTopicInput').press('Enter');
        assert.equal(await page.locator('#examTopicsModal').count(),1);
        assert.equal(await page.locator('#examTopicsList b').count(),0);
        await page.locator('#examTopicsList input[type=checkbox]').check();
        assert.equal(await page.evaluate(()=>exams.find(e=>e.id===100010).topics[0].done),true);
        await page.locator('#examTopicsModal .auth-modal-close').click();
        await go(page, 'plan', 'attendance');
        await page.locator('#subjectName').fill('Physics');
        await page.locator('#presentCount').fill('-1');
        await page.locator('#totalCount').fill('10');
        await page.locator('.track-btn').click();
        assert.equal(await page.evaluate(()=>attendanceState.subjects.some(x=>x.name==='Physics')),false);
        await page.locator('#presentCount').fill('8');
        await page.locator('#goalPercent').fill('90');
        assert.match(await page.locator('#attendancePreview').innerText(),/80.0%/);
        await page.locator('.track-btn').click();
        assert.equal(await page.evaluate(()=>attendanceState.subjects.some(x=>x.name==='Physics'&&x.present===8&&x.total===10)),true);
        await go(page, 'plan', 'marks');
        const marks = await page.evaluate(()=>{
            const subj={id:100012,name:'Physics',credits:4,grade:null,components:[{id:100013,label:'Exam',weight:50,scored:40,total:50}]};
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
