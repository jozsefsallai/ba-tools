// Draws the back of a model slightly larger than the model itself. The width is in pixels,
// so lines stay as thin when zooming in. Small screens show the room smaller, so they get
// thinner lines.

const float FULL_WIDTH_FROM = 800.0;
const float MIN_SCALE = 0.55;

attribute vec3 outlineNormal;

uniform vec2 resolution;
uniform float width;

void main() {
  mat4 modelView = modelViewMatrix * instanceMatrix;
  vec4 clip = projectionMatrix * modelView * vec4(position, 1.0);
  vec3 normal = mat3(modelView) * outlineNormal;
  vec2 direction = (projectionMatrix * vec4(normal, 0.0)).xy * resolution;
  float size = length(direction);

  if (size > 0.0) {
    float scale = clamp(resolution.x / FULL_WIDTH_FROM, MIN_SCALE, 1.0);
    float pixels = width * scale;

    clip.xy += direction / size * pixels * 2.0 / resolution * clip.w;
  }

  // Behind the model's own edges, so they don't flicker through
  clip.z += 0.00005 * clip.w;

  gl_Position = clip;
}
