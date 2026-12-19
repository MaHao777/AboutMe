export function starfield(){
  const canvas=document.querySelector<HTMLCanvasElement>('.starlight')!;
  const context=canvas.getContext('2d')!;
  let seed=107;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const stars=Array.from({length:620},()=>({
    x:random(), y:random(), depth:random()**3, light:random()
  }));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let journey=0, last=0, frame=0;
  function draw(now:number){
    frame=0;
    if(reduce.matches)return;
    frame=requestAnimationFrame(draw);
    if(now-last<40)return;
    last=now;
    const seconds=now/1000;
    const w=innerWidth,h=innerHeight;
    if(canvas.width!==w || canvas.height!==h){
      canvas.width=w;
      canvas.height=h;
    }
    context.clearRect(0,0,w,h);
    const travel=Math.sin(Math.PI*journey)**2;
    const intensity=.43+Math.min(1,journey)*(.10+.42*travel);
    if(!intensity)return;
    context.fillStyle='#ffe5bb';
    for(const star of stars){
      const distance=.03+star.depth*.14;
      const drift=seconds*(1.1+1.5*star.depth);
      const x=(w*(star.x+1+distance*Math.sin(journey*1.35))+drift)%w;
      const y=(h*(star.y+2-journey*distance)-drift*.4%h)%h;
      const radius=.36+star.depth*.62;
      const shimmer=star.light>.55
        ? 1+.32*Math.sin(seconds*(.8+star.y)+star.x*2*Math.PI)
        : 1;
      context.globalAlpha=Math.min(1,intensity*(.22+star.light*.69)*shimmer);
      context.beginPath();
      context.arc(x,y,radius,0,2*Math.PI);
      context.fill();
      if(star.depth>.86 && star.light>.76){
        context.globalAlpha*=.14;
        context.beginPath();
        context.arc(x,y,radius*2.5,0,2*Math.PI);
        context.fill();
      }
    }
  }
  return (progress:number)=>{
    journey=progress;
    last=-Infinity;
    if(!frame)frame=requestAnimationFrame(draw);
  };
}
