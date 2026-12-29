#include <common>
#include <skinning_pars_vertex>

varying vec2 vTexture;

void main() {
  vTexture = uv;

  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
}
