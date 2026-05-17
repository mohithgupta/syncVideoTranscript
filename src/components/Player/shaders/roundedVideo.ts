export const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const fragmentShader = `
  uniform sampler2D uVideoTexture;
  uniform float uBorderRadius;
  uniform float uAspect;
  varying vec2 vUv;

  float roundedBoxSDF(vec2 center, vec2 size, float radius) {
    vec2 q = abs(center) - size + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  void main() {
    vec4 texColor = texture2D(uVideoTexture, vUv);

    // Map UV to centered coordinates
    vec2 pos = (vUv - 0.5) * vec2(uAspect, 1.0);
    vec2 halfSize = vec2(uAspect, 1.0) * 0.5;

    // Compute SDF for rounded rectangle
    float radius = uBorderRadius * 0.5; // Scale radius to reasonable range
    float dist = roundedBoxSDF(pos, halfSize, radius);

    // Anti-aliased edge
    float smoothEdge = 1.0 - smoothstep(-0.005, 0.005, dist);

    gl_FragColor = vec4(texColor.rgb, texColor.a * smoothEdge);
  }
`;
