import { ShaderMaterial, type PerspectiveCamera } from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** Local contact shading for variant G, using the depth already drawn by RenderPass. */
export class TileOcclusionPass extends ShaderPass {
  constructor(camera: PerspectiveCamera) {
    // Pass a material so ShaderPass keeps the live matrix when the camera resizes.
    super(new ShaderMaterial({
      name: 'TileOcclusion',
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        inverseProjection: { value: camera.projectionMatrixInverse },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform mat4 inverseProjection;

        vec3 viewPosition(vec2 uv) {
          float depth = texture2D(tDepth, uv).r;
          vec4 view = inverseProjection * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
          return view.xyz / view.w;
        }

        void main() {
          const float radius = 0.34; // About half a tile in world units.
          const int samples = 16;
          vec3 centre = viewPosition(vUv);
          vec3 normal = normalize(cross(dFdx(centre), dFdy(centre)));
          vec2 uvRadius = 0.5 * radius / (-centre.z * vec2(inverseProjection[0][0], inverseProjection[1][1]));
          vec2 size = vec2(textureSize(tDepth, 0));
          float occlusion = 0.0;
          for (int i = 0; i < samples; ++i) {
            // A fixed golden-angle spiral keeps the idle board free of temporal noise.
            float angle = float(i) * 2.399963;
            vec2 offset = vec2(cos(angle), sin(angle)) * (float(i) + 0.5) / float(samples);
            vec2 pixel = floor((vUv + offset * uvRadius) * size);
            vec2 uv = (clamp(pixel, vec2(0.0), size - 1.0) + 0.5) / size;
            vec3 delta = viewPosition(uv) - centre;
            float dist = length(delta);
            // Ignore nearly coplanar neighbours so flat felt stays evenly lit.
            float facing = max(dot(normal, delta) / max(dist, 0.0001) - 0.04, 0.0);
            occlusion += facing * (1.0 - smoothstep(0.0, radius, dist));
          }
          vec4 colour = texture2D(tDiffuse, vUv);
          colour.rgb *= 1.0 - min(0.55, 1.4 * occlusion / float(samples));
          gl_FragColor = colour;
        }
      `,
    }));
  }

  override render(...args: Parameters<ShaderPass['render']>) {
    const [, , readBuffer] = args;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    super.render(...args);
  }
}
