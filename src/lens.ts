const overlay=document.querySelector<HTMLElement>('.lens')!;
const map=document.querySelector('#gravity feImage')!;
const field=document.createElement('canvas');
field.width=field.height=144;
const ctx=field.getContext('2d')!;
const pixels=ctx.createImageData(144,144);
for(let i=0;i<144*144;i++){
  const x=(i%144-71.5)/72, y=(Math.floor(i/144)-71.5)/72;
  const r=Math.hypot(x,y);
  const bend=-1.95*Math.max(0,1-r*r)**3;
  pixels.data.set([128+255*x*bend,128+255*y*bend,0,255],4*i);
}
ctx.putImageData(pixels,0,0);
map.setAttribute('href',field.toDataURL());
document.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse' || document.querySelector('dialog[open]') || document.body.classList.contains('transit'))return hide();
  overlay.style.transform='translate3d('+ (event.clientX-72)+'px,'+(event.clientY-72)+'px,0)';
  overlay.style.opacity='1';
});
function hide(){overlay.style.opacity='0';}
document.documentElement.addEventListener('pointerleave',hide);
window.addEventListener('blur',hide);
export {};
