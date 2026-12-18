uniform sampler2D uSky, uDeflection, uInverseRadius;
uniform mat4 uCameraToWorld, uWorldToHole, uHoleToWorld;
uniform vec3 uObserver;
uniform vec2 uProjectionDepth;
uniform float uHorizonRadius, uOuterRadius, uTime, uExposure;
uniform bool uOpticsReady;
uniform float uJourney, uCapture;

in vec3 vViewRay;
out vec4 pixelColor;
#define gl_FragColor pixelColor

const float pi = 3.141592653589793;
const float rad = 1.0;
#ifdef PORTRAIT
const float innerRadius = 2.22;
#else
const float innerRadius = 3.08;
#endif
#define IN(type) const in type
#define OUT(type) out type
#define Angle float
#define Real float
#define TimedAngle vec2
#define TimedInverseDistance vec2
#define RayDeflectionTexture sampler2D
#define RayInverseRadiusTexture sampler2D
#define RAY_DEFLECTION_TEXTURE_WIDTH textureSize(uDeflection, 0).x
#define RAY_DEFLECTION_TEXTURE_HEIGHT textureSize(uDeflection, 0).y
#define RAY_INVERSE_RADIUS_TEXTURE_WIDTH textureSize(uInverseRadius, 0).x
#define RAY_INVERSE_RADIUS_TEXTURE_HEIGHT textureSize(uInverseRadius, 0).y

#ifndef FLOAT_LINEAR
// Explicit interpolation also works on WebGL 2 devices without float filtering.
vec4 sampleRayTable(sampler2D image, vec2 uv) {
  ivec2 size = textureSize(image, 0);
  vec2 texel = clamp(uv * vec2(size) - .5, vec2(0.0), vec2(size - 1));
  ivec2 a = ivec2(texel);
  ivec2 b = min(a + 1, size - 1);
  vec2 f = fract(texel);
  vec4 low = mix(texelFetch(image, a, 0), texelFetch(image, ivec2(b.x, a.y), 0), f.x);
  vec4 high = mix(texelFetch(image, ivec2(a.x, b.y), 0), texelFetch(image, b, 0), f.x);
  return mix(low, high, f.y);
}

#define texture sampleRayTable
#endif
/* BRUNETON_TRACE */
#ifndef FLOAT_LINEAR
#undef texture
#endif

vec3 skyColor(vec3 direction) {
  vec2 uv = vec2(atan(direction.z, direction.x) / (2.0 * pi) + .5,
                 asin(clamp(direction.y, -1.0, 1.0)) / pi + .5);
  float stars = texture(uSky, uv).r;
  float latitude = direction.y - .28 * direction.x + .09;
  float dust = exp(-latitude * latitude * 11.);
  vec3 deep = vec3(.0011,.00165,.0044);
  #ifdef PORTRAIT
  return vec3(.85,.77,.65)*stars*.42;
  #endif
  return deep + vec3(.002,.004,.009) * dust + vec3(.58,.71,.90) * stars;
}

float hash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 f = fract(point);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
             mix(hash(cell + vec2(0, 1)), hash(cell + 1.0), f.x), f.y);
}

float orbitTrail(float angle, float phase, float length) {
  float arc = mod(angle - phase + pi, 2.0 * pi) - pi;
  float width = mix(length, length * .27, smoothstep(-.13, .08, arc));
  float distance = arc / width;
  return exp(-distance * distance);
}

