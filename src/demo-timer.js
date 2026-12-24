Study.demos.add('timer','Timer',[
 {id:'timer-start',title:'Start studying',steps:[
  ['Pick the subject and the minutes, so your study time lands in the right place.','pick select[data-f04="subject"] | MTH174','tap [data-f04-do="method:25"]'],
  ['Press Start. Finish saves what you did, even if you stop early.','tap [data-f04-do="begin"]','look [data-f04-do="finish"]','wait 2800']]},
 {id:'timer-distract',title:'Catch distractions',steps:[
  ['Start a session as usual.','tap [data-f04-do="begin"]'],
  ['Phone buzzed? Tap Distraction and carry on. The clock keeps running.','tap [data-f04-do="distract"]','look [data-f04-do="distract"]'],
  ['Each one is listed, so you can see what keeps pulling you away.','look [data-edit^="distraction:"]']]},
 {id:'timer-methods',title:'Other methods',steps:[
  ['Long or short, there are ready study and break patterns.','tap summary ~ More methods','look [data-f04-do="method:25/0/5"]'],
  ['Pick one, and its name and total time show under Start.','tap [data-f04-do="method:50/0/10"]','look [data-f04-do="begin"]','wait 2200']]},
 {id:'timer-break',title:'Take a break',steps:[
  ['Tired halfway through? Start the session first.','tap [data-f04-do="begin"]'],
  ['Break gives you five minutes, then your study carries on.','tap [data-f04-do="break"]','look [data-f04-do="toggle"]','wait 4200']]},
 {id:'timer-goal',title:'Set a goal',steps:[
  ['Write one thing to finish, so you know what this session is for.','type [data-f04="goal"] | Solve 5 stack questions'],
  ['Start, and your goal stays on the timer while you work.','tap [data-f04-do="begin"]','look [data-f04="goal"]','wait 1800']]}
])
