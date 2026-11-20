uniform sampler2D uSky, uDeflection, uInverseRadius;
uniform mat4 uCameraToWorld, uWorldToHole, uHoleToWorld;
uniform vec3 uObserver;
uniform vec2 uProjectionDepth;
uniform float uHorizonRadius, uOuterRadius, uTime, uExposure;
uniform bool uOpticsReady;

in vec3 vViewRay;
out vec4 pixelColor;
#define gl_FragColor pixelColor

const float pi = 3.141592653589793;
const float rad = 1.0;
const float innerRadius = 3.08;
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
  return vec3(.00152, .00243, .0056) + vec3(.50, .62, .80) * stars;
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

vec4 diskLight(vec2 point, vec3 ray, float weight) {
  float radius = length(point);
  if (radius <= innerRadius || radius >= uOuterRadius || weight <= 0.0) return vec4(0.0);

  float across = (radius - innerRadius) / (uOuterRadius - innerRadius);
  float angle = atan(point.y, point.x) - uTime * 1.62 / pow(radius, 1.5);
  vec2 winding = vec2(cos(angle + radius * .53), sin(angle + radius * .53));
  float coarse = noise(vec2(radius * 2.4 + winding.x, winding.y * 4.0));
  float fine = noise(vec2(radius * 10.0 + winding.x * 2.5, winding.y * 9.0));
  float strands = .24 + .76 * pow(.56 * coarse + .44 * fine, 1.45);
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
  float beaming = .73 + .33 * dot(tangential, -ray.xy) / sqrt(radius / innerRadius);
  vec3 tint = mix(vec3(.64, .30, .15), vec3(1.0, .87, .72), pow(hot, .37));
  float light = edge * beaming * (.94 * hot * strands * trough + .27 * rim * strands + rimHaze + stream);
  return vec4(tint * light * weight * uExposure, edge * weight * (.53 + .35 * hot));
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
  vec3 sky = skyColor(worldRay);
  vec3 light = vec3(0.0);
  float depth = 1.0;
  float shadow = 0.0;
  float approxShadow = sqrt(max(0.0, 1.0 - 1.0 / max(1.01, observerRadius))) * 2.598076;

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
        if (u1 > 0.0 && weight1 > 0.0) {
          vec3 position = (radial * cos(phi1) + tangent * sin(phi1)) / u1;
          vec4 farDisk = diskLight(position.xy, ray, weight1);
          light = farDisk.rgb * .71;
          sky *= 1.0 - farDisk.a;
          if (farDisk.a > .035) depth = viewDepth(closest, viewRay);
        }
        if (u0 > 0.0 && weight0 > 0.0) {
          vec3 position = (radial * cos(phi0) + tangent * sin(phi0)) / u0;
          vec4 nearDisk = diskLight(position.xy, ray, weight0);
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
      if (abs(ray.z) > 1e-5) {
        float distance = -uObserver.z / ray.z;
        if (distance > 0.0 && (shadow < .5 || distance < closest)) {
          vec4 disk = diskLight((uObserver + ray * distance).xy, ray, 1.0);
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

  gl_FragDepth = depth;
  gl_FragColor = vec4(light, 1.0);
  #include <tonemapping_fragment>
  gl_FragColor.rgb += sky * (1.0 - shadow);
  #include <colorspace_fragment>
}
