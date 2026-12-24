Study.demos.add('marks','Marks',[
 {id:'marks-score',title:'Enter a mark',steps:[
  ['Type a mark as soon as you get it, while you still remember it.','type input[data-score="comp:222"] | 16','key Enter'],
  ['The plan shows how much less you now need in the end term, so you can plan your effort.','look button[data-do="why"][data-id="22"]']]},
 {id:'marks-aim',title:'Aim for a grade',steps:[
  ['Raise the aim to see what a better grade would take from you.','tap [data-do="aim:up"][data-id="23"]'],
  ['The end term mark you need changes with it, so you know the target before you start studying.','tap #toastContainer .toast button:not(.toast-action)','look button[data-do="why"][data-id="23"]']]},
 {id:'marks-why',title:'See the sum',steps:[
  ['Wondering where a number on your plan comes from? Tap Why next to it.','tap [data-do="why"][data-id="22"]'],
  ['Here is the working, one line at a time, so you can trust it and check it yourself.','look button ~ Change rules']]},
 {id:'marks-goal',title:'Set a goal',steps:[
  ['Type the TGPA you want this term.','type input[data-goalvalue] | 8','key Enter'],
  ['Each course gets an aim that works towards it.','look button[data-do="why"][data-id="22"]'],
  ['Save the plan to compare it with another one later.','tap [data-do="savePlan"]','tap dialog button ~ Save plan','look summary ~ Saved plans']]},
 {id:'marks-paste',title:'Paste portal marks',steps:[
  ['Skip the typing. Your portal marks can be pasted here.','tap [data-do="paste"]'],
  ['Every mark it read is listed for you to check.','pick textarea[data-i="text"] | CSE205 : Data Structures\nMid Term\nMarks Obtained : 16 / 20\nWeighted Marks : 16 / 20\nMTH174 : Engineering Maths\nMid Term\nMarks Obtained : 12 / 20\nWeighted Marks : 12 / 20'],
  ['Apply, and the plan works out what is left to get.','tap dialog button ~ Apply','look button[data-do="why"][data-id="22"]']]}
])
