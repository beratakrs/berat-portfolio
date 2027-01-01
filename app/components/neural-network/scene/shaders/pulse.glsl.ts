export const PULSE_VERTEX_SHADER = /* glsl */ `
  uniform float uPixelRatio;

  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aSize;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = aSize * (220.0 / max(-mvPosition.z, 1.5)) * uPixelRatio;
    gl_PointSize = clamp(size, 3.0 * uPixelRatio, 38.0 * uPixelRatio);
  }
`;

export const PULSE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.01) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    float core = smoothstep(0.45, 0.0, d);
    float halo = exp(-d * d * 4.2) * 0.7;
    vec3 col = mix(vColor, vec3(1.0), core * 0.72);

    gl_FragColor = vec4(col, clamp((core + halo) * vAlpha, 0.0, 1.0));
  }
`;
