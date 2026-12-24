Study.demos.add('todos','Tasks',[
 {id:'todos-add',title:'Add a task',steps:[
  ['Type a task the way you would say it. Subject, day and length are read for you.','type #todoInput | cse205 stack lab fri 90m'],
  ['Tap Add or press Enter, and it finds its place in the list.','tap .task-add','look .f03-row ~ stack lab']]},
 {id:'todos-fit',title:'Fit today',steps:[
  ['Fit today finds free time for the work that is due.','tap [data-act="fit"]','wait 800'],
  ['Check the times, then add them to your schedule in one tap.','tap button ~ Add 3 blocks','look [data-act="why"][data-factor="Due later"]','wait 3000']]},
 {id:'todos-start',title:'Start from here',steps:[
  ['Press play on a task, and the time you spend is saved to it.','tap [data-act="play"]'],
  ['Pause or stop it here without leaving your list.','look [data-act="stop"]','wait 4000']]},
 {id:'todos-edit',title:'Fix any detail',steps:[
  ['Open a task to see and change every detail.','tap [data-more="task:4"]','tap .st-popover button ~ See and change'],
  ['More urgent now? Tap the priority and pick a new one. The other details work too.','tap [data-edit="task:4:priority"]','pick #st-edit | High','wait 600','look [data-edit="task:4:priority"]','wait 1500']]},
 {id:'todos-steps',title:'Break it down',steps:[
  ['A big task feels easier in small steps. Open it first.','tap [data-more="task:4"]','tap .st-popover button ~ See and change'],
  ['Type a step and press Enter. Then tick them off one by one.','type [data-newstep="4"] | Read pages 40 to 52','key Enter','type [data-newstep="4"] | Do the examples','key Enter','tap [data-act="step"] ~ Read pages','look [data-act="step"] ~ Do the examples']]},
 {id:'todos-select',title:'Change many',steps:[
  ['Select lets you pick several tasks at once.','tap [data-act="select"]','tap .f03-row ~ Linked list','tap .f03-row ~ Read chapter'],
  ['One tap finishes them all, and Undo brings them back.','tap [data-act="bulkdone"]','look button ~ Undo','wait 2200']]}
])
