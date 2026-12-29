#include <common>
#include <skinning_pars_vertex>

#ifdef OUTLINE
const float FULL_WIDTH_FROM = 800.0;
const float MIN_SCALE = 0.55;

// Clips hide things by shrinking them, whose outline would still be a visible dot
const float HIDDEN_SCALE = 0.005;

attribute vec3 outlineNormal;

#ifdef USE_OUTLINE_WIDTH
attribute float outlineWidth;
#endif

uniform vec2 resolution;

// In pixels, and up close at least this wide in the room
uniform float width;
uniform float roomWidth;
uniform float maxWidth;
#endif

// Brings eyebrows in front of the hair
uniform float lift;

varying vec2 vTexture;
varying vec3 vWorldNormal;
varying vec3 vToCamera;

#ifdef HAS_SHINE
varying mat3 vTurn;
#endif

void main() {
  vTexture = uv;

  #include <beginnormal_vertex>

  #ifdef OUTLINE
  objectNormal = outlineNormal;
  #endif

  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>

  vec4 world = modelMatrix * vec4(transformed, 1.0);

  vWorldNormal = mat3(modelMatrix) * objectNormal;
  vToCamera = cameraPosition - world.xyz;

  #ifdef HAS_SHINE
  vTurn = mat3(modelMatrix);

  #ifdef USE_SKINNING
  vTurn *= mat3(skinMatrix);
  #endif
  #endif

  vec4 view = viewMatrix * world;

  view.xyz += normalize(-view.xyz) * lift;

  vec4 clip = projectionMatrix * view;

  #ifdef OUTLINE
  vec3 normal = mat3(viewMatrix) * vWorldNormal;
  vec2 direction = (projectionMatrix * vec4(normal, 0.0)).xy * resolution;
  float size = length(direction);

  if (size > 0.0 && length(vWorldNormal) > HIDDEN_SCALE) {
    float pixels = width * clamp(resolution.x / FULL_WIDTH_FROM, MIN_SCALE, 1.0);
    float pixelsPerUnit = projectionMatrix[1][1] * resolution.y * 0.5 / clip.w;

    pixels = clamp(roomWidth * pixelsPerUnit, pixels, max(pixels, maxWidth));

    #ifdef USE_OUTLINE_WIDTH
    pixels *= outlineWidth;
    #endif

    clip.xy += direction / size * pixels * 2.0 / resolution * clip.w;
  }

  // Behind the model's own edges, so they don't flicker through
  clip.z += 0.00005 * clip.w;
  #endif

  gl_Position = clip;
}
