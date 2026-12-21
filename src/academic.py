"""Academic record improvements: exam planning, attendance and grade validation."""


def patch(s):
    # Plan creation is idempotent for a given exam and also recognizes legacy plans.
    s = s.replace(
        """            tasks.forEach(task => {
                const dueDate = new Date(examDate); dueDate.setDate(dueDate.getDate() - task.daysBefore);""",
        """            if (todos.some(task => task.examPlanId === examId)) {
                showToast('A study plan already exists for this exam', 'info');
                return;
            }
            let added = 0;
            tasks.forEach((task, index) => {
                const dueDate = new Date(examDate); dueDate.setDate(dueDate.getDate() - task.daysBefore);
                const date = localDate(dueDate);
                const existing = todos.find(t => !t.examPlanId && t.task === task.text && t.dueDate === date);
                if (existing) {
                    existing.examPlanId = examId;
                    existing.examPlanStep = index;
                    return;
                }
                added++;""")
    s = s.replace(
        """todos.push({ id: Date.now() + Math.random(), task: task.text, subject: allocation[exam.subject] ? exam.subject : 'Other', priority: task.daysBefore <= 2 ? 'High' : 'Medium', dueDate: localDate(dueDate), completed: false, accumulatedSeconds: 0, createdAt: new Date().toISOString(), subtasks: [] });""",
        """todos.push({
                    id: Date.now() + Math.random(), task: task.text,
                    subject: allocation[exam.subject] ? exam.subject : 'Other',
                    kind: 'study', priority: task.daysBefore <= 2 ? 'high' : 'medium',
                    dueDate: date, dueWindow: null, dueTime: null, estimatedMinutes: null,
                    recurring: null, category: null, completed: false, accumulatedSeconds: 0,
                    lastStartTime: null, createdAt: new Date().toISOString(), subtasks: [],
                    sessionNotes: [], sessionRatings: [], isFocusTodo: false,
                    examPlanId: examId, examPlanStep: index
                });""")
    s = s.replace("showToast(`Created ${tasks.length} study tasks!`, 'success');",
                  """showToast(added ? `Created ${added} study task${added === 1 ? '' : 's'}` : 'A study plan already exists for this exam',
                added ? 'success' : 'info');""")
    # Surface the existing checklist, fix string/numeric ID mismatch and repeated modal creation.
    s = s.replace(
        """<button class="exam-btn" onclick="createExamStudyPlan(${exam.id})">📋 Plan</button>${n.tools}""",
        """<button class="exam-btn" onclick="showExamTopicsChecklist(${exam.id})">Topics${exam.topics?.length ? ' '+exam.topics.filter(t=>t.done).length+'/'+exam.topics.length : ''}</button><button class="exam-btn" onclick="createExamStudyPlan(${exam.id})">Plan</button>${n.tools}""")
    start = s.index("        function showExamTopicsChecklist(examId)")
    end = s.index("        // Initialize app", start)
    topics = s[start:end]
    topics = topics.replace("e.id === examId", "String(e.id) === String(examId)")
    topics = topics.replace("            const modal = document.createElement('div');", """            const existingModal = document.getElementById('examTopicsModal');
            if (existingModal) existingModal.remove();
            const modal = document.createElement('div');""")
    topics = topics.replace("${exam.subject} Exam", "${examEsc(exam.subject)} Exam")
    topics = topics.replace('id="newTopicInput" class="setting-input"', 'id="newTopicInput" aria-label="New topic" onkeydown="if(event.key===\'Enter\'){event.preventDefault();addExamTopic(\'${examId}\')}" class="setting-input"')
    topics = topics.replace('type="checkbox" ${topic.done', 'type="checkbox" aria-label="Complete ${examEsc(topic.name)}" ${topic.done')
    topics = topics.replace("${topic.name}</span>", "${examEsc(topic.name)}</span>")
    topics = topics.replace("<button onclick=\"removeExamTopic", "<button aria-label=\"Remove ${examEsc(topic.name)}\" onclick=\"removeExamTopic")
    topics = topics.replace("            document.body.appendChild(modal);", "            document.body.appendChild(modal);")
    topics = topics.replace("                saveExams();", "                saveExams();\n                renderExamCountdown();")
    topics = topics.replace("                input.value = '';\n                showExamTopicsChecklist(examId);", "                showExamTopicsChecklist(examId);\n                document.getElementById('newTopicInput')?.focus();")
    s = s[:start] + topics + s[end:]
    # Track valid baseline counts and give immediate preview of the attendance calculation.
    s = s.replace('id="presentCount" value="0" min="0"', 'id="presentCount" aria-label="Classes attended" value="0" min="0" step="1"')
    s = s.replace('id="totalCount" value="0" min="0"', 'id="totalCount" aria-label="Classes held" value="0" min="0" step="1"')
    s = s.replace('id="goalPercent" value="85" min="0" max="100"', 'id="goalPercent" aria-label="Goal attendance percentage" value="85" min="0" max="100" step="1"')
    s = s.replace('onchange="updateAttendancePreview()"', 'oninput="updateAttendancePreview()"')
    s = s.replace('''                            <button class="track-btn" onclick="trackSubject()">''', '''                            <p id="attendancePreview" role="status" class="attendance-preview">Enter your attendance so far.</p>
                            <button class="track-btn" onclick="trackSubject()">''')
    s = s.replace('''            // This function can be used to show live preview if needed''', '''            const present = document.getElementById('presentCount').valueAsNumber;
            const total = document.getElementById('totalCount').valueAsNumber;
            const goal = document.getElementById('goalPercent').valueAsNumber;
            const preview = document.getElementById('attendancePreview');
            const valid = Number.isSafeInteger(present) && Number.isSafeInteger(total) &&
                present >= 0 && total >= present && Number.isFinite(goal) && goal >= 0 && goal <= 100;
            preview.textContent = !valid ? 'Enter whole class counts and a goal from 0 to 100%. Attended cannot exceed held.'
                : total === 0 ? 'No classes yet. Your attendance will update as you check in.'
                : `${(100 * present / total).toFixed(1)}% attendance · ${100 * present / total >= goal ? 'at or above' : 'below'} your ${goal}% goal`;
            preview.classList.toggle('invalid', !valid);
            return valid;''')
    s = s.replace('''            const present = parseInt(document.getElementById('presentCount').value) || 0;
            const total = parseInt(document.getElementById('totalCount').value) || 0;
            const goal = parseInt(document.getElementById('goalPercent').value) || 85;''',
        '''            if (!updateAttendancePreview()) {
                showToast('Check the attendance counts and goal', 'error');
                return;
            }
            const present = document.getElementById('presentCount').valueAsNumber;
            const total = document.getElementById('totalCount').valueAsNumber;
            const goal = document.getElementById('goalPercent').valueAsNumber;''')
    s = s.replace("""            showToast(`Tracking ${subjectName}`, 'success');""", """            updateAttendancePreview();
            renderAttendanceCheckIn();
            showToast(`Tracking ${subjectName}`, 'success');""")
    s = s.replace("const num = parseInt(numClasses);\n            if (isNaN(num) || num <= 0)", "const num = Number(numClasses);\n            if (!Number.isSafeInteger(num) || num <= 0)")
    s = s.replace('>${subject.name}</div>', '>${marksEscapeHtml(subject.name)}</div>')
    # Incomplete or inconsistent weights cannot yield a complete automatic grade.
    s = s.replace("complete: comps.length > 0 && pendingWeight === 0,", "complete: comps.length > 0 && pendingWeight === 0 && Math.abs(totalWeight - 100) <= .01,")
    s = s.replace("if (isNaN(scored) || isNaN(total) || total <= 0) return 0;", "if (!Number.isFinite(scored) || !Number.isFinite(total) || total <= 0 || scored < 0 || scored > total || !Number.isFinite(weight) || weight < 0 || weight > 100) return 0;")
    s = s.replace("&& parseFloat(c.total) > 0;", """&& Number.isFinite(Number(c.scored)) && Number.isFinite(Number(c.total))
                && Number(c.total) > 0 && Number(c.scored) >= 0 && Number(c.scored) <= Number(c.total)
                && Number.isFinite(Number(c.weight)) && Number(c.weight) >= 0 && Number(c.weight) <= 100;""")
    s = s.replace("function updateComponent(semId, subjId, compId, field, value) {", "function updateComponent(semId, subjId, compId, field, value, input) {")
    s = s.replace("""                const v = value === '' ? null : parseFloat(value);
                comp[field] = (v === null || isNaN(v)) ? null : v;
            }
            saveMarksState(); renderMarks();
        }

        function addComponent""", """                const v = value === '' ? null : Number(value);
                let error = '';
                if (v !== null) {
                    if (!Number.isFinite(v) || v < 0) error = 'Enter a valid nonnegative number';
                    else if (field === 'weight' && v > 100) error = 'Weight must be between 0 and 100';
                    else if (field === 'total' && (v <= 0 || (comp.scored != null && v < Number(comp.scored)))) error = 'Total must be positive and at least the score';
                    else if (field === 'scored' && comp.total != null && v > Number(comp.total)) error = 'Score cannot exceed total marks';
                }
                if (error) {
                    showToast(error, 'warning');
                    if (input) input.value = comp[field] ?? '';
                    return false;
                }
                comp[field] = v;
            }
            saveMarksState();
            if (!input) { renderMarks(); return true; }
            // Blur completes before regeneration, allowing the next focused field to survive.
            setTimeout(() => {
                const active = document.activeElement;
                const key = active?.dataset?.marksField;
                renderMarks();
                if (key) document.querySelector('[data-marks-field="' + key + '"]')?.focus({preventScroll: true});
            }, 0);
            return true;
        }

        function addComponent""")
    for field, label in [('label','Component name'),('weight','Weight percentage'),('scored','Marks scored'),('total','Marks out of')]:
        old = f"""onchange="updateComponent(${{sem.id}}, ${{subj.id}}, ${{c.id}}, '{field}', this.value)" """
        new = f"""data-marks-field="${{sem.id}}-${{subj.id}}-${{c.id}}-{field}" aria-label="{label}" onchange="updateComponent(${{sem.id}}, ${{subj.id}}, ${{c.id}}, '{field}', this.value, this)" """
        # label has no trailing whitespace in source.
        s = s.replace(old.rstrip(), new.rstrip())
    s = s.replace("""Weightages add up to ${p.totalWeight.toFixed(0)}, not 100 — totals will be off until you fix that.""",
                  """Weights total ${p.totalWeight.toFixed(1)}%. Adjust them to 100% to calculate the automatic grade.""")
    s = s.replace("""if (isNaN(v) || v < 0) { showToast('Enter valid credits'""", """if (!Number.isFinite(v) || v < 0) { showToast('Enter valid credits'""")
    return s.replace('</head>', ACADEMIC_CSS + '</head>', 1)


