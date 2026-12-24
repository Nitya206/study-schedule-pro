Study.demos.add('exams','Exams',[
 {id:'exams-add',title:'Add an exam',steps:[
  ['Type the subject, exam, date and time in one line. Each part is picked out for you.','type #f05-line | phy110 mte 28 jan 10am'],
  ['Add it, and the days left start counting, so the exam cannot sneak up on you.','tap [data-add]','look button[data-edit] ~ Jan 28']]},
 {id:'exams-plan',title:'Plan study time',steps:[
  ['Tap Plan to fit the work left into your free time before the exam.','tap [data-plan="21"]'],
  ['Check the steps, then apply them. They go into your days, so you know what to do when.','tap dialog button ~ Apply','look button ~ plan tasks']]},
 {id:'exams-topics',title:'Track your topics',steps:[
  ['Open the topics to see what you still have to study.','tap [data-topics="21"]'],
  ['Say how sure you feel. A shaky topic gets more time.','tap [data-conf="x2"]','tap button ~ Medium'],
  ['Add any topic you missed, so the time left is honest.','type input[data-newtopic="21"] | Vector spaces','tap [data-addtopic="21"]','look button ~ Vector spaces']]},
 {id:'exams-paste',title:'Paste a datesheet',steps:[
  ['Got a whole datesheet? Open this and save yourself the typing.','tap [data-sheet]'],
  ['Paste it with one exam on each line, and check what was read.','pick #f05-paste | PHY110 Mid Term 28 Jan 2027 10:00\nCSE205 Mid Term 30 Jan 2027 14:00'],
  ['Add them all together.','tap dialog button ~ Add 2','look button[data-edit] ~ Jan 30']]},
 {id:'exams-why',title:'Are you ready',steps:[
  ['Not sure you have enough time? Tap the line under the exam.','tap [data-why="21"]'],
  ['It sets the work left against your free time, so you can see early if you are cutting it close.','look button ~ Close']]}
])
