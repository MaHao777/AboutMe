const portal=document.querySelector<HTMLElement>('.singularity')!;
const sky=document.querySelector<HTMLElement>('.sky')!;
const field=document.querySelector('#deflect feImage')!;
const displacement=document.querySelector('#deflect feDisplacementMap')!;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x));
let aspect=0;

// Inverse ray displacement, with a small tangential component near the core.
// The same map refracts the live disk, navigation and text together.
function prepareField(){
  field.setAttribute('width',String(innerWidth));
  field.setAttribute('height',String(innerHeight));
  if(aspect===innerWidth/innerHeight)return;
  aspect=innerWidth/innerHeight;
  const canvas=document.createElement('canvas');
  const w=canvas.width=512,h=canvas.height=Math.round(512/aspect);
  const ctx=canvas.getContext('2d')!;
  const data=ctx.createImageData(w,h);
  for(let i=0;i<w*h;i++){
    const x=(i%w+.5-w*.5)/h,y=(Math.floor(i/w)+.5-h*.5)/h;
    const d=x*x+y*y;
    const edge=Math.min(i%w,w-1-i%w,Math.floor(i/w),h-1-Math.floor(i/w));
    const strength=.085*smooth(edge/(h*.17))/(d+.018);
    const spin=.004/(d+.025);
    data.data.set([127.5-255*(x+y*spin)*strength,127.5-255*(y-x*spin)*strength,0,255],4*i);
  }
  ctx.putImageData(data,0,0);
  field.setAttribute('href',canvas.toDataURL());
}
function approach(inward:boolean){
  const start=performance.now();
  const duration=inward?880:760;
  const size=sky.offsetHeight;
  const origin=sky.getBoundingClientRect();
  const x=origin.left+origin.width*.7, y=origin.top+origin.height*.5;
  const dx=innerWidth/2-sky.offsetLeft, dy=innerHeight/2-sky.offsetTop;
  const scale=origin.height/size;
  const maxScale=Math.hypot(innerWidth,innerHeight)/(size*.54);
  const blocks=[document.querySelector('.bar'),document.querySelector('.trajectory'),
    document.querySelector('footer'),document.querySelector('main')] as HTMLElement[];
  const row=scrollY;
  const isHome=row<innerHeight*.5;
  blocks[3].style.transformOrigin='50% '+(row+innerHeight/2)+'px';
  return new Promise<void>(resolve=>{
    function tick(now:number){
      const t=clamp((now-start)/duration);
      const p=smooth(inward?t:1-t);
      const travel=smooth(p*1.32);
      const zoom=scale+(maxScale-scale)*p**2.9;
      const tx=dx+(x-innerWidth/2)*(1-travel);
      const ty=dy+(y-innerHeight/2)*(1-travel);
      sky.style.transform='translate(-70%,-50%) translate('+tx+'px,'+ty+'px) scale('+zoom+')';
      sky.style.setProperty('--capture',String(smooth(p*2)));
      sky.dispatchEvent(new Event('journey'));
      const darkness=smooth((p-.57)/.39);
      portal.style.backgroundColor='rgba(0,0,0,'+darkness+')';
      displacement.setAttribute('scale',String(innerHeight*.68*p));
      for(const el of blocks){
        el.style.opacity=String(el.classList.contains('trajectory') && isHome ? 0 : 1-smooth((p-.04)/.69));
        if(!el.classList.contains('trajectory')){
          el.style.transform='scale('+(1-.58*p*p)+')';
        }
      }
      if(t<1)requestAnimationFrame(tick);
      else{
        for(const el of blocks){
          if(!el.classList.contains('trajectory')){
            el.style.removeProperty('transform');
            el.style.removeProperty('transform-origin');
            el.style.removeProperty('opacity');
          }
        }
        resolve();
      }
    }
    requestAnimationFrame(tick);
  });
}

export async function traverse(target:HTMLElement){
  if(document.body.classList.contains('transit'))return;
  document.dispatchEvent(new Event('freeze-snap'));
  prepareField();
  document.body.classList.add('transit');
  try{
    await approach(true);
    scrollTo({top:target.getBoundingClientRect().top+scrollY,behavior:'instant'});
    dispatchEvent(new Event('scroll'));
    await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    await approach(false);
  }finally{
    sky.style.removeProperty('--capture');
    document.body.classList.remove('transit');
    dispatchEvent(new Event('scroll'));
  }
}