vec4 diskLight(vec2 point, vec3 ray, float weight, float footprint) {
  float radius = length(point);
  if (radius <= innerRadius || radius >= uOuterRadius || weight <= 0.0) return vec4(0.0);

  float across = (radius - innerRadius) / (uOuterRadius - innerRadius);
  float angle = atan(point.y, point.x) - uTime * 1.62 / pow(radius, 1.5);
  vec2 winding = vec2(cos(angle + radius * .53), sin(angle + radius * .53));
  float coarse = noise(vec2(radius * 2.4 + winding.x, winding.y * 4.0));
  float fine = noise(vec2(radius * 10.0 + winding.x * 2.5, winding.y * 9.0));
  // Filter thin spiral filaments as the projected disk recedes.
  float phase = radius * 55. + 5. * winding.y + coarse * 7.;
  float resolved = 1. - smoothstep(.65, 3.14, footprint * 55.);
  fine = mix(.5, fine, 1. - smoothstep(.035, .15, footprint));
  coarse = mix(.5, coarse, 1. - smoothstep(.12, .48, footprint));
  float filaments = pow(.5 + .5 * cos(phase), 4.);
  float strands = (.15 + .98 * pow(.56 * coarse + .44 * fine, 1.55))
                * (1. + resolved * (filaments - .27) * .87);
  float troughOffset = (radius - 4.38) / .18;
  float rimOffset = (radius - 3.47) / .23;
  float trough = 1.0 - .48 * exp(-troughOffset * troughOffset);
  float rim = exp(-rimOffset * rimOffset);
  float hazeOffset = (radius - 3.62) / .71;
  float rimHaze = .042 * exp(-hazeOffset * hazeOffset);
  float streamAngle = angle + radius * .34;
  float stream = .14 * rim * (orbitTrail(streamAngle, .82, .72) + .55 * orbitTrail(streamAngle, 3.7, .94));
  float hot = exp(-across * 6.2);
  float edge = smoothstep(innerRadius, innerRadius + .22, radius)
             * (1.0 - smoothstep(.57, 1.0, across));
  vec2 tangential = vec2(-point.y, point.x) / radius;
  float beaming = .78 + .48 * dot(tangential, -ray.xy) / sqrt(radius / innerRadius);
  vec3 tint = mix(vec3(.65, .19, .065), vec3(1.0, .92, .83), pow(hot, .37));
  tint = mix(tint, vec3(.89,.94,1.), .46 * rim * beaming);
  float light = edge * beaming * (.94 * hot * strands * trough + .27 * rim * strands + rimHaze + stream);
  // Fade optical depth with emissivity so the faint outskirts transmit starlight.
  float opticalDepth = edge * (1.95 * hot + .28 * exp(-across * 3.));
  float opacity = 1. - exp(-opticalDepth);
  #ifdef PORTRAIT
    // Advect a warped density field around the disk. Filter only the
    // unresolved octaves so broad clouds survive near the grazing angle.
    float orbit = atan(point.y,point.x) - uTime*.096;
    vec2 flow = vec2(cos(orbit),sin(orbit));
    float curl = noise(flow*5. + vec2(radius*1.3,uTime*.11));
    float lane = radius + .38*(curl-.5);
    float clouds = noise(flow*9.+vec2(lane*2.,lane*.6));
    float grain = noise(flow*28.+vec2(lane*6.,curl*4.));
    float dust = noise(flow*78.+vec2(lane*17.,grain*3.));
    float plasma = .12 + 1.85*clouds*clouds + mix(.28,grain*.65,1.-smoothstep(.11,.45,footprint));
    plasma *= mix(1.,.25+1.6*dust,1.-smoothstep(.03,.15,footprint));
    float core = exp(-abs(lane-2.54)*5.);
    light = edge*beaming*exp(-across*5.2)*(.27+1.1*curl)*plasma*plasma*(.11+core*.48);
    tint = vec3(1.,.68,.4);
  #endif
  return vec4(tint * light * weight * uExposure, opacity * weight);
}

float viewDepth(float distance, vec3 viewRay) {
  float z = max(.101, distance * uHorizonRadius * -viewRay.z);
  return clamp(.5 * (1.0 - uProjectionDepth.x + uProjectionDepth.y / z), 0.0, 1.0);
}