ACADEMIC_CSS = """
<style>
@layer studio {
#examSection :is(.exam-card,.exam-strip,.exam-past,.exam-bar),
#attendanceSection :is(.attendance-card,.tracked-subject-card),
#marksSection :is(.marks-editor,.marks-semester-card,.marks-overall-summary) {
    background:var(--panel)!important;
    color:var(--ink)!important;
    border-color:var(--line)!important;
    box-shadow:var(--shade)!important;
}
#examSection :is(.exam-strip-name,.exam-subject,.exam-strip-title b), #attendanceSection .subject-name {
    color:var(--ink)!important;
    font-weight:650!important;
}
#examSection :is(.exam-strip-when,.exam-strip-label,.exam-date,.exam-label),
#attendanceSection .input-group-attendance label,#attendanceSection .stat-group-attendance label {
    color:var(--muted)!important;
    font-size:12px!important;
}
#examSection .exam-btn,#attendanceSection .track-btn {
    min-height:38px!important;
    border-radius:10px!important;
}
#examSection .exam-btn {background:var(--well)!important;color:var(--ink)!important;border:1px solid var(--line)!important}
#attendanceSection .track-btn {background:var(--action)!important;color:#fff!important;font-weight:650!important}
#attendanceSection .attendance-preview {color:var(--muted)!important;margin:8px 0!important;font-size:13px!important;line-height:1.5!important}
#attendanceSection .attendance-preview.invalid {color:var(--status-danger)!important}
#marksSection .marks-warn {padding:10px 12px!important;border-radius:10px!important;background:var(--wash)!important;color:var(--ink)!important;font-size:13px!important}
#marksSection .marks-comp-table input {min-width:64px!important}
#marksSection .marks-comp-table .comp-label {min-width:110px!important}
#examTopicsModal .auth-modal-content input[type=checkbox] {width:22px;height:22px;flex:none}
#examTopicsModal .auth-modal-content #examTopicsList span {overflow-wrap:anywhere}
@media(max-width:650px) {
    #examSection .exam-strip {grid-template-columns:minmax(0,1fr) auto!important;gap:8px!important}
    #examSection .exam-strip-actions {grid-column:1/-1;justify-content:flex-start!important;flex-wrap:wrap}
    #examSection .exam-strip-name {white-space:normal!important;overflow-wrap:anywhere}
    #examSection .exam-strip-title {flex-wrap:wrap}
    #attendanceSection .attendance-input-row {gap:16px!important}
    #marksSection .marks-editor-head {flex-wrap:wrap!important}
    #marksSection .marks-editor-head > span {flex-wrap:wrap!important}
}
}
</style>
"""
