from pathlib import Path

def patch(s):
    a=s.index('<div class="v8-hero">')
    b=s.index('<!-- v8 Sub-tabs',a)
    s=s[:a]+Path('src/home.html').read_text().replace('LANDSCAPE','')+s[b:]
    a=s.index('window.v8PickDifferent = function()')
    b=s.index('window.v8Quick25',a)
    s=s[:a]+"""window.v8PickDifferent = function(){
                if(!subjectList.length)return openSubjects();
                document.getElementById('pickSubject').showModal();
            };
            """+s[b:]
    for rid,key in [('ZEN_RID','zen_garden_data'),('SLEEP_RID','zen_sleep_data')]:
        line=f'want.set(ritKey(zday, {rid}'
        s=s.replace(line,f"if(localStorage.getItem('{key}') || todos.some(t=>t.ritual?.rid==={rid})) "+line)
    s=s.replace('const open = todos.filter(t => !t.completed);','const open = todos.filter(t => !t.completed && !t.archived && !t.notDone);')
    s=s.replace("(t.priority === 'high' || t.priority === 'urgent')","['high','urgent'].includes(String(t.priority).toLowerCase())")
    s=s.replace("top.text || top.title || '—'","top.task || top.text || top.title || 'Task'")
    s=s.replace("const sSubj = document.getElementById('v8SuggestedSubject');","""if(!Object.hasOwn(allocation,topSubject)){topSubject=firstSubject();reasons=[]}
                if(window.manualSubject && Object.hasOwn(allocation,window.manualSubject)){topSubject=window.manualSubject;reasons=[]}
                const sSubj = document.getElementById('v8SuggestedSubject');""")
    s=s.replace("sSubj.textContent = topSubject;","sSubj.textContent = topSubject==='Other'?'Free study':topSubject;")
    s=s.replace("if (greetEl) {","if (greetEl) {")
    a=s.index('greetEl.textContent = `${getGreeting()} ·')
    b=s.index('const ctx =',a)
    s=s[:a]+"""greetEl.textContent=getGreeting();
                    document.getElementById('deskDate').textContent=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
                    document.getElementById('deskClock').textContent=now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
                }
                """+s[b:]
    s=s.replace("if (barEl) barEl.style.width = pct + '%';","""if(barEl){barEl.style.setProperty('--pct',pct+'%');barEl.textContent=pct+'%'}
                const remainingLabel=document.getElementById('dayRemainder')
                if(remainingLabel){
                    const minutesLeft=Math.max(0,Math.ceil((goalH-studiedH)*60-0.00001))
                    const left=[minutesLeft>=60?Math.floor(minutesLeft/60)+'h':'',minutesLeft%60?minutesLeft%60+'m':''].filter(Boolean).join(' ')
                    remainingLabel.textContent=minutesLeft ? left+' left' : 'Goal reached'
                }
                window.updateDesk?.(goalH);""")
    s=s.replace("goalSubEl.textContent = 'of ' + goalH + 'h · ' + pct + '%'","goalSubEl.textContent = ' / ' + goalH + 'h'")
    s=s.replace("const hours = dayData ? (dayData.hours || 0) : (i === 0 ? studiedH : 0);","const hours = i===0?studiedH:Number(dayData?.hours)||0;")
    s=s.replace('onclick="v8GoTo(\'plan\')" title="${studH}', 'onclick="jump(\'analytics\')" title="${studH}')
    s=s.replace('class="v8-subj-name">${code}', 'class="v8-subj-name">${deskEscape(code)}')
    s=s.replace('class="v8-reason-chip ${r.level}">${r.text}', 'class="v8-reason-chip ${r.level}">${deskEscape(r.text)}')
    s=s.replace("${cur.subject || cur.title || cur.activity || 'block'}","${deskEscape(cur.subject || cur.title || cur.activity || 'block')}").replace('${next.subject || next.title || next.activity}', '${deskEscape(next.subject || next.title || next.activity)}')
    s=s.replace('for (const s of slots) {\n                        const startStr','for (const [idx,s] of slots.entries()) {\n                        if(skippedSlots[dayKey+"-"+idx])continue;\n                        const startStr')
    s=s.replace('for (const s of slots) {\n                        // Support','for (const [idx,s] of slots.entries()) {\n                        if(skippedSlots[dayKey+"-"+idx])continue;\n                        // Support')
    s=s.replace('String(ts.urgent || ts.open)','String(ts.open)')
    s=s.replace('No matching tasks found','No matches in these filters').replace("${currentFilter === 'today' && !searchQuery", """${searchQuery && (todoKind!=='all'||currentFilter!=='all'||activeTagFilter||currentSubjectFilter!=='all') ? '<button class="btn btn-secondary btn-sm" onclick="searchEveryTask()">Search all lists</button>' : ''}
                        ${currentFilter === 'today' && !searchQuery""")
    return s
