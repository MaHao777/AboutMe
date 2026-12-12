import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { BLACK_HOLE_CAPTURE_DISTANCE, BLACK_HOLE_Y, BLACK_HOLE_Z } from './universeData';

export interface CameraFocus { position: Vector3; radius: number; panelFraction: number; }

export class CameraController {
  readonly camera = new PerspectiveCamera(53, 1, .1, 850);
  private focusing = false;
  private blendTime = 1;
  private look = new Vector3();
  private desiredPosition = new Vector3();
  private desiredLook = new Vector3();
  private readonly holeCenter = new Vector3(0, BLACK_HOLE_Y, BLACK_HOLE_Z);
  private readonly beyondHole = new Vector3(0, BLACK_HOLE_Y, BLACK_HOLE_Z - 32);

  constructor() { this.snap(0); }

  focusViewDirection(radius: number, panelFraction: number) {
    const tangent = Math.tan(53 * Math.PI / 360);
    const availableWidth = Math.max(.3, 1 - panelFraction - .08);
    const distance = Math.max(radius / (tangent * .73), radius / (tangent * this.camera.aspect * availableWidth));
    return new Vector3(distance * tangent * this.camera.aspect * panelFraction, distance * .14, distance);
  }

  snap(distance: number) {
    this.camera.position.set(0, 6.3, -distance + 17);
    this.look.set(0, .2, -distance - 24);
    this.camera.lookAt(this.look);
  }

  update(dt: number, distance: number, velocity: number, focus: CameraFocus | null, transit = 0, reducedMotion = false) {
    let roll = 0;
    const portraitWidening = 22 * (1 - MathUtils.smoothstep(this.camera.aspect, .42, .9));
    let fov = focus ? 53 : 53 + portraitWidening + Math.abs(velocity) * .025;
    if (focus) {
      const scale = Math.max(2.6, focus.radius);
      const direction = this.focusViewDirection(scale, focus.panelFraction);
      this.desiredPosition.copy(focus.position).add(direction);
      this.desiredLook.copy(focus.position).add(new Vector3(direction.x, 0, 0));
    } else {
      this.desiredPosition.set(0, 6.3 + Math.abs(velocity) * .009, -distance + 17 + Math.abs(velocity) * .018);
      this.desiredLook.set(0, .2, -distance - 24);
      if (!reducedMotion) {
        const approach = MathUtils.smoothstep(distance, -BLACK_HOLE_Z - 125, -BLACK_HOLE_Z - 22);
        this.desiredPosition.x = 7 * Math.sin(approach * Math.PI * .5) * Math.min(1, this.camera.aspect);
        this.desiredPosition.y -= 2.15 * approach;
        this.desiredLook.lerp(this.holeCenter, approach);
      }
    }
    if (!focus && transit > 0 && !reducedMotion) {
      if (transit < .5) {
        const side = MathUtils.smoothstep(distance, BLACK_HOLE_CAPTURE_DISTANCE, -BLACK_HOLE_Z - 30);
        const plunge = MathUtils.smoothstep(distance, -BLACK_HOLE_Z - 25, -BLACK_HOLE_Z + 14);
        this.desiredPosition.x = (this.desiredPosition.x + 4 * side * Math.min(1, this.camera.aspect)) * (1 - plunge);
        this.desiredPosition.y = MathUtils.lerp(this.desiredPosition.y, BLACK_HOLE_Y, plunge);
        this.desiredPosition.z = Math.max(this.desiredPosition.z, BLACK_HOLE_Z + 4);
        this.desiredLook.lerp(this.beyondHole, plunge);
        fov += 5 * plunge;
      } else {
        const emerge = (1 - transit) * 2;
        this.desiredPosition.set(0, 6.3 + emerge, 17 - emerge * 8);
        this.desiredLook.set(0, .2, -24 - emerge * 12);
        fov = 53 + portraitWidening + emerge * 15;
        roll = -Math.sin(emerge * Math.PI) * .08;
      }
    }
    // Ramp the tracking rate on both cuts, retaining the current pose on reversal.
    if (this.focusing !== !!focus) {
      this.focusing = !!focus;
      this.blendTime = 0;
    }
    this.blendTime += dt;
    const rate = 6.8 * MathUtils.smoothstep(this.blendTime - dt * .5, 0, .24);
    const smooth = reducedMotion ? 1 : 1 - Math.exp(-rate * dt);
    this.camera.position.lerp(this.desiredPosition, smooth);
    this.look.lerp(this.desiredLook, smooth);
    this.camera.lookAt(this.look);
    this.camera.rotateZ(roll);
    this.camera.fov = MathUtils.lerp(this.camera.fov, fov, smooth);
    this.camera.updateProjectionMatrix();
  }
}