void main() {
  vec3 viewRay = normalize(vViewRay);
  vec3 worldRay = normalize(mat3(uCameraToWorld) * viewRay);
  vec3 ray = normalize(mat3(uWorldToHole) * worldRay);
  float observerRadius = length(uObserver);
  float closest = -dot(uObserver, ray);
  float impact = length(cross(uObserver, ray));
  float pixelImpact = length(vec2(dFdx(impact), dFdy(impact)));
  vec3 sky = skyColor(worldRay);
  vec3 light = vec3(0.0);
  float depth = 1.0;
  float shadow = 0.0;
  float approxShadow = sqrt(max(0.0, 1.0 - 1.0 / max(1.01, observerRadius))) * 2.598076;

  #ifdef PORTRAIT
  float eclipse = smoothstep(.09,.89,uJourney)*(1.-uCapture);
  if(eclipse<1.){
  #endif
  if (observerRadius <= 1.045) {
    shadow = 1.0;
    depth = 0.0;
  } else if (closest > -uOuterRadius && impact < uOuterRadius * 1.3) {
    if (uOpticsReady) {
      vec3 radial = uObserver / observerRadius;
      vec3 rayNormal = cross(radial, ray);
      float rayNormalLength = length(rayNormal);
      if (rayNormalLength > 1e-6) {
        vec3 orbitNormal = rayNormal / rayNormalLength;
        vec3 tangent = cross(orbitNormal, radial);
        vec3 intersectionAxis = cross(vec3(0.0, 0.0, 1.0), orbitNormal);
        vec3 axis = intersectionAxis / max(1e-6, length(intersectionAxis));
        if (dot(axis, tangent) < 0.0) axis = -axis;
        float alpha = atan(abs(dot(axis, tangent)), dot(axis, radial));
        // Convert the orthonormal view ray to the pseudo-Cartesian tracing basis.
        float delta = atan(rayNormalLength, dot(radial, ray) * sqrt(1.0 - 1.0 / observerRadius));
        float u0, phi0, t0, weight0, u1, phi1, t1, weight1;
        float bend = TraceRay(uDeflection, uInverseRadius, observerRadius, delta, alpha,
                              1.0 / innerRadius, 1.0 / uOuterRadius,
                              u0, phi0, t0, weight0, u1, phi1, t1, weight1);

        float edgeWidth = max(.002, fwidth(impact) * .63);
        shadow = closest > 0.0 ? 1.0 - smoothstep(approxShadow - edgeWidth, approxShadow + edgeWidth, impact) : 0.0;
        if (bend >= 0.0 && !isinf(bend)) {
          vec3 bentRay = radial * cos(delta + bend) + tangent * sin(delta + bend);
          float lensZone = .81 * (1.0 - smoothstep(3.4, 7.0, impact));
          sky = mix(sky, skyColor(mat3(uHoleToWorld) * bentRay), lensZone);
        }
        // A single disk crossing can change slots at periapsis. Differentiate
        // the continuous radius before branching, not each half of the image.
        float r0 = 1. / max(u0, 1. / uOuterRadius);
        float r1 = 1. / max(u1, 1. / uOuterRadius);
        float sharedWidth = fwidth(min(r0, r1));
        float width0 = r0 <= r1 ? sharedWidth : fwidth(r0);
        float width1 = r1 <= r0 ? sharedWidth : fwidth(r1);
        // At the turning point dr/dphi vanishes. Use dr/db there instead
        // of a pixel quad that may span opposite sides of the ray orbit.
        float lapse = sqrt(1. - 1. / observerRadius);
        float b = impact / lapse;
        float r = min(r0, r1);
        float tangentB = r * inversesqrt(max(.01, 1. - 1. / r));
        float turn = 1. - smoothstep(.001, .025, abs(b / tangentB - 1.));
        float turnWidth = pixelImpact / lapse * pow(max(.01, 1. - 1. / r), 1.5)
                        / max(.1, 1. - 1.5 / r);
        if (r0 <= r1) width0 = mix(width0, turnWidth, turn);
        if (r1 <= r0) width1 = mix(width1, turnWidth, turn);
        if (u1 > 0.0 && weight1 > 0.0) {
          vec3 position = (radial * cos(phi1) + tangent * sin(phi1)) / u1;
          vec4 farDisk = diskLight(position.xy, ray, weight1, width1);
          // Only a real foreground intersection attenuates this radiance.
          light = farDisk.rgb;
          sky *= 1.0 - farDisk.a;
          if (farDisk.a > .035) depth = viewDepth(closest, viewRay);
        }
        if (u0 > 0.0 && weight0 > 0.0) {
          vec3 position = (radial * cos(phi0) + tangent * sin(phi0)) / u0;
          vec4 nearDisk = diskLight(position.xy, ray, weight0, width0);
          light = light * (1.0 - nearDisk.a) + nearDisk.rgb;
          sky *= 1.0 - nearDisk.a;
          if (nearDisk.a > .035) depth = viewDepth(closest, viewRay);
        }
      } else if (closest > 0.0) {
        shadow = 1.0;
      }
    } else {
      // Keep a quiet silhouette and the direct disk during loading or on fetch failure.
      float edgeWidth = max(.002, fwidth(impact) * .63);
      shadow = closest > 0.0 ? 1.0 - smoothstep(approxShadow - edgeWidth, approxShadow + edgeWidth, impact) : 0.0;
      float distance = -uObserver.z / (abs(ray.z) > 1e-5 ? ray.z : 1e-5);
      vec2 point = (uObserver + ray * distance).xy;
      float footprint = fwidth(length(point));
      if (abs(ray.z) > 1e-5) {
        if (distance > 0.0 && (shadow < .5 || distance < closest)) {
          vec4 disk = diskLight(point, ray, 1.0, footprint);
          light = disk.rgb;
          sky *= 1.0 - disk.a;
          if (disk.a > .035) depth = viewDepth(closest, viewRay);
        }
      }
    }
    if (shadow > .5) depth = min(depth, viewDepth(max(.015, closest - 1.0), viewRay));
    if (closest > 0.0 && impact > approxShadow - .03) {
      // Light scattered around the apparent rim, stronger above the disk.
      float gap = (impact - approxShadow) / max(.4, approxShadow);
      float height = (uObserver.z + closest * ray.z) / max(.1, impact);
      float upperGlow = .73 + .27 * clamp(height, -1.0, 1.0);
      float halo = .032 * exp(-gap * gap * 94.0) + .022 * exp(-gap * gap * 9.0);
      float approach = smoothstep(1.45, 2.7, observerRadius);
      float visibility = approach * (1.0 - shadow) * uExposure;
      light += vec3(1.0, .77, .52) * halo * upperGlow * visibility;

      // Project orbital light into the same tilted frame as the disk.
      vec3 east = vec3(-uObserver.y, uObserver.x, 0.0) / max(.001, length(uObserver.xy));
      vec3 north = cross(uObserver / observerRadius, east);
      float azimuth = atan(dot(ray, north), dot(ray, east)) + gap * 2.2;
      float flowingLight = .091 * orbitTrail(azimuth, uTime * .52 + .45, .68)
                         + .056 * orbitTrail(azimuth, uTime * .43 + 3.65, .89);
      float band = (gap - .057) / .046;
      float spread = .78 * exp(-band * band) + .22 * exp(-gap * gap * 35.0);
      light += vec3(1.0, .88, .72) * flowingLight * spread * visibility;
    }
  }

  #ifdef PORTRAIT
    // A single turbulent field follows the bent disk. Its two distant
    // images fold down into the same tangent as the foreground at the limbs.
    vec3 eastAxis = normalize(vec3(-uObserver.y,uObserver.x,0.));
    vec3 northAxis = cross(uObserver/observerRadius,eastAxis);
    vec2 q = closest*vec2(dot(ray,eastAxis),dot(ray,northAxis));
    float gap = impact-approxShadow;
    // Preserve the original foreground stream through the photon ring.
    // Only the faint outskirts turn back around the projected ellipse.
    float reach = abs(q.x);
    float tail = smoothstep(3.45,5.9,reach);
    float plane = q.y + .24*sqrt(max(.0,1.-tail*tail));
    float spill = smoothstep(1.85,3.75,reach);
    float rim = gap-.27;
    float scatter = .0;
    for(int layer=0;layer<2;layer++){
      bool farSide = layer==1;
      float lane = farSide ? rim : plane;
      if(abs(lane)>1.75 || (farSide && (gap<-.04 || spill>.999))) continue;
      float along = farSide ? atan(q.x,abs(q.y))*2.65 : q.x + sign(q.x)*tail*tail*.42;
      vec2 uv = vec2(along+uTime*.22,lane);
      float eddy = noise(uv*vec2(1.7,2.)+uTime*.04);
      uv.y += .095*(eddy-.5)+.019*sin(uv.x*3.6+.84*eddy);
      float gas = noise(uv*vec2(2.3,7.)+eddy);
      float silk = noise(uv*vec2(4.,23.)+gas*1.5);
      float dust = noise(uv*vec2(13.,57.)+silk*1.4);
      float fleck = noise(uv*vec2(52.,95.)+dust);
      float density = pow(.42*gas+.31*silk+.2*dust+.07*fleck,3.);
      float width = abs(uv.y);
      float foreground = exp(-reach*.175)*(1.-smoothstep(4.7,6.05,reach));
      float flux = farSide ? (.55+.33*eddy)*(1.-spill)*smoothstep(-.04,.2,gap) : foreground;
      float veil = exp(-width*5.4);
      float core = exp(-width*24.);
      scatter += flux*(veil*(.08+3.6*density+1.85*pow(fleck,11.))+core*(.41+gas));

    }
    scatter += .48*exp(-abs(gap-.024)*70.)+.032*exp(-abs(gap)*4.);
    float radius = length(vec2(q.x,q.y/.145));
    float outer = smoothstep(3.3,5.3,impact)*(1.-smoothstep(5.8,6.7,radius));
    if(outer>0.){
      float az = atan(q.x,-q.y/.145) + uTime*.043;
      vec2 strand = vec2(cos(az),sin(az));
      float grain = noise(strand*17.+radius*3.);
      float drift = radius-5.53+.17*(grain-.5);
      float wisps = noise(strand*36.+drift*11.);
      scatter += outer*exp(-abs(drift)*3.1)*(.035+.38*grain*wisps);
    }
    light += vec3(1.,.685,.39)*scatter;
  }
  if(eclipse>0.){
    // Same angular radius as the shadow. Rotate the sun around the limb
    // and sample the surface on a sphere, keeping the terminator continuous.
    vec2 xy = viewRay.xy*observerRadius/approxShadow;
    float r = length(xy);
    float z = sqrt(max(0.,1.-r*r));
    float phase = uJourney*1.44-.78+.09*sin(uTime*.15);
    float optics = 1.-smoothstep(.0,.82,abs(uJourney-2.));
    float tech = 1.-smoothstep(.0,.82,abs(uJourney-3.));
    float music = 1.-smoothstep(.0,.82,abs(uJourney-4.));
    float signal = smoothstep(4.25,5.,uJourney);
    vec3 sun = normalize(vec3(cos(phase),sin(phase),-.37+.36*sin(phase*1.4)));
    vec3 normal = vec3(xy,z);
    float diffuse = max(0.,dot(normal,sun));
    vec2 terrain = vec2(atan(xy.x,z)+uJourney*.56+uTime*.029,asin(clamp(xy.y,-1.,1.)));
    float relief = noise(terrain*5.);
    relief = .55*relief+.45*noise(terrain*14.+relief);
    relief = .64*relief+.36*noise(terrain*46.+relief*3.);
    float grain = noise(terrain*132.+relief*5.);
    float albedo = pow(.74*relief+.26*grain,2.4);
    // Optical fringes, a meridian grid, fine grooves and a beacon.
    float bands = .5+.5*sin(terrain.y*36.+relief*5.+terrain.x*1.8);
    vec2 grid = abs(sin(terrain*vec2(16.,12.)));
    float mesh = 1.-smoothstep(.0,.09,min(grid.x,grid.y));
    float grooves = .5+.5*cos(terrain.y*100.+terrain.x*2.5);
    albedo = mix(albedo,.1+.36*bands*relief,optics);
    albedo = mix(albedo,.085+grain*.07+mesh*.38,tech);
    albedo = mix(albedo,.08+.2*grooves+.08*bands,music);
    float body = (.015+albedo)*(.009+diffuse*.94);
    body += .011*mesh*tech + signal*.08*pow(max(0.,dot(normal,normalize(vec3(.5,.4,.77)))),240.);
    float edge = pow(diffuse,3.)*exp(-z*6.);
    float corona = (.012+pow(diffuse,5.)*.33)*exp(-abs(r-1.)*14.);
    float surface = (body+edge)*(1.-smoothstep(.985,1.005,r))+corona;
    surface += (.032+diffuse*1.9)*exp(-abs(r-1.)*130.);
    float pulse = fract(uTime*.17);
    surface += signal*.032*(1.-pulse)*exp(-abs(r-1.-pulse*.55)*120.);
    vec3 color = mix(vec3(1.,.697,.385),vec3(.94,.87,.74),optics+tech*.65);
    light = mix(light,color*surface,eclipse);
    sky *= 1.-eclipse;
  }
  #endif
  gl_FragDepth = depth;
  gl_FragColor = vec4(light, 1.0);
  #include <tonemapping_fragment>
  gl_FragColor.rgb += sky * (1.0 - shadow);
  // Bring the last peripheral light down before the camera crosses the horizon.
  gl_FragColor.rgb *= smoothstep(1.045, 1.95, observerRadius);
  #include <colorspace_fragment>
}
