import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { Camera, PerspectiveCamera } from 'three';

/** Cover the route reset only after the world-space horizon surrounds the viewer. */
export class WarpTransit {
  readonly group = new Group();
  private screen: Mesh<PlaneGeometry, ShaderMaterial>;
  private direction = new Vector3();
  private worldPosition = new Vector3();

  constructor() {
    this.group.name = 'black-hole-transit';
    this.group.visible = false;
    const material = new ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uReducedMotion: { value: 0 },
      },
      vertexShader: /* glsl */ `
        void main() {
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform float uReducedMotion;
        void main() {
          float p = clamp(uProgress,0.,1.);
          float entry = smoothstep(.28,.44,p);
          float exit = 1.-smoothstep(.57,.96,p);
          if (uReducedMotion>.5) entry = smoothstep(0.,.40,p);
          // The world-space horizon supplies the entry silhouette. This layer
          // only covers the reset after the viewer has crossed into darkness.
          gl_FragColor = vec4(vec3(.0003,.0004,.0007),entry*exit);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.screen=new Mesh(new PlaneGeometry(2,2),material);
    this.screen.name='horizon-reset-cover';
    this.screen.renderOrder=1000;
    this.screen.frustumCulled=false;
    this.group.add(this.screen);
  }

  update(progress: number,camera: Camera,reducedMotion: boolean,aspect?: number) {
    const value=Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):0;
    this.group.visible=value>0&&value<1;
    if (!this.group.visible) return;
    const perspective=camera as PerspectiveCamera;
    const ratio=aspect??perspective.aspect??1;
    const safeAspect=Number.isFinite(ratio)&&ratio>0?ratio:1;
    const fov=Number.isFinite(perspective.fov)?perspective.fov:53;
    const distance=1.5;
    const halfHeight=Math.tan(fov*Math.PI/360)*distance;
    camera.getWorldPosition(this.worldPosition);
    camera.getWorldDirection(this.direction);
    this.group.position.copy(this.worldPosition).addScaledVector(this.direction,distance);
    camera.getWorldQuaternion(this.group.quaternion);
    this.screen.scale.set(halfHeight*safeAspect*1.025,halfHeight*1.025,1);
    this.screen.material.uniforms.uProgress.value=value;
    this.screen.material.uniforms.uReducedMotion.value=reducedMotion?1:0;
  }
}
