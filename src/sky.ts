import { ACESFilmicToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { BlackHole } from './cosmos/BlackHole';
import { BLACK_HOLE_Y } from './cosmos/universeData';

export function animateSky(root:HTMLElement, reduce:MediaQueryList) {
  const canvas = root.querySelector('canvas')!;
  const context = canvas.getContext('webgl2',{antialias:false,alpha:false});
  if(!context){
    root.classList.add('fallback');
    return;
  }
  const renderer = new WebGLRenderer({canvas,context});
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = new Scene();
  const camera = new PerspectiveCamera(15,1,.1,2000);
  camera.position.y = BLACK_HOLE_Y;
  camera.rotation.z = -.1;
  const hole = new BlackHole('/',!!context.getExtension('OES_texture_float_linear'),true);
  scene.add(hole.group);
  let last=0,frame=0,visible=true;
  let resolution=0;
  function fit(){
    const limit=holeJourney()>=.95 ? 930 : 1800;
    const width=Math.min(limit,Math.round(root.clientWidth*devicePixelRatio));
    if(!width || resolution===width)return;
    const height=Math.round(width/2.19858);
    renderer.setSize(width,height,false);
    camera.setViewOffset(width,height,-.2*width,0,width,height);
    resolution=width;
  }
  function draw(now:number){
    frame=0;
    if(document.hidden || !visible || context!.isContextLost()) return;
    if(now-last>=31 || reduce.matches || holeJourney()!==Math.round(holeJourney())){
      fit();
      hole.journey = holeJourney();
      hole.capture = Number(root.style.getPropertyValue('--capture'));
      hole.update(Math.min(.09,(now-last)*.001)*1.65,reduce.matches,false,camera);
      renderer.render(scene,camera);
      root.classList.add('rendered');
      last=now;
    }
    if(!reduce.matches && !document.querySelector("dialog[open]")) frame=requestAnimationFrame(draw);
  }
  function holeJourney(){return Number(root.dataset.journey ?? 0);}
  root.addEventListener("journey",refresh);
  function refresh(){
    if(!frame)frame=requestAnimationFrame(draw);
  }
  new ResizeObserver(refresh).observe(root);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh();}).observe(root);
  reduce.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  document.querySelector('dialog')?.addEventListener('close',refresh);
  canvas.addEventListener('webglcontextrestored',refresh);
  // Render the direct disk immediately, even if the lookup tables are still downloading.
  refresh();
  void hole.ready.then(refresh);
}
