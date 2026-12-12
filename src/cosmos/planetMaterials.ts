import { AdditiveBlending, BackSide, Color, DoubleSide, ShaderMaterial } from 'three';

const vertex = /* glsl */`
varying vec3 vLocal;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;
varying vec2 vUv;
void main() {
  vLocal = normalize(position);
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPosition = world.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** Deterministic, texture-free materials: each world carries its subject in its surface. */
export function createPlanetSurface(theme: number, color: string) {
  return new ShaderMaterial({
    uniforms: { uTheme: { value: theme }, uColor: { value: new Color(color) }, uHighlight: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: /* glsl */`
precision highp float;
uniform float uTheme;
uniform vec3 uColor;
uniform float uHighlight;
varying vec3 vLocal;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;
varying vec2 vUv;

float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(.17,.31,.53)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float f = .52 * noise(p); p = p * 2.03 + 7.2;
  f += .26 * noise(p); p = p * 2.01 + 3.1;
  f += .13 * noise(p); p = p * 2.07 + 9.3;
  return f + .065 * noise(p);
}
float line(float p, float width) { return 1.0 - smoothstep(width, width + max(fwidth(p), width * .5), abs(p)); }
float grid(float x, float frequency, float width) { return line(fract(x * frequency) - .5, width); }

void main() {
  vec3 p = normalize(vLocal), n = normalize(vWorldNormal);
  vec3 view = normalize(cameraPosition - vWorldPosition);
  vec3 light = normalize(vec3(-.94, .68, .48));
  float sun = dot(n, light);
  float diffuse = smoothstep(-.16,.22,sun) * max(.0, sun + .09);
  float facing = max(dot(n, view), 0.0);
  float rim = pow(1.0 - facing, 3.5);
  float longitude = atan(p.z, p.x) / 6.2831853 + .5;
  float latitude = asin(p.y) / 3.14159265 + .5;
  float terrain = fbm(p * 4.2);
  vec3 base = vec3(.1);
  vec3 emission = vec3(0.0);
  float metal = .0;

  if (uTheme < .5) {
    // A warm observatory globe: weathered amber, engraved meridians and a gold equator.
    float bands = fbm(vec3(p.x * 3., p.y * 28. + terrain * 3., p.z * 3.));
    base = mix(vec3(.115,.054,.018), vec3(.63,.35,.115), smoothstep(.15,.8,bands));
    base = mix(base, vec3(.88,.67,.31), .24 * smoothstep(.56,.75,terrain));
    float meridians = max(grid(longitude, 16.0, .008), grid(latitude, 10.0, .010));
    base *= 1.0 - meridians * .46;
    emission = vec3(.94,.61,.22) * (line(p.y, .007) * .32 + meridians * .045);
    // A compass rose stamped into the brass; the outer belt carries degree marks.
    float dial = length(p.xy);
    float bearing = atan(p.y, p.x);
    float needle = .09 + .34 * pow(abs(cos(bearing * 2.)), 7.);
    float rose = (1. - smoothstep(needle, needle + .018, dial)) * (.65 + .35 * sign(sin(4. * bearing)));
    float engraving = max(rose, line(dial - .45, .013));
    base = mix(base, vec3(.96,.69,.26), engraving * .85);
    float degrees = line(abs(p.y) - .09, .008) + step(.72, cos(longitude * 6.2831853 * 36.)) * line(p.y, .056);
    emission += vec3(.9,.53,.16) * degrees * .28;
    metal = .35;
  } else if (uTheme < 1.5) {
    // Optical research: inky sapphire, concentric interference and a luminous caustic.
    float wave = sin(p.y * 27.0 + sin(p.x * 9.0 + p.z * 5.0) * 1.8 + terrain * 4.0);
    float waveLine = pow(.5 + .5 * wave, 15.0);
    float fringe = pow(.5 + .5 * cos(58. * p.y + terrain * 14.), 8.);
    waveLine *= .5 + .5 * terrain;
    base = mix(vec3(.013,.06,.105), vec3(.045,.27,.38), terrain);
    base += vec3(.03,.14,.18) * (.5 + .5 * wave);
    emission = vec3(.14,.72,.92) * waveLine * .38 + vec3(.16,.25,.78) * fringe * .16;
    float pole = line(p.y + .1 * p.x, .008);
    emission += vec3(.63,.97,1.0) * pole * .5;
    // A circular optical aperture cuts through the wider interference field.
    float aperture = length(cross(p, normalize(vec3(-.68,.22,.7))));
    float lens = 1. - smoothstep(.54,.56,aperture);
    vec3 glass = mix(vec3(.015,.038,.11), vec3(.12,.53,.68), aperture * 1.6);
    base = mix(base, glass, lens * .9);
    emission = mix(emission, vec3(.16,.74,1.) * (.10 + .38 * line(sin(aperture * 25.), .13)), lens);
    emission += vec3(.68,.94,1.) * line(aperture - .57, .013) * .8;
    metal = .82;
  } else if (uTheme < 2.5) {
    // Engineering: machined ceramic tiles, inset seams and a violet power bus.
    vec2 tile = vec2(longitude * 22.0, latitude * 14.0);
    tile.x += mod(floor(tile.y), 2.0) * .5;
    vec2 cell = abs(fract(tile) - .5);
    float seam = smoothstep(.45, .49, max(cell.x, cell.y));
    float tileNoise = hash(vec3(floor(tile), 5.0));
    base = mix(vec3(.085,.072,.135), vec3(.15,.132,.215), tileNoise);
    float bevel = smoothstep(.38,.45,max(cell.x,cell.y)) * (1. - seam);
    base *= 1.0 - .8 * seam + bevel * (.25 + tileNoise);
    float power = line(p.y, .011) + line(p.y - .43, .005) * .35;
    emission = vec3(.63,.38,1.0) * (power * .55 + seam * .06);
    // Recessed ventilation bays alternate with enamel panels and amber status lamps.
    vec2 bay = fract(vec2(longitude * 8., latitude * 5.)) - .5;
    float vent = (1. - smoothstep(.26,.29,abs(bay.x))) * (1. - smoothstep(.20,.24,abs(bay.y)));
    base = mix(base, vec3(.022,.019,.042), vent * (.5 + .5 * cos(bay.y * 68.)));
    float lamp = 1. - smoothstep(.035,.065,length(bay - vec2(.32,-.27)));
    emission += vec3(.99,.51,.16) * lamp * .85;
    metal = .75;
  } else if (uTheme < 3.5) {
    // A living world: continents, deep jade oceans, coastal shelves and cloud veils.
    float continent = fbm(p * 3.3 + vec3(3.4,1.0,8.7));
    float land = smoothstep(.46,.49,continent);
    vec3 ocean = mix(vec3(.006,.038,.052), vec3(.018,.18,.19), smoothstep(.23,.49,continent));
    vec3 earth = mix(vec3(.04,.14,.075), vec3(.27,.39,.19), terrain);
    earth = mix(earth, vec3(.55,.56,.37), smoothstep(.65,.77,continent) * .5);
    float coast = smoothstep(.43,.465,continent) * (1.0 - smoothstep(.47,.49,continent));
    base = mix(ocean, earth, land) + vec3(.07,.17,.12) * coast;
    float ice = smoothstep(.86,.98,abs(p.y) + terrain * .08);
    base = mix(base, vec3(.66,.76,.70), ice);
    float cloud = smoothstep(.64,.78,fbm(p * 9.0 + vec3(p.y * 5.0,terrain * 3.,terrain * 2.)));
    base = mix(base, vec3(.67,.78,.72), cloud * .62);
    // Pale mountain spines and turquoise shallows remain readable from flight.
    float ridge = 1. - smoothstep(.015,.12,abs(terrain - .52));
    base += vec3(.24,.20,.095) * ridge * land * (1. - ice) * (1. - cloud);
    emission = vec3(.015,.16,.12) * coast * (1. - ice);
    metal = (1.0 - land) * .45;
  } else {
    // Communications: black pearl substrate under rose-gold network great circles.
    float a = line(dot(p, normalize(vec3(.4,.7,.6))), .009);
    float b = line(dot(p, normalize(vec3(-.7,.3,.4))), .009);
    float c = line(dot(p, normalize(vec3(.3,-.7,.65))), .009);
    float routes = max(a,max(b,c));
    float aurora = abs(dot(p, normalize(vec3(.4,.7,.6))));

    float nodes = max(a*b, max(b*c,c*a));
    base = mix(vec3(.035,.016,.036), vec3(.17,.065,.095), terrain);
    emission = vec3(1.0,.46,.43) * (routes * .38 + .13 * exp(-aurora * 23.) + nodes * 1.1);
    float latitudeBand = grid(latitude, 10.0, .012);
    base += vec3(.04,.015,.025) * latitudeBand;
    // Relay stations sit at the crossings of two great-circle antenna paths.
    vec3 relay = normalize(cross(vec3(.4,.7,.6), vec3(-.7,.3,.4)));
    float station = length(cross(p, relay));
    float beacon = exp(-station * station * 145.);
    emission += vec3(1.,.51,.31) * (beacon * 1.5 + .55 * line(station - .21, .017));
    base += vec3(.11,.038,.045) * line(station - .32, .025);
    metal = .8;
  }
  float specular = pow(max(dot(n,normalize(light + view)),0.0), mix(28.0,85.0,metal));
  // Use surface derivatives for relief without another noise pass.
  float relief = dot(base, vec3(.3,.55,.15));
  vec2 slope = vec2(dFdx(relief), dFdy(relief));
  float detail = 1. - smoothstep(.012,.045,length(fwidth(p)));
  float grain = clamp(dot(slope,vec2(-1.,.75)), -.14,.14);
  vec3 lighting = base * (vec3(.038,.052,.09) + diffuse * (1.24 + grain * detail * 2.));
  vec3 reflection = mix(vec3(.82,.91,1.),uColor,.45);
  lighting += reflection * pow(max(dot(n,normalize(vec3(.85,.3,-.48))),0.),5.) * .24;
  lighting += vec3(.72,.86,1.0) * specular * metal * .42;
  lighting += emission * (.41 + .39 * diffuse + .24 * uHighlight);
  lighting += reflection * rim * (.08 + .38 * diffuse + .25 * uHighlight);
  gl_FragColor = vec4(lighting,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

export function createAtmosphere(color: string) {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uHighlight: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: /* glsl */`
uniform vec3 uColor;
uniform float uHighlight;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;
void main() {
  vec3 view = normalize(cameraPosition - vWorldPosition);
  float facing = abs(dot(normalize(vWorldNormal),view));
  // Fade at both shell boundaries, rather than drawing a hard glowing rim.
  float d = (facing-.17)/.16;
  float edge = exp(-d*d) * smoothstep(0.0,.085,facing);
  gl_FragColor = vec4(uColor, edge * (.12 + uHighlight * .18));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
}

export function createPlanetRing(color: string, organic: boolean) {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uOrganic: { value: organic ? 1 : 0 } },
    vertexShader: /* glsl */`varying vec3 vPosition; void main() { vPosition = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
uniform vec3 uColor;
uniform float uOrganic;
varying vec3 vPosition;
void main() {
  float radius = length(vPosition.xy);
  float normalizedRadius = (radius - 1.19) / .36;
  float fine = sin(radius * 390.0) * .5 * (1. - smoothstep(.003,.016,fwidth(radius))) + .5;
  float broad = .5 + .5 * sin(radius * 73.0 + sin(radius * 127.0) * .6);
  float gap = 1.0 - smoothstep(.018,.024,abs(radius - 1.36));
  float opacity = (.15 + fine * .25 + broad * .16) * (1.0 - gap * .9);
  if (uOrganic < .5) {
    float ticks = smoothstep(.48,.74,cos(atan(vPosition.y,vPosition.x) * 48.));
    opacity = .12 + .68 * (1. - smoothstep(.004,.014,abs(radius - 1.48)))
      + ticks * .55 * smoothstep(1.38,1.42,radius) * (1. - smoothstep(1.46,1.48,radius));
  }
  opacity *= smoothstep(0.0,.06,normalizedRadius) * (1.0 - smoothstep(.92,1.0,normalizedRadius));
  vec2 axis = normalize(vec2(.92,-.39));
  float shadow = smoothstep(.0,.5,dot(vPosition.xy,axis)) *
    (1. - smoothstep(.66,.98,abs(dot(vPosition.xy,vec2(-axis.y,axis.x)))));
  opacity *= 1. - shadow * .7;
  vec3 tint = mix(uColor, vec3(.8,.88,.76), uOrganic * .2 + fine * .12);
  gl_FragColor = vec4(tint,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    side: DoubleSide, transparent: true, depthWrite: false,
  });
}
