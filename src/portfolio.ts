import './lens';
import './reader';
import {traverse} from './traverse';
import {installSnap} from './snap';
import { starfield } from './starfield';
const bar = document.querySelector('.bar')!;
const menu = bar.querySelector('button')!;
const sky = document.querySelector<HTMLElement>('.sky');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pages = [...document.querySelectorAll<HTMLElement>('main > section')];
const nav = [...bar.querySelectorAll<HTMLAnchorElement>('nav a, .contact')];
const paths = pages.map(page=>page.id==='home'?'/':'/'+page.id+'/');
const start = document.body.dataset.start;
if(start && !scrollY) document.getElementById(start)?.scrollIntoView({behavior:'instant'});

// Keep native scrolling, including touch momentum and expanded articles.
const goTo=installSnap(pages,reduce);
const stars = starfield();
const groups=pages.map(page=>[...page.querySelectorAll<HTMLElement>(
  '.copy,.intro,:scope:not(#internship,#contact) .topic,:scope:is(#internship,#contact) .entry'
)]);

const base = document.querySelector<HTMLElement>('.base')!;
const trajectory = document.querySelector<HTMLElement>('.trajectory')!;
const anchors = pages.slice(1).map(page=>page.querySelector<HTMLElement>('.orbit')!);
const clamp = (v:number)=>Math.min(1,Math.max(0,v));
const ease = (v:number)=>v*v*(3-2*v);
let active = -1;
let pending = false;
function update() {
  pending = false;
  bar.classList.toggle('scrolled', scrollY > 40);
  const mid = innerHeight*.48;
  let current = 0;
  const bounds = pages.map(page=>page.getBoundingClientRect());
  const slots = anchors.map(anchor=>anchor.getBoundingClientRect());
  let journey = 0;
  bounds.forEach((box,i)=>{
    if(box.top <= mid) current=i;
    const entering=clamp(box.top/innerHeight);
    const leaving=i===pages.length-1?0:clamp(1-box.bottom/innerHeight);
    if(i) journey += reduce.matches ? Number(entering<.5) : ease(1-entering);
    // Counter the scroll while the outgoing text converges on the planet.
    // Reverse the same path on entry, with a small delay between rows.
    const offset=entering-leaving;
    const slot=slots[i-1];
    const direction=i===0 ? 1 : slot.left+slot.width/2<innerWidth*.5 ? -1 : 1;
    groups[i].forEach((el,n)=>{
      if(reduce.matches || Math.abs(offset)<.001){
        el.style.transform='';
        el.style.opacity='';
        el.style.pointerEvents='';
        return;
      }
      const distance=Math.abs(offset);
      const delay=Math.min(.1,n*.032);
      const depth=ease(clamp((distance+delay)/.84))-ease(delay/.84);
      const side=n===0 ? -direction : direction;
      // Allow the first lines to drift with the planet, while the rows
      // follow along shorter arcs in reading order.
      const spread=i===3 && n ? 2-n : i===5 ? (n?2.5-n:0) : side;
      const x=spread*depth*Math.min(128,innerWidth*.11);
      const y=-offset*innerHeight*.88-depth*(i===3?36:14);
      el.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+(1-depth*.064)+')';
      el.style.pointerEvents=distance>.1 ? 'none' : '';
      el.style.opacity=String(1-ease(clamp((distance*(1+delay)-.015)/.59)));
    });
  });
  pages[0].style.setProperty('--depth',String(clamp(journey)));
  base.inert = !reduce.matches && journey >= .25;
  if(!reduce.matches) stars(journey);
  if(sky){
    const startX=sky.offsetLeft, startY=sky.offsetTop;
    const initial=sky.offsetHeight*.56;
    const small=innerWidth<=900;
    const stops=[{x:startX,y:startY,size:initial},...slots.map((rect,n)=>{
      const page=bounds[n+1];
      const parked=rect.top-Math.max(0,page.top);
      const top=n<slots.length-1 && page.bottom<innerHeight ? rect.top+innerHeight-page.bottom : parked;
      return {x:rect.left+rect.width/2,y:top+rect.height/2,size:Math.min(rect.height*.86,rect.width*.84)};
    })];
    const i=Math.min(stops.length-2,Math.floor(journey));
    const t=journey-i;
    const a=stops[i],b=stops[i+1];
    const arc=Math.sin(t*Math.PI);
    const blend=(u:number,v:number)=>u+(v-u)*t;
    const x=blend(a.x,b.x)+arc*innerWidth*(small?.09:i===0?.035:i===2?-.23:.045);
    const y=blend(a.y,b.y)+arc*innerHeight*(small?.18:i===0?.07:i===3?-.08:.13);
    const diameter=blend(a.size,b.size)*(1+arc*(i===0?.04:.5));
    const reveal=clamp(journey);
    sky.style.transform='translate(-70%,-50%) translate('+(x-startX)+'px,'+(y-startY)+'px) scale('+diameter/initial+')';
    sky.style.setProperty('--veil',String(1-reveal));
    sky.style.opacity='1';
    trajectory.style.width='180px';
    trajectory.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+diameter/180+') rotate('+(journey*58-82)+'deg)';
    trajectory.style.opacity=String(ease(clamp((journey-.38)/.62)));
    if(sky.dataset.journey!==String(journey)){
      sky.dataset.journey=String(journey);
      sky.dispatchEvent(new Event('journey'));
    }
  }
  if(current===active)return;
  active=current;
  nav.forEach((link,i)=>{
    if(i===active)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  const path = paths[active];
  if(location.pathname!==path) history.replaceState(history.state,'',path+location.search);
  document.title = (active ? pages[active].querySelector('h1')!.textContent+' · ' : '')+'马浩 · Ma Hao';
}
function schedule(){
  if(!pending)requestAnimationFrame(update);
  pending=true;
}
update();
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
reduce.addEventListener('change',schedule);
new ResizeObserver(schedule).observe(document.querySelector('main')!);
document.addEventListener('click',event=>{
  const a=event.target instanceof Element ? event.target.closest('a') : null;
  if(!a || a.origin!==location.origin || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
  const page=pages[paths.indexOf(a.pathname)];
  if(!page)return;
  event.preventDefault();
  if(Math.abs(active-pages.indexOf(page))===pages.length-1){
    if(reduce.matches)page.scrollIntoView({behavior:'instant'});
    else void traverse(page);
  }else goTo(page);
});
if(sky){
  void import('./sky').then(({animateSky})=>animateSky(sky,reduce)).catch(()=>sky.classList.add('fallback'));
}
menu.onclick = () => menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
function collapse(){ menu.setAttribute('aria-expanded','false'); }
document.addEventListener('click', e => { if(e.target !== menu) collapse(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape') collapse(); });
const sound = document.querySelector<HTMLButtonElement>('.audio');
let context: AudioContext | undefined;
if(sound) sound.onclick = () => {
  if(context){
    void context.close();
    context = undefined;
  } else {
    const ctx = context = new AudioContext();
    [110,164.81,220.2,277.18,329.63,493.88].forEach((frequency,i)=>{
      const tone = ctx.createOscillator();
      tone.frequency.value = frequency;
      const volume = ctx.createGain();
      volume.gain.value = 0;
      volume.gain.linearRampToValueAtTime(.035/(1+i),ctx.currentTime+2);
      const wave = ctx.createOscillator();
      wave.frequency.value = .04 + i*.013;
      const depth = ctx.createGain();
      depth.gain.value = .027/(1+i);
      wave.connect(depth).connect(volume.gain);
      tone.connect(volume).connect(ctx.destination);
      wave.start();
      tone.start();
    });
  }
  sound.setAttribute('aria-pressed',String(!!context));
};
