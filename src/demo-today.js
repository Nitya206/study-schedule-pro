Study.demos.add('today','Today',[
 {id:'today-next',title:'Start what’s next',steps:[
  ['The top card is your next move. Not now sets it aside and brings up another.','tap [data-do="later"]','look #f01-title'],
  ['The small tags say why it was picked. Start runs the timer and counts your time.','tap .f01-go [data-do="start"]','look [data-f04-do="toggle"]']]},
 {id:'today-capture',title:'Jot it down',steps:[
  ['Type a thought in one line, so it is out of your head in seconds.','type #v8CaptureInput | cse205 stacks 45m'],
  ['Run saves it as a task, and it joins the list above.','tap #v8CaptureGo','look [data-open^="task:"] ~ stacks','wait 2500']]},
 {id:'today-subject',title:'Pick another subject',steps:[
  ['Not in the mood for this one? Change subject shows how far you are in each.','tap [data-do="change"]','wait 600'],
  ['Pick one and the top card switches to it.','tap .st-popover button ~ PHY110','look #f01-title'],
  ['Quick 25 starts a short round when a long one feels like too much.','tap [data-do="quick"]','look [data-f04-do="toggle"]']]},
 {id:'today-why',title:'Why this order',steps:[
  ['This button shows the rules behind the suggestions.','look [data-do="why"]'],
  ['Untick anything you don’t want suggested, such as Flashcards.','tap [data-do="why"]','tap .st-popover label ~ Flashcards','wait 500','look .st-popover label ~ Flashcards','wait 1800']]},
 {id:'today-log',title:'Log missed time',steps:[
  ['Studied away from your phone? Log it so your totals stay right.','tap .f01-links [data-do="log"]','tap [data-min="45"]','pick select[name="subject"] | PHY110'],
  ['Save, and the time counts for that subject.','tap button ~ Save','look [data-open="subject:s-phy110"]']]},
 {id:'today-search',title:'Find anything',steps:[
  ['Search is in the menu on every screen. A few letters are enough.','open search','type #commandInput | matr'],
  ['It looks through tasks, topics, exams, cards and notes together. Tap one to go there.','look #commandResults','tap #commandResults [data-row] ~ Matrices worksheet','wait 900']]}
])
