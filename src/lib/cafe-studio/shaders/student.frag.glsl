// Two tones, whose border is moved by the folds and strands painted into the mask. Hair shines
// in bands across its strands (Kajiya and Kay's model).

const float SHADE_SOFTNESS = 0.02;
const float EDGE_POWER = 2.5;
const float SHINE_HEIGHT = 0.75;
const float SHINE_WIDTH = 0.06;
const float SHINE_SOFTNESS = 0.03;
const float SHINE_LIGHT = 0.4;

// This corner of the texture with the eyes is where the sheet with the mouths goes
const float MOUTH_SIZE = 0.25;
const float MIN_MOUTH_ALPHA = 0.04;

const vec3 UP = vec3(0.0, 1.0, 0.0);

uniform vec4 tint;

#ifdef HAS_MAP
uniform sampler2D map;
#endif

#ifdef HAS_MOUTHS
uniform sampler2D mouths;
uniform float mouthScale;
uniform vec2 mouthTile;
uniform bool mouthFlipped;
#endif

#ifdef LAYERS
struct Layer {
  vec3 tint;
  float threshold;
  float edge;
};

uniform Layer layers[LAYERS];
uniform vec3 lightDirection;
#endif

#ifdef HAS_MASK
uniform sampler2D mask;
uniform float maskStrength;
#endif

#ifdef HAS_SHINE
uniform sampler2D shine;
uniform float shineStrength;

varying mat3 vTurn;
#endif

#ifdef HAS_GLOW
uniform vec3 glowColor;
uniform vec3 glowNear;
uniform float glowStrictness;
#endif

varying vec2 vTexture;
varying vec3 vWorldNormal;
varying vec3 vToCamera;

#ifdef LAYERS
vec3 shadeAt(vec3 normal, vec3 toCamera) {
  float bias = 0.0;
  int index = 0;

  #ifdef HAS_MASK
  bias = (texture2D(mask, vTexture).r - 0.5) * maskStrength;

  // Layers next to each other can't be mixed
  vec2 size = vec2(textureSize(mask, 0));
  vec4 texel = texelFetch(mask, ivec2(fract(vTexture) * size), 0);

  index = min(int(texel.g * 3.0 + 0.5), LAYERS - 1);
  #endif

  Layer layer = layers[index];
  float light = dot(normal, lightDirection) * 0.5 + 0.5;
  float line = layer.threshold + bias;
  float lit = smoothstep(line - SHADE_SOFTNESS, line + SHADE_SOFTNESS, light);
  float edge = pow(1.0 - max(dot(normal, toCamera), 0.0), EDGE_POWER);

  lit *= 1.0 - clamp(edge * layer.edge, 0.0, 1.0);

  return mix(layer.tint, vec3(1.0), lit);
}
#endif

#ifdef HAS_SHINE
float shineAt(vec3 toCamera) {
  vec4 painted = texture2D(shine, vTexture);
  vec3 direction = painted.rgb * 2.0 - 1.0;
  vec3 strand = normalize(vTurn * vec3(-direction.b, -direction.g, direction.r));
  float along = dot(strand, normalize(toCamera + UP * SHINE_HEIGHT));

  float band =
    1.0 - smoothstep(SHINE_WIDTH - SHINE_SOFTNESS, SHINE_WIDTH, abs(along));

  return painted.a * band * shineStrength;
}
#endif

void main() {
  vec4 color = vec4(1.0);

  #ifdef HAS_MAP
  color = texture2D(map, vTexture);
  #endif

  #ifndef BLENDED
  color.a = 1.0;
  #endif

  #ifdef HAS_MOUTHS
  if (vTexture.x < MOUTH_SIZE && vTexture.y > 1.0 - MOUTH_SIZE) {
    vec2 at = vec2(vTexture.x, 1.0 - vTexture.y);

    if (mouthFlipped) {
      at.x = MOUTH_SIZE - at.x;
    }

    at = at * mouthScale + mouthTile;
    color = texture2D(mouths, vec2(at.x, 1.0 - at.y));

    if (color.a < MIN_MOUTH_ALPHA) {
      discard;
    }
  }
  #endif

  vec3 base = color.rgb;

  color *= tint;

  #ifdef LAYERS
  vec3 normal = normalize(vWorldNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 toCamera = normalize(vToCamera);

  color.rgb *= shadeAt(normal, toCamera);

  #ifdef HAS_SHINE
  color.rgb += shineAt(toCamera) * SHINE_LIGHT * mix(vec3(1.0), base, 0.5);
  #endif
  #endif

  #ifdef HAS_GLOW
  float away = distance(sRGBTransferOETF(vec4(base, 1.0)).rgb, glowNear);

  color.rgb += glowColor * exp(-glowStrictness * away * away);
  #endif

  gl_FragColor = color;

  #include <colorspace_fragment>
}
