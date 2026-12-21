const dialog=document.querySelector<HTMLDialogElement>('#reader')!;
const detail=dialog.querySelector<HTMLElement>('.detail')!;
const dismiss=dialog.querySelector<HTMLButtonElement>('.dismiss')!;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let closing=false, armed=false;
let origin='50% 50%';
let source: HTMLButtonElement;
let reveal:Animation | undefined;

const tip = dialog.querySelector<HTMLElement>('.exit-tip')!;
const tipText = tip.textContent!;
let tipTimer = 0;
function showTip() {
  clearInterval(tipTimer);
  if (reduced.matches || !tip.offsetWidth) {
    tip.textContent = tipText;
    return;
  }
  tip.textContent = '';
  let i = 0;
  tipTimer = window.setInterval(() => {
    tip.textContent = tipText.slice(0, ++i);
    if (i === tipText.length) clearInterval(tipTimer);
  }, 105);
}

function distance(x:number,y:number){
  const rect = detail.getBoundingClientRect();
  return Math.max(0, rect.left-x, x-rect.right, rect.top-y, y-rect.bottom);
}

function iris(reverse:boolean){
  reveal?.cancel();
  const radius=Math.hypot(innerWidth,innerHeight);
  const frames=[{clipPath:'circle(0px at '+origin+')',opacity:0},
    {clipPath:'circle('+radius+'px at '+origin+')',opacity:1}];
  reveal=dialog.animate(reverse?frames.reverse():frames,{
    duration:reduced.matches?0:reverse?390:640,
    easing:reverse?'cubic-bezier(.52,0,.82,.6)':'cubic-bezier(.18,.8,.24,1)'
  });
  return reveal;
}

function closeReader(){
  if(closing || !dialog.open)return;
  closing=true;
  clearInterval(tipTimer);
  dialog.classList.add('closing');
  iris(true).onfinish=()=>{
    dialog.close();
    detail.replaceChildren();
    source.focus({preventScroll:true});
    closing=false;
  };
}

document.querySelectorAll<HTMLButtonElement>('.entry').forEach(button=>{
  button.onclick=event=>{
    if(dialog.open || document.body.classList.contains('transit'))return;
    document.dispatchEvent(new Event('freeze-snap'));
    const template=document.querySelector<HTMLTemplateElement>('template[data-content-detail="'+button.dataset.open+'"]')!;
    detail.replaceChildren(template.content.cloneNode(true));
    detail.querySelector('h2')!.id='reading-title';
    source=button;
    origin=event.detail ? event.clientX+'px '+event.clientY+'px' : '50% 50%';
    armed=false;
    dialog.classList.remove('closing');
    detail.style.removeProperty('--retreat');
    dialog.showModal();
    dialog.scrollTop=0;
    showTip();
    armed=event.detail>0 && distance(event.clientX,event.clientY)===0;
    iris(false);
  };
});

dialog.addEventListener('pointermove',event=>{
  if(closing || event.pointerType!=='mouse' || event.buttons || innerWidth<840)return;
  const gap = distance(event.clientX,event.clientY);
  if(gap===0)armed=true;
  if(!armed)return;
  const t=Math.min(1,gap/Math.min(innerWidth*.09,100));
  detail.style.setProperty('--retreat',String(t*(2-t)));
  if(t>=1 && !window.getSelection()?.toString())closeReader();
});
dialog.addEventListener('cancel',event=>{event.preventDefault();closeReader();});
dialog.addEventListener('click',event=>{if(event.target===dialog)closeReader();});
dismiss.onclick=closeReader;
export {};
