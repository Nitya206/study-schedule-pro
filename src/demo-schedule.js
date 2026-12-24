Study.demos.add('schedule','Schedule',[
 {id:'schedule-line',title:'Type your blocks',steps:[
  ['Type days and time in one line. It shows how it read them before saving.','type #f02-line | cse205 thu sat 4-5pm study','look [data-chip="1"]'],
  ['One tap adds the block to every day you named.','tap [data-do="lines"]','look [data-day="2027-01-16"]']]},
 {id:'schedule-plan',title:'Plan my week',steps:[
  ['Don’t know when to study? This fills your free time, most urgent work first.','tap [data-do="plan"]','look [data-accept="0"]'],
  ['Nothing is saved until you accept, so change what you like first.','tap button ~ Accept all','look [data-open="task:1"]','wait 1800']]},
 {id:'schedule-fit',title:'Use a gap',steps:[
  ['A free gap offers a task that fits in it.','look [data-fit="1"]'],
  ['One tap books it, so the gap doesn’t slip away.','tap [data-fit="1"]','look [data-open="task:1"]','wait 4000']]},
 {id:'schedule-move',title:'Skip or move',steps:[
  ['Class cancelled? Skip frees that time for today, and you can restore it.','tap [data-skip="2027-01-13~w3"]','look [data-skip="2027-01-13~w3"]'],
  ['Running late? The three dots push a block back without typing times.','tap [data-pop="2027-01-13~w4"]','tap [data-p="by:30"]','tap button ~ Close','look [data-edit="block:2027-01-13~w4:time"]']]},
 {id:'schedule-copy',title:'Copy a day',steps:[
  ['Same routine on another day? Copy it instead of typing it again.','tap [data-do="copy"]','tap dialog label ~ Sat'],
  ['Saturday now has Wednesday’s blocks.','tap button ~ Copy','look [data-day="2027-01-16"]','wait 3200']]}
])
