Study.demos.add('attendance','Attendance',[
 {id:'attendance-today',title:'Mark today',steps:[
  ['Missed one? Tap Absent on that class first.','tap [data-set="absent"]'],
  ['Then confirm the rest as present, all in one tap.','tap [data-do="confirm"]'],
  ['Your percentage and the classes you can miss update at once, so you always know where you stand.','look [data-expand="1"]']]},
 {id:'attendance-skip',title:'Skip a day',steps:[
  ['Thinking of missing classes? Open this before you decide.','tap [data-do="plan"]'],
  ['See what it costs you before anything is saved.','look dialog [data-pick]'],
  ['Save it if you are sure. You can still undo it.','tap dialog button ~ Save plan','look [data-do="undo"]']]},
 {id:'attendance-sync',title:'Match the portal',steps:[
  ['Numbers differ from the portal? Open sync.','tap [data-do="syncall"]'],
  ['Type what the portal shows, and see the change before saving.','type input[name=present][data-sy="2"] | 17','type input[name=held][data-sy="2"] | 22'],
  ['Save, and your count now matches.','tap dialog button ~ Save sync','look [data-expand="2"]']]},
 {id:'attendance-goal',title:'Set your goal',steps:[
  ['Some courses matter more to you. Tap one to open it.','tap [data-expand="2"]'],
  ['Each goal shows how many classes you could still miss. Pick the one you want to hold on to.','tap [data-goal="2|85"]','look [data-goal="2|85"]']]},
 {id:'attendance-past',title:'Catch up days',steps:[
  ['Forgot to mark a day? It waits here for you, so nothing gets lost.','tap button[data-day="2027-01-12"] ~ unmarked'],
  ['Your timetable has filled it in, so one tap confirms it and your count is right again.','tap [data-do="confirm"]','look [data-do="undo"]']]}
])
