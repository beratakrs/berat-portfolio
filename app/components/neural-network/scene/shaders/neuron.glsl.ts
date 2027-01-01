export const NEURON_VERTEX_SHADER = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uBaseSize;
  uniform float uTime;

  attribute float aActivation;
  attribute float aHighlight;
  attribute float aSelected;
  attribute float aRole;

  varying float vActivation;
  varying float vHighlight;
  varying float vSelected;
  varying float vRole;

  void main() {
    vActivation = aActivation;
    vHighlight = aHighlight;
    vSelected = aSelected;
    vRole = aRole;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float actMag = clamp(abs(aActivation), 0.0, 1.2);
    float roleBoost = (aRole < 0.5 || aRole > 1.5) ? 1.15 : 1.0;
    float selectBoost = 1.0 + aSelected * 0.55;
    float breathe = 1.0 + sin(uTime * 1.4 + position.x * 0.9 + position.y) * 0.025;

    float size = uBaseSize * roleBoost * selectBoost * breathe * (0.76 + actMag * 0.36);
    float perspective = size * (220.0 / max(-mvPosition.z, 1.5)) * uPixelRatio;
    gl_PointSize = clamp(perspective, 6.0 * uPixelRatio, 46.0 * uPixelRatio);
  }
`;

export const NEURON_FRAGMENT_SHADER = /* glsl */ `
  varying float vActivation;
  varying float vHighlight;
  varying float vSelected;
  varying float vRole;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    vec2 absUv = abs(uv) * 2.0;
    float dist = length(uv) * 2.0;
    if (dist > 1.0) discard;

    // Precision technical marker: sharp luminous micro-square core + delicate circular reticle
    float squareCore = step(max(absUv.x, absUv.y), 0.24);
    float softCore = exp(-dist * dist * 16.0) * 0.85;
    float thinRing = smoothstep(0.72, 0.66, dist) * smoothstep(0.58, 0.64, dist) * (0.35 + vSelected * 0.65);

    float act = clamp(vActivation, -1.0, 1.0);
    float posStrength = clamp(act, 0.0, 1.0);
    float negStrength = clamp(-act, 0.0, 1.0);

    // Editorial monochrome palette: crisp bone-white + surgical glacial-cyan (#74d4e4) accent
    vec3 pureWhite = vec3(0.96, 0.97, 0.98);
    vec3 glacialCyan = vec3(0.455, 0.831, 0.894);
    vec3 silverGray = vec3(0.62, 0.65, 0.68);

    vec3 baseColor = mix(silverGray, pureWhite, smoothstep(0.05, 0.75, posStrength));
    // Negative / inhibitory activations shift subtly to glacial cyan (no orange!)
    baseColor = mix(baseColor, glacialCyan, smoothstep(0.08, 0.85, negStrength) * 0.9);

    // Input & output nodes carry a subtle glacial-cyan precision tint
    if (vRole < 0.5 || vRole > 1.5) {
      baseColor = mix(baseColor, glacialCyan, 0.45);
    }

    vec3 finalColor = mix(baseColor, pureWhite, squareCore * 0.75);
    if (vSelected > 0.5) {
      finalColor = mix(finalColor, glacialCyan, thinRing * 0.9);
    }

    float alpha = (squareCore * 0.98 + softCore * 0.65 + thinRing * 0.9) * vHighlight;
    gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 1.0));
  }
`;
