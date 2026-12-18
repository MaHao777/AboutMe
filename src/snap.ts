export function installSnap(pages: HTMLElement[], reduce: MediaQueryList) {
  let frame=0, timer=0, touching=false, lastWheel=-Infinity, pressure=0;
  let cooldown=0;
  const locked=()=>document.body.classList.contains('transit') || !!document.querySelector('dialog[open]');
  document.addEventListener('freeze-snap',()=>{
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame=pressure=0;
  });
  const top=(i:number)=>Math.min(pages[i].getBoundingClientRect().top+scrollY,
    document.documentElement.scrollHeight-innerHeight);
  const end=(i:number)=>i===pages.length-1
    ? document.documentElement.scrollHeight-innerHeight
    : Math.max(top(i),top(i+1)-innerHeight);
  const index=()=>pages.reduce((n,_,i)=>top(i)<=scrollY+1?i:n,0);
  function fly(to:number){
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame=0;
    const from=scrollY;
    if(reduce.matches || Math.abs(from-to)<2){
      scrollTo({top:to,behavior:'instant'});
      return;
    }
    const start=performance.now();
    const duration=Math.min(1100,790+230*Math.abs(from-to)/innerHeight);
    function tick(now:number){
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      const u=t*t*(3-2*t);
      scrollTo({top:from+(to-from)*u,behavior:'instant'});
      frame=t<1?requestAnimationFrame(tick):0;
      if(!frame)cooldown=now+120;
    }
    frame=requestAnimationFrame(tick);
  }
  function settle(){
    if(locked() || touching || frame)return;
    const i=index();
    if(i===pages.length-1 || scrollY<=end(i)+1)return;
    const progress=(scrollY-end(i))/Math.max(1,top(i+1)-end(i));
    fly(progress>=.32?top(i+1):end(i));
  }
  function queue(){
    clearTimeout(timer);
    if(!frame && !touching)timer=window.setTimeout(settle,125);
  }
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue);
  new ResizeObserver(queue).observe(document.querySelector('main')!);
  addEventListener('touchstart',()=>{touching=true;},{passive:true});
  for(const type of ['touchend','touchcancel']){
    addEventListener(type,()=>{touching=false;queue();},{passive:true});
  }
  addEventListener('wheel',event=>{
    if(locked() || event.ctrlKey || Math.abs(event.deltaX)>Math.abs(event.deltaY) || !event.deltaY)return;
    const now=performance.now();
    const delta=event.deltaY*(event.deltaMode===1?18:event.deltaMode===2?innerHeight:1);
    const idle=now-lastWheel;
    lastWheel=now;
    if(frame || now<cooldown || (idle<90 && Math.abs(delta)<10 && now<cooldown+300)){
      event.preventDefault();
      pressure=0;
      return;
    }
    const i=index();
    const down=delta>0;
    const remaining=down?end(i)-scrollY:scrollY-top(i);
    if(remaining>1){
      pressure=0;
      if(remaining<Math.abs(delta)){
        event.preventDefault();
        scrollTo({top:down?end(i):top(i),behavior:'instant'});
      }
      return;
    }
    if((down && i===pages.length-1)||(!down && i===0))return;
    event.preventDefault();
    if(idle>170 || Math.sign(pressure)!==Math.sign(delta))pressure=0;
    pressure+=delta;
    if(Math.abs(pressure)>=64){
      pressure=0;
      fly(down?top(i+1):end(i-1));
    }
  },{passive:false});
  addEventListener('keydown',event=>{
    if(locked() || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey)return;
    if(!['PageDown','PageUp'].includes(event.key))return;
    event.preventDefault();
    if(frame)return;
    const i=index();
    const down=event.key==='PageDown';
    if(down && scrollY>=end(i)-1 && i<pages.length-1)fly(top(i+1));
    else if(!down && scrollY<=top(i)+1 && i>0)fly(end(i-1));
    else fly(Math.max(top(i),Math.min(end(i),scrollY+(down?1:-1)*innerHeight*.82)));
  });
  return (page:HTMLElement)=>fly(top(pages.indexOf(page)));
}
