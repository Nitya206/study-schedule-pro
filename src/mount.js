// Each reworked feature gets a host at the top of its section. The old body stays in the page, hidden, because shared code still reads its ids.
Study.sections={F01:['v8Today'],F02:['scheduleSection'],F03:['todosSection','dailyGoalSection'],F04:['lobdellSection'],F05:['examSection'],F06:['attendanceSection'],F07:['marksSection'],F08:['srsSection'],F09:['analyticsSection','smartSection'],F10:['logsSection'],F11:['settingsSection']}
Study.replaced=new Set(STUDY_REPLACED)
for(const id of Study.replaced)for(const[i,name]of(Study.sections[id]||[]).entries()){
 const section=document.getElementById(name);if(!section)continue
 const old=document.createElement('div')
 old.hidden=true;old.inert=true;old.dataset.legacy=id
 old.append(...section.childNodes)
 section.append(old)
 if(i)continue
 const host=document.createElement('div')
 host.dataset.feature=id
 section.prepend(host)
 section.classList.add('fx-section')
}
/** @param {string} id @returns {HTMLElement} */
Study.host=id=>document.querySelector('[data-feature="'+id+'"]')
