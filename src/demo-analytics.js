Study.demos.add('analytics','Analytics',[
 {id:'analytics-catchup',title:'Catch up fast',steps:[
  ['The top line says how far behind you are, and in which subject.','look .f09-sentence'],
  ['One tap puts a catch-up block into a free slot, so you need not plan it.','tap [data-f09="accept"]'],
  ['Changed your mind? Undo takes the block out again.','look .toast-action']]},
 {id:'analytics-why',title:'Why behind',steps:[
  ['Tap a subject’s gap to see how it was worked out.','tap [data-f09="formula"][data-id="s-phy110"]'],
  ['Your weekly target and daily goals decide what should be done by now.','look .f09-pop'],
  ['So the number is never a mystery, and you can fix whichever part feels wrong.','wait 1800']]},
 {id:'analytics-day',title:'Check one day',steps:[
  ['Each bar is one day. Tap Monday to see what you did then.','tap [data-chart="week"][data-id="2027-01-11"]'],
  ['The list below now shows only that day’s sessions.','look .f09-session'],
  ['Switch to Sessions to count how often you sat down each day.','tap [data-measure="sessions"]','look [data-measure="sessions"]']]},
 {id:'analytics-report',title:'Weekly report',steps:[
  ['Report turns your week into something you can save or send.','tap [data-f09="export"]'],
  ['Preview lets you read it first.','tap [data-export="preview"]'],
  ['Copy it, print it or save a file, whichever you need.','look [data-export="copy"]']]},
 {id:'analytics-hours',title:'Your best hours',steps:[
  ['Habits shows when you really study. Tap a tall bar to check that hour.','tap [data-chart="hours"][data-id="18"]'],
  ['Put your hardest subject near the hours that already work for you.','look [data-chart="hours"][data-id="18"]'],
  ['The more you time or log, the truer this picture gets.','wait 1500']]}
])
