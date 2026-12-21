"""Keep review data intact and improve the loops for cards, logs and recovery."""
import re

def patch(s):
    def replace(a,b):
        nonlocal s
        if a not in s:
            raise ValueError('Review anchor missing: '+a[:100])
        s=s.replace(a,b,1)
    def between(a,b,new):
        nonlocal s
        i=s.index(a);j=s.index(b,i)
        s=s[:i]+new+s[j:]
    # Each deck survives independently of weekly targets or the active subject catalog.
    replace('const subjects = getActiveSubjects();\n                const today = Date.now();','const subjects = [...new Set([...(typeof subjectList !== "undefined" ? subjectList.map(s=>s.code) : []), "Other", ...Object.keys(v7.srs)])];\n                const today = Date.now();')
    replace('<div class="srs-deck-row" onclick="v7OpenDeck(\'${r.subject}\')">','<button type="button" class="srs-deck-row" onclick="v7OpenDeck(${escapeHtml(JSON.stringify(r.subject))})">')
    replace('<div class="srs-deck-name">${r.subject}</div>','<div class="srs-deck-name">${escapeHtml(r.subject)}</div>')
    replace('>\u0024{r.due} due</span>\n                    </div>','>${r.due} due</span>\n                    </button>')
    for fn in ['v7StartReviewDeck','v7ShowAddCard','v7SaveCard','v7DeleteCard']:
        old=f"{fn}('${{subject}}')"
        new=f"{fn}(${{escapeHtml(JSON.stringify(subject))}})"
        s=s.replace(old,new)
    s=s.replace("v7DeleteCard('${subject}','${c.id}')","v7DeleteCard(${escapeHtml(JSON.stringify(subject))},${escapeHtml(JSON.stringify(c.id))})")
    replace('style="background:none;border:none;color:var(--v7-crit);cursor:pointer;">×','aria-label="Delete flashcard" style="background:none;border:none;color:var(--v7-crit);cursor:pointer;">×')
    replace('<div class="srs-modal" id="srsModal">','<div class="srs-modal" id="srsModal" role="dialog" aria-modal="true" aria-labelledby="srsModalTitle">')
    replace('Click a deck to add cards. Cards surface for review based on SM-2 forgetting curve.','Choose a deck to add cards or review due cards. Use Other for uncategorized notes. Spaced repetition schedules the next review automatically.')
    replace("modal.classList.add('open');\n            }","modal.classList.add('open');\n                modal.querySelector('#srsModalBody button:not(:disabled)')?.focus();\n            }")
    between('                if (!front || !back) { showToast(\'Both sides required\'', '            function v7StartReviewDeck(subject)', '''                if (!createSRSCard(subject,front,back)) return;
                v7OpenDeck(subject);
            }

            function createSRSCard(subject, front, back) {
                front = String(front || '').trim();
                back = String(back || '').trim();
                if (!front || !back) { showToast('Enter both sides of the card', 'warning'); return false; }
                if (!Object.hasOwn(v7.srs, subject)) Object.defineProperty(v7.srs, subject,{value:{}, enumerable:true, writable:true, configurable:true});
                const id = 'c' + Date.now() + Math.random().toString(36).slice(2,8);
                const card = {id, front, back, ef:2.5, interval:0, reps:0, lapses:0, due:Date.now()};
                v7.srs[subject][id] = card;
                try { localStorage.setItem(V7_KEYS.srs, JSON.stringify(v7.srs)); }
                catch(error) { delete v7.srs[subject][id]; showToast('Card could not be saved. Check available storage.', 'error'); return false; }
                renderSRSDecks();
                window.v8Render?.();
                showToast('Card added', 'success');
                return true;
            }

            function v7DeleteCard(subject, id) {
                const card=v7.srs[subject]?.[id];
                if (!card) return;
                delete v7.srs[subject][id];
                save(); renderSRSDecks(); v7OpenDeck(subject);
                showToast('Card deleted','success',{label:'Undo',fn:()=>{
                    v7.srs[subject][id]=card; save(); renderSRSDecks(); window.v8Render?.();
                    if(document.getElementById('srsModal').classList.contains('open'))v7OpenDeck(subject);
                }});
                window.v8Render?.();
            }

''')
    replace('window.v7SaveCard = v7SaveCard;','window.v7SaveCard = v7SaveCard;\n            window.createSRSCard = createSRSCard;')
    replace('const card = v7.srs[subject][cardId];','const card = v7.srs[subject]?.[cardId];')
    replace('<div class="srs-card" onclick="v7FlipCard()">','<div class="srs-card" role="button" tabindex="0" onclick="v7FlipCard()" aria-label="${session.showBack?\'Hide answer\':\'Reveal answer\'}">')
    replace('click to reveal','Reveal answer · Space')
    for rating, n in [('again',0),('hard',1),('good',2),('easy',3)]:
        replace(f'<div class="srs-pile {rating}" data-rating="{n}" onclick="v7RateCard({n})">{rating.title()}<div class="srs-pile-interval">${{intervals[{n}]}}</div></div>',f'<button type="button" class="srs-pile {rating}" data-rating="{n}" onclick="v7RateCard({n})">{rating.title()}<span class="srs-pile-interval">${{intervals[{n}].split(" · ")[1]}}</span></button>')
    replace('tip: drag the card onto a pile, or press 1/2/3/4','Drag the card onto a rating or press 1–4')
    replace('// wire drag-drop on piles','body.querySelector(".srs-card")?.focus({preventScroll:true});\n                // wire drag-drop on piles')
    replace('if (!session) return;\n                const item = session.queue[session.idx];','if (!session || !session.showBack || ![0,1,2,3].includes(rating)) return;\n                const item = session.queue[session.idx];')
    replace('const card = v7.srs[subject][cardId];','const card = v7.srs[subject]?.[cardId];')
    replace("if (e.key === ' ') { e.preventDefault(); v7FlipCard(); }","if (e.target.matches('input,textarea,select,[contenteditable=true]')) return;\n                if (e.key === ' ' && !e.target.matches('button')) { e.preventDefault(); e.stopImmediatePropagation(); v7FlipCard(); }")
    # On finish focus close, and clear stale due counts on all destinations.
    replace('v7.ui.reviewSession = null;\n                    renderSRSDecks();\n                    return;','v7.ui.reviewSession = null;\n                    renderSRSDecks(); window.v8Render?.();\n                    body.querySelector("button")?.focus();\n                    return;')
    replace("document.getElementById('srsModal').classList.remove('open');\n                v7.ui.reviewSession = null;\n                renderSRSDecks();","document.getElementById('srsModal').classList.remove('open');\n                v7.ui.reviewSession = null;\n                renderSRSDecks(); window.v8Render?.();\n                document.querySelector('#srsDeckList button')?.focus();")
    replace('if (card) {\n                    srsRate(card, rating);','if (card) {\n                    srsRate(card, rating);') 
    replace('interval = Math.round(interval * ef * (rating === 1 ? 0.6 : rating === 3 ? 1.3 : 1))','interval = Math.max(1, Math.round(interval * ef * (rating === 1 ? 0.6 : rating === 3 ? 1.3 : 1)))')
    # Quick capture uses the real card creation flow, and stats commit owns the log.
    start=s.index("                if (p.kind === 'log')",s.index('function executeCapture(p)'))
    end=s.index('                return false;\n            }',start)
    s=s[:start]+'''                if (p.kind === 'log') {
                    if(!Object.hasOwn(allocation,p.subject) || !Number.isFinite(p.minutes) || p.minutes<=0 || p.minutes>1440) {
                        showToast('Choose a valid subject and duration','warning'); return false;
                    }
                    commitStats(p.subject, p.minutes * 60);
                    showToast(`Logged ${p.minutes}min on ${p.subject}`, 'success');
                    v8Render();
                    return true;
                }
                if (p.kind === 'card') return window.createSRSCard(p.subject,p.front,p.back);
'''+s[end:]
    replace('if (SUBJ_ALIASES[t]) return SUBJ_ALIASES[t];','if (SUBJ_ALIASES[t] && Object.hasOwn(allocation,SUBJ_ALIASES[t])) return SUBJ_ALIASES[t];\n                const exact = Object.keys(allocation).find(s=>s.toLowerCase()===token.toLowerCase());\n                if(exact)return exact;')
    replace('s.toLowerCase().startsWith(t) && allocation[s].weeklyHours > 0','t && s.toLowerCase().startsWith(t)')
    # Correct calendar comparisons and remaining weekly pace. Use local day keys to avoid ISO UTC rollover.
    between('            // Calculate this week\'s hours\n','            // Update UI\n','''            const today = new Date();
            const startOfWeek = new Date(today.getFullYear(),today.getMonth(),today.getDate());
            const elapsedDays = (today.getDay()-(settings.weekStart==='sunday'?0:1)+7)%7;
            startOfWeek.setDate(startOfWeek.getDate()-elapsedDays);
            const previousWeek = new Date(startOfWeek); previousWeek.setDate(previousWeek.getDate()-7);
            const startKey = localDate(startOfWeek), previousKey=localDate(previousWeek), todayKey=localDate(today);
            let thisWeekHours=0, lastWeekHours=0;
            dailyHistory.forEach(day=>{
                if(day.date>=startKey && day.date<=todayKey) thisWeekHours+=Number(day.hours)||0;
                else if(day.date>=previousKey && day.date<startKey) lastWeekHours+=Number(day.hours)||0;
            });

''')
    between('            const weeklyGoal = settings.weeklyGoal ||','        // ==================== PART 2: DISTRACTION COUNTER', '''            const goal = Number(settings.weeklyGoal) || 0;
            const remaining = Math.max(0,goal-thisWeek);
            const elapsed = (new Date().getDay()-(settings.weekStart==='sunday'?0:1)+7)%7;
            const daysLeft=7-elapsed;
            const required = remaining/daysLeft;
            const expected = goal*elapsed/7;
            planEl.style.display = goal>0 ? 'block' : 'none';
            suggestionEl.textContent = remaining===0 ? 'You reached your weekly study target.' :
                `${remaining.toFixed(1)}h remaining · ${daysLeft} study day${daysLeft===1?'':'s'} left including today · ${required.toFixed(1)}h/day to reach your goal.`+
                (required>12 ? ' Consider adjusting your target to a sustainable pace.' : (thisWeek<expected?' You are below the elapsed-week target.':' You are on pace.'));
        }

        function applyRecoveryPlan() {
            scrollToSection('scheduleSection');
        }

''')
    replace('📋 Deficit Recovery Suggestion','Weekly target pace')
    replace('✨ Apply Plan','Open schedule')
    replace('s.timestamp.startsWith(today)','localDate(new Date(s.timestamp)) === today')
    replace('${session.subject}</div>','${taskEscape(session.subject)}</div>')
    # Full notes history, searchable, paginated, with subject filtering and undo.
    replace("let notesFilter = 'all';","let notesFilter = 'all';\n        let notesLimit=20;")
    replace('if (quickNotes.length > 50) quickNotes = quickNotes.slice(0, 50);','notesLimit=20;')
    replace('const text = input.value.trim();\n            if (!text) { showToast(\'Please enter a note\'','const text = input.value.trim();\n            if (!text) { showToast(\'Please enter a note\'')
    between('        function deleteNote(id) {','        function updateCharCount()', '''        function deleteNote(id) {
            const idx=quickNotes.findIndex(n=>String(n.id)===String(id));
            if(idx<0)return;
            const note=quickNotes.splice(idx,1)[0];
            saveQuickNotes(); renderSubjectNotes();
            showToast('Note deleted','success',{label:'Undo',fn:()=>{
                quickNotes.splice(idx,0,note);saveQuickNotes();renderSubjectNotes();
            }});
        }

        function filterNotesBySubject(subject) {
            notesFilter = subject; notesLimit=20; renderSubjectNotes();
        }
        function findNotes(){notesLimit=20;renderSubjectNotes();}
        function moreNotes(){notesLimit+=20;renderSubjectNotes();}

        function renderSubjectNotes() {
            const container = document.getElementById('subjectNotesList');
            if (!container) return;
            const search=document.getElementById('notesSearch')?.value.trim().toLowerCase() || '';
            const filter=document.getElementById('notesSubjectFilter');
            const subjects=new Set(quickNotes.map(n=>n.subject));
            if(filter)for(const subject of subjects){
                if(![...filter.options].some(o=>o.value===subject))filter.add(new Option(subject,subject));
            }
            const filtered = quickNotes.filter(n=>(notesFilter==='all'||n.subject===notesFilter)&&String(n.text+' '+n.subject).toLowerCase().includes(search));
            if (!filtered.length) {
                container.innerHTML = '<p class="review-empty">'+(quickNotes.length?'No matching notes. Try a different search.':'No notes yet. Capture a thought above.')+'</p>';
                return;
            }
            container.innerHTML = filtered.slice(0, notesLimit).map(note => `
                <div class="subject-note-item">
                    <div class="subject-note-header">
                        <span class="subject-note-subject">${taskEscape(note.subject)}</span>
                        <span class="subject-note-date">${new Date(note.createdAt).toLocaleDateString()}</span>
                        <button type="button" aria-label="Delete note" onclick="deleteNote(${taskEscape(JSON.stringify(note.id))})">×</button>
                    </div>
                    <div class="subject-note-content">${taskEscape(note.text)}</div>
                </div>`).join('')+`<p class="review-empty">Showing ${Math.min(notesLimit,filtered.length)} of ${filtered.length} notes</p>`+
                    (filtered.length>notesLimit?'<button class="btn btn-secondary" onclick="moreNotes()">Show more notes</button>':'');
        }

''')
    replace('id="quickNotesInput" class="quick-notes-textarea"','id="quickNotesInput" maxlength="2000" aria-label="New note" class="quick-notes-textarea"')
    replace('id="notesSubjectFilter" class','id="notesSubjectFilter" aria-label="Filter notes by subject" class')
    replace('id="quickNoteSubject" class','id="quickNoteSubject" aria-label="Note subject" class')
    replace('<div class="subject-notes-list" id="subjectNotesList"','<input type="search" id="notesSearch" aria-label="Search notes" placeholder="Search notes" oninput="findNotes()" style="width:100%;margin-top:14px"><div class="subject-notes-list" id="subjectNotesList"')
    # Scoped styles override the historical rules.
    css='''<style>@layer studio {
#srsSection .srs-deck-list{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:12px!important}
#srsSection button.srs-deck-row{width:100%;text-align:left;min-height:76px;padding:14px!important;gap:12px!important;background:var(--well)!important;border:1px solid var(--line)!important}
#srsSection button.srs-deck-row:hover{border-color:var(--blue)!important}
#srsSection .srs-due-pill{color:var(--blue)!important;background:var(--wash)!important;padding:6px 10px!important;font-size:13px!important}
#srsSection #srsReviewBtn,.srs-modal .suggest-next-btn,.srs-modal .srs-card-add button,#analyticsSection .recovery-action{min-height:42px!important;background:var(--action)!important;color:white!important;font-size:14px!important;font-weight:650!important;padding:8px 14px!important;border-radius:10px!important}
#srsModal .srs-modal-inner{color:var(--ink)!important;width:min(95vw,560px)!important}
#srsModal .srs-card{background:var(--well)!important;color:var(--ink)!important;border:1px solid var(--line)!important;min-height:160px!important;overflow-wrap:anywhere;white-space:pre-wrap}
#srsModal .srs-card-front,#srsModal .srs-card-back,#srsModal h3{color:var(--ink)!important}
#srsModal .srs-rating{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px!important}
#srsModal .srs-pile{min-height:54px!important;padding:6px!important;font-size:14px!important;color:var(--ink)!important;background:var(--well)!important;border:1px solid var(--line)!important}
#srsModal .srs-pile-interval{display:block;color:var(--muted)!important;font-size:12px!important}
#srsModal .srs-pile:hover{background:var(--wash)!important;border-color:var(--blue)!important}
#logsSection .subject-note-item{padding:14px!important;background:var(--well)!important;border:1px solid var(--line)!important;border-radius:12px!important;margin-bottom:8px}
#logsSection .subject-note-content{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ink)!important;font-size:14px!important}
#logsSection .subject-note-header button{background:none;color:var(--muted);border:none;font-size:22px;min-width:42px;min-height:42px}
.review-empty{padding:12px;color:var(--muted);font-size:13px}
#analyticsSection .recovery-plan{background:var(--well)!important;border:1px solid var(--line)!important;border-radius:12px!important;padding:16px!important}
#analyticsSection .recovery-title,#analyticsSection .recovery-suggestion{color:var(--ink)!important}
}</style>'''
    s=s.replace('</head>',css+'</head>',1)
    return s
