// Made-up student for the practice copy. The clock there always starts on Wednesday 13 January 2027, 10:00.
const DEMO_NOW='2027-01-13T10:00:00'
function demoData(){
 const at=(d,t)=>new Date(d+'T'+t+':00').getTime(),iso=(d,t)=>new Date(at(d,t)).toISOString()
 const task=(id,title,code,more={})=>({id,task:title,subject:code,subjectId:code==='Other'?null:'s-'+code.toLowerCase(),completed:false,priority:'Medium',createdAt:iso('2027-01-08','08:00'),dueDate:null,estimatedMinutes:30,accumulatedSeconds:0,...more})
 const block=(id,time,activity,type,more={})=>({id,time,activity,type,...more}),lecture=(id,time,code)=>block(id,time,code,'class',{classType:'L'})
 const session=(id,code,d,t,min)=>({id,subject:code,subjectId:'s-'+code.toLowerCase(),start:at(d,t),durationSec:min*60,source:'timer',createdAt:at(d,t)})
 const card=(id,front,back,more={})=>({id,front,back,ef:2.5,interval:0,reps:0,lapses:0,due:at('2027-01-13','00:00'),createdAt:1,...more})
 const parts=(id,list)=>list.map(([label,weight,scored=null,total=null],i)=>({id:id*10+i,label,weight,scored,total}))
 const course=(id,name,credits,list,more={})=>({id,name,credits,grade:'',reappear:false,reappearMode:false,chancesUsed:0,chancesTotal:5,locked:false,difficulty:3,plannedRetake:null,components:parts(id,list),...more})
 const theory=(att,ca,mte,ete)=>[['Attendance',5,...att],['CA',25,...ca],['Mid Term',20,...mte],['End Term',50,...ete]]
 const roll=(id,name,present,total)=>({id,name,present,total,goal:75,currentPresent:present,currentTotal:total,futureTotal:0,history:[]})
 return{
  study_subjects_v1:[{id:'s-cse205',code:'CSE205',name:'Data Structures',weeklyHours:6,credits:4,type:'theory'},{id:'s-mth174',code:'MTH174',name:'Engineering Maths',weeklyHours:5,credits:4,type:'theory'},{id:'s-phy110',code:'PHY110',name:'Physics',weeklyHours:3,credits:3,type:'theory_practical'}],
  settings_v4:{dailyGoal:4,dailyGoalByDay:{0:4,1:4,2:4,3:4,4:4,5:4,6:4},planning:{start:'08:00',end:'22:00'}},
  study_ledger_meta_v1:{v:1,week:'2027-01-11'},study_task_prefs_v1:{hintSeen:true},study_demos_v1:{v:1,seen:{},shut:{all:1}},
  scheduleState_v4:{currentDay:'wednesday',slotsByDay:{
   monday:[lecture('m1','09:00-10:00','CSE205'),lecture('m2','11:00-12:00','MTH174'),block('m3','18:00-19:00','CSE205','study')],
   tuesday:[lecture('u1','10:00-11:00','PHY110'),block('u2','17:00-18:00','MTH174','study')],
   wednesday:[lecture('w1','09:00-10:00','CSE205'),lecture('w2','11:00-12:00','MTH174'),block('w3','14:00-16:00','PHY110','class',{classType:'P'}),block('w4','18:00-19:00','CSE205','study')],
   thursday:[lecture('t1','09:00-10:00','MTH174'),block('t2','17:00-18:00','PHY110','study')],
   friday:[lecture('f1','09:00-10:00','PHY110'),lecture('f2','10:00-11:00','CSE205')]}},
  study_term_v1:{current:'t',terms:[{id:'t',name:'Spring',start:'2027-01-04',end:'2027-04-30',holidays:[],overrides:[]}]},
  attendanceState_v1:{subjects:[roll(1,'CSE205: Data Structures',18,22),roll(2,'MTH174: Engineering Maths',14,20),roll(3,'PHY110: Physics',9,10)],timetable:{},dayLog:{},makeups:{}},
  todosState_v4:{todos:[task(1,'Linked list practice','CSE205',{dueDate:'2027-01-13',priority:'High',estimatedMinutes:45}),task(2,'Matrices worksheet','MTH174',{dueDate:'2027-01-14',estimatedMinutes:60}),task(3,'Physics lab file','PHY110',{dueDate:'2027-01-11'}),task(4,'Read chapter 3','CSE205'),task(5,'Return library book','Other',{kind:'other'})]},
  exams_v1:[{id:21,subject:'MTH174',subjectId:'s-mth174',name:'Mid Term (Theory)',date:'2027-01-25',time:'10:00',cat:'regular',kind:'mid',mode:'theory',v:2,topics:[{id:'x1',name:'Matrices',done:true},{id:'x2',name:'Eigenvalues',done:false,confidence:'low'}]},{id:22,subject:'CSE205',subjectId:'s-cse205',name:'CA 1',date:'2027-01-19',time:null,cat:'regular',kind:'ca1',mode:null,v:2,topics:[]}],
  marksState_v1:{semesters:[{id:1,name:'Term 1',targetSGPA:null,subjects:[course(11,'CSE101: Programming',4,theory([5,5],[20,25],[14,20],[36,50])),course(12,'MTH165: Maths',4,theory([5,5],[15,25],[9,20],[24,50])),course(13,'CHE110: Environment',2,theory([5,5],[20,25],[14,20],[36,50]),{grade:'A'})]},
   {id:2,name:'Term 2',targetSGPA:null,subjects:[course(21,'CSE205: Data Structures',4,theory([5,5],[20,25],[],[])),course(22,'MTH174: Engineering Maths',4,theory([4,5],[14,25],[],[])),course(23,'PHY110: Physics',3,[['Attendance',5,5,5],['CA',20,16,20],['Mid Term',15],['End Term',35],['Practical End Term',25]])]}],improveThreshold:7},
  studypro_v7_srs:{CSE205:{c1:card('c1','What does LIFO mean?','Last in, first out'),c2:card('c2','Time to push on a stack?','O(1)',{interval:6,reps:2,lastAt:at('2027-01-07','10:00')}),c4:card('c4','Which traversal sorts a BST?','Inorder')},MTH174:{c3:card('c3','Rank of a 3×3 identity matrix?','3')}},
  study_reviews_v1:{v:1,rows:[{id:'r1',cardId:'c2',runId:'n1',at:at('2027-01-07','10:00'),rating:3,ms:4000}],runs:[]},
  study_sessions_v1:[session('s1','CSE205','2027-01-11','18:00',55),session('s2','MTH174','2027-01-12','17:00',50),session('s3','CSE205','2027-01-13','08:00',42),session('s4','PHY110','2027-01-07','17:00',45),session('s5','CSE205','2027-01-08','18:00',60),session('s6','MTH174','2027-01-06','19:00',35)],
  quickNotes_v1:[{id:31,text:'Ask about AVL rotations',subject:'CSE205',subjectId:'s-cse205',createdAt:iso('2027-01-12','14:35')}],
  studypro_v7_deadlines:[{id:'d1',label:'Physics report',subject:'PHY110',date:'2027-01-20'}],
  distractions_v1:{count:0,date:'2027-01-13',log:[]},dailyReviews_v1:[]
 }
}
