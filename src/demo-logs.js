Study.demos.add('logs','Logs',[
 {id:'logs-add',title:'Log missed time',steps:[
  ['Studied without the timer? Add it here so your week stays honest.','tap [data-act="log"]'],
  ['Pick how long and which subject, then save.','tap [data-min="45"]','pick select[name=subject] | MTH174','tap button ~ Save'],
  ['Your week total at the top now counts it.','look .fx-head']]},
 {id:'logs-correct',title:'Fix a session',steps:[
  ['Wrong length on a session? Open it and correct it.','tap [data-act="correct"][data-sid="s3"]'],
  ['Change the minutes and save. Your totals and charts follow.','type input[name=minutes] | 30','tap button ~ Save correction'],
  ['The session now shows the right time.','look [data-act="correct"][data-sid="s3"]']]},
 {id:'logs-note',title:'Notes and search',steps:[
  ['Jot down a doubt before you forget it.','type textarea[name=f10note] | Revise heap deletion','tap [data-save="note"]'],
  ['Later, search finds it along with your sessions and reviews.','type input[name=query] | heap'],
  ['Only the matching note is left.','look [data-edit] ~ heap deletion']]},
 {id:'logs-daily',title:'Daily review',steps:[
  ['Two short lines at night help tomorrow start easier.','tap [data-act="daily"]'],
  ['Write what worked and what to change, then save.','type #reviewWentWell | Started before lunch','type #reviewToImprove | Phone in another room','tap button ~ Save review'],
  ['All your reviews are kept under this filter.','tap [data-kind="reviews"]','look [data-kind="reviews"]']]},
 {id:'logs-weekly',title:'Weekly review',steps:[
  ['The weekly review suggests next week’s targets from how this one went.','look [data-act="accept"][data-key="target:s-cse205:2027-01-18"]'],
  ['Accept one if it feels right.','tap [data-act="accept"][data-key="target:s-cse205:2027-01-18"]'],
  ['Then name one thing to focus on and save.','type textarea[name=focus] | Physics before Friday','wait 1200','tap [data-save="week"]','look [data-save="week"] ~ Save changes']]}
])
