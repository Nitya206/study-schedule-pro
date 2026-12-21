;(() => {
  const vista = document.querySelector('#v8Today .vista');
  if (!vista || vista.querySelector('.vision-tide')) return;
  const tide = document.createElement('div');
  tide.className = 'vision-tide';
  tide.setAttribute('aria-hidden', 'true');
  const shell = document.createElement('div');
  shell.className = 'vision-shell';
  const petals = [
    [1, 0], [.91, 19], [.81, 39], [.71, 58], [.61, 84], [.51, 111], [.42, 148]
  ];
  for (const [size, twist] of petals) {
    const petal = document.createElement('div');
    petal.className = 'vision-petal';
    petal.style.setProperty('--size', String(size));
    petal.style.setProperty('--twist', twist + 'deg');
    shell.append(petal);
  }
  const pearl = document.createElement('div');
  pearl.className = 'vision-pearl';
  shell.append(pearl);
  tide.append(shell);
  vista.append(tide);
})();
function studyReduced(){
 return matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.matches('.reduce-motion,.reduced-motion')
}
const studyEffects=new WeakMap()
function studyPulse(el,offset=6,duration=290){
 if(!el||!el.animate||studyReduced())return
 studyEffects.get(el)?.cancel()
 const effect=el.animate([{transform:'translateY('+offset+'px)',opacity:.94},{transform:'translateY('+(-offset*.12)+'px)',offset:.68},{transform:'translateY(0)',opacity:1}],{duration,easing:'cubic-bezier(.21,.78,.31,1)'})
 studyEffects.set(el,effect)
}
;(()=>{
 let previous=''
 document.addEventListener('studyview',e=>{
  const sub=/** @type {CustomEvent} */(e).detail
  if(sub===previous)return
  if(previous){
   document.querySelectorAll('#toastContainer .toast:not(:has(.toast-action)):not(.error):not(.warning)').forEach(t=>t.remove())
   const undo=document.querySelectorAll('#toastContainer .toast:has(.toast-action)')
   for(const t of undo){
    const action=t.querySelector('button.toast-action')
    if(action?.textContent==='Undo'){
     action.setAttribute('title',t.querySelector('.toast-message').textContent)
     action.setAttribute('aria-label','Undo')
     t.classList.add('keptUndo')
    }else t.remove()
   }
   studyPulse(document.querySelector(sub==='today'?'.salute h1':'.card-section.v8-show .section-title'))
   studyPulse(document.querySelector('#v8SubNav button.active'),3,205)
  }
  previous=sub
 })
})()
