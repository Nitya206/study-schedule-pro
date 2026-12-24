Study.demos.add('settings','Settings',[
 {id:'settings-subject',title:'Add a subject',steps:[
  ['Add each subject once and the whole app knows it.','type [data-add="code"] | INT108','type [data-add="hours"] | 3'],
  ['The hours are your weekly target, so Analytics can tell when you fall behind.','tap [data-act="add"]'],
  ['You can edit the code or hours right here any time.','look [aria-label="INT108 hours a week"]']]},
 {id:'settings-look',title:'Make it yours',steps:[
  ['Pick an accent colour you like looking at.','tap [data-accent="purple"]'],
  ['Dark is easier on your eyes late at night.','tap [data-seg-theme="dark"]'],
  ['Compact fits more on a small screen.','tap [data-seg-viewmode="compact"]','look [data-seg-viewmode="compact"]']]},
 {id:'settings-alerts',title:'Fewer alerts',steps:[
  ['Jump straight to Reminders from the row at the top.','tap [data-go="alerts"]'],
  ['One alert for each study block means your phone buzzes less.','tap [data-seg-blockalerts="one"]','look [data-row="blockAlerts"]'],
  ['Choose how many minutes early you want the warning.','type #f11-reminderBefore | 10','look #f11-reminderBefore']]},
 {id:'settings-sections',title:'Tidy the sections',steps:[
  ['Move the sections you use most to the front.','tap [aria-label="Move Tasks up"]','look [aria-label="Move Tasks down"]'],
  ['Switch off one you never use, so the menu stays short. You can bring it back here.','tap .f11-toggleLine ~ Exams','look .f11-toggleLine ~ Exams']]},
 {id:'settings-backup',title:'Back up data',steps:[
  ['Your data lives on this device, so keep a copy somewhere safe.','type [data-k="search"] | backup'],
  ['The search takes you to the backup rows.','look [data-row="download"]'],
  ['This button saves everything in one file. Do it every couple of weeks.','look [data-act="download"]']]}
])
