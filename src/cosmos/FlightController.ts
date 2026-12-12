export type FlightMode = 'flight' | 'exploring' | 'returning' | 'departing' | 'arriving';
export const DEPARTURE_DURATION = 2.1;
export const ARRIVAL_DURATION = 1.9;
const smoothstep = (start: number, end: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

/** Pure flight state; no scroll position or camera state is a second source of truth. */
export class FlightController {
  flightProgress = 0;
  velocity = 0;
  mode: FlightMode = 'flight';
  transitionOpacity = 0;
  loops = 0;
  private transitionTime = 0;
  private entrySpeed = 0;
  private input = 0;
  private heldDirection = 0;

  readonly routeLength: number;
  private readonly captureDistance: number;
  private readonly diveDistance: number;

  constructor(routeLength: number, captureDistance = routeLength, diveDistance = routeLength) {
    this.routeLength = routeLength;
    this.captureDistance = captureDistance;
    this.diveDistance = diveDistance;
  }

  get distance() { return this.flightProgress * this.routeLength; }
  get transitProgress() {
    if (this.mode === 'departing') return Math.min(1, this.transitionTime / DEPARTURE_DURATION) * .5;
    if (this.mode === 'arriving') return .5 + Math.min(1, this.transitionTime / ARRIVAL_DURATION) * .5;
    return 0;
  }

  get departure() {
    if (this.mode !== 'departing') return null;
    const elapsed = Math.min(this.transitionTime, DEPARTURE_DURATION);
    const travel = this.diveDistance - this.distance;
    const averageSpeed = travel / DEPARTURE_DURATION;
    const entrySpeed = Math.min(this.entrySpeed, averageSpeed);
    const acceleration = (averageSpeed - entrySpeed) * 2 / DEPARTURE_DURATION;
    return {
      distance: this.distance + elapsed * (entrySpeed + .5 * acceleration * elapsed),
      speed: entrySpeed + acceleration * elapsed,
    };
  }

  wheel(delta: number, deltaMode = 0, pageHeight = 900) {
    if (this.mode !== 'flight' || !Number.isFinite(delta)) return;
    const pixels = delta * (deltaMode === 1 ? 16 : deltaMode === 2 ? pageHeight : 1);
    // Consume on the next frame so a fast trackpad and a mouse use the same state path.
    this.input += Math.max(-240, Math.min(240, pixels)) * .09;
  }

  hold(direction: number) {
    this.heldDirection = this.mode === 'flight' ? Math.sign(direction) : 0;
  }

  stop() { this.velocity = 0; this.input = 0; this.heldDirection = 0; }

  explore() {
    if (this.mode !== 'flight') return false;
    this.stop(); this.mode = 'exploring'; return true;
  }

  resume() {
    if (this.mode !== 'exploring') return;
    this.stop(); this.mode = 'returning'; this.transitionTime = 0;
  }

  restart() {
    if (this.mode !== 'flight') return;
    this.startLoop(Math.max(0, this.velocity));
  }

  private startLoop(entrySpeed: number) {
    this.entrySpeed = entrySpeed;
    this.stop(); this.mode = 'departing'; this.transitionTime = 0; this.transitionOpacity = 0;
  }

  update(delta: number, reducedMotion = false) {
    const dt = Math.max(0, Math.min(.05, delta));
    if (this.mode === 'exploring') return;
    if (this.mode === 'returning') {
      this.transitionTime += dt;
      if (this.transitionTime >= .85) this.mode = 'flight';
      return;
    }
    if (this.mode === 'departing' || this.mode === 'arriving') {
      this.transitionTime += dt;
      if (this.mode === 'departing') {
        this.transitionOpacity = smoothstep(reducedMotion ? .05 : .41, .49, this.transitProgress);
        if (this.transitionTime >= DEPARTURE_DURATION) {
          this.flightProgress = 0; this.stop(); this.loops++;
          this.mode = 'arriving'; this.transitionTime = 0; this.transitionOpacity = 1;
        }
      } else {
        this.transitionOpacity = 1 - smoothstep(.51, reducedMotion ? .72 : .94, this.transitProgress);
        if (this.transitionTime >= ARRIVAL_DURATION) { this.mode = 'flight'; this.transitionOpacity = 0; this.transitionTime = 0; }
      }
      return;
    }
    const desired = Math.max(-48, Math.min(48, this.velocity + this.input + this.heldDirection * 100 * dt));
    this.input = 0;
    this.velocity = desired;
    const damping = 4.2;
    const decay = Math.exp(-damping * dt);
    // Integrate exponential decay exactly, independent of frame rate.
    const next = this.distance + this.velocity * (1 - decay) / damping;
    this.velocity *= decay;
    if (Math.abs(this.velocity) < .025) this.velocity = 0;
    this.flightProgress = Math.max(0, Math.min(1, next / this.routeLength));
    if (next <= 0 && this.velocity < 0) this.stop();
    if (next >= this.captureDistance) this.startLoop(this.velocity);
  }
}
