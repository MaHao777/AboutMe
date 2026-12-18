// Use a deterministic sky so each star retraces its path when scrolling back.
export function starfield(){
  const canvas=document.querySelector<HTMLCanvasElement>('.starlight')!;
  const context=canvas.getContext('2d')!;
  let seed=107;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const stars=Array.from({length:620},()=>({
    x:random(), y:random(), depth:random()**3, light:random()
  }));
  let previous=-1;
  return (journey:number)=>{
    const w=innerWidth,h=innerHeight;
    if(canvas.width!==w || canvas.height!==h){
      canvas.width=w;
      canvas.height=h;
    }else if(previous===journey)return;
    previous=journey;
    context.clearRect(0,0,w,h);
    const travel=Math.sin(Math.PI*journey)**2;
    const intensity=Math.min(1,journey)*(.43+.48*travel);
    if(!intensity)return;
    context.fillStyle='#ffe5bb';
    for(const star of stars){
      const distance=.03+star.depth*.14;
      const x=w*((star.x+1+distance*Math.sin(journey*1.35))%1);
      const y=h*((star.y+2-journey*distance)%1);
      const radius=.36+star.depth*.62;
      context.globalAlpha=intensity*(.22+star.light*.69);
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
  };
}
