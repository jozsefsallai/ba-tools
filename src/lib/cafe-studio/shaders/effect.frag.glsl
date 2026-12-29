// Foam, steam and light. Textures say with their red how much of it there is, and noise that
// scrolls through moves them.

uniform float time;
uniform vec3 tint;
uniform float opacity;
uniform float cutoff;
uniform vec2 speed;
uniform vec2 clamps;

#ifdef HAS_MAP
uniform sampler2D map;
#endif

#ifdef HAS_MASK
uniform sampler2D mask;
uniform vec4 maskTransform;
uniform vec2 maskSpeed;
uniform vec2 maskClamps;
#endif

#ifdef HAS_DISTORTION
uniform sampler2D distortion;
uniform vec4 distortionTransform;
uniform vec2 distortionSpeed;
uniform vec2 distortionClamps;
uniform vec2 distortionStrength;
#endif

varying vec2 vTexture;

// Clamped axes stay where they are, as they'd only scroll out of sight
vec2 scrolled(vec2 at, vec2 movement, vec2 clamped) {
  return at + fract(movement * time) * (1.0 - clamped);
}

vec2 transformed(vec4 transform) {
  return vTexture * transform.xy + transform.zw;
}

vec2 clampedToEdge(vec2 at, sampler2D image, vec2 clamped) {
  vec2 margin = 0.5 / vec2(textureSize(image, 0));

  return mix(at, clamp(at, margin, 1.0 - margin), clamped);
}

void main() {
  vec2 push = vec2(0.0);
  vec4 color = vec4(1.0);

  #ifdef HAS_DISTORTION
  vec2 noiseAt = scrolled(
    transformed(distortionTransform),
    distortionSpeed,
    distortionClamps
  );

  noiseAt = clampedToEdge(noiseAt, distortion, distortionClamps);
  push = texture2D(distortion, noiseAt).r * distortionStrength;
  #endif

  #ifdef HAS_MAP
  vec2 at = scrolled(vTexture, speed, clamps) + push;

  color = texture2D(map, clampedToEdge(at, map, clamps));

  #ifndef USES_ALPHA
  color = vec4(vec3(1.0), color.r);
  #endif
  #endif

  #ifdef HAS_MASK
  vec2 maskAt = scrolled(transformed(maskTransform), maskSpeed, maskClamps);

  #ifdef MOVES_MASK
  maskAt += push;
  #endif

  color.a *= texture2D(mask, clampedToEdge(maskAt, mask, maskClamps)).r;
  #endif

  #ifdef HAS_CUTOFF
  float softness = max(fwidth(color.a), 0.001);

  color.a *= smoothstep(cutoff - softness, cutoff + softness, color.a);
  #endif

  color.rgb *= tint;

  // The game's glow, which can be brighter than white, keeps its color
  color.rgb /= max(max(color.r, color.g), max(color.b, 1.0));
  color.a = min(color.a * opacity, 1.0);

  #ifdef ADDS
  color.rgb *= color.a;
  #endif

  #ifdef MULTIPLIES
  color.rgb = mix(vec3(1.0), color.rgb, color.a);
  #endif

  gl_FragColor = color;

  #include <colorspace_fragment>
}
