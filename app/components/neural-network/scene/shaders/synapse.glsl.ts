export const SYNAPSE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aHighlight;
  attribute float aEdgeT;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float viewDist = max(-mvPosition.z, 0.1);

    // Subtle depth-of-field attenuation: foreground layers stay razor-sharp,
    // far background filaments recede smoothly into deep space.
    float depthFade = mix(1.08, 0.34, smoothstep(14.0, 68.0, viewDist));

    // Optical caustic convergence boost near neuron endpoints (t -> 0 or 1)
    float edgeEnd = abs(aEdgeT * 2.0 - 1.0);
    float causticBoost = 0.84 + 0.44 * edgeEnd * edgeEnd;

    vColor = aColor * (0.95 + 0.22 * edgeEnd * edgeEnd);
    vAlpha = aAlpha * aHighlight * depthFade * causticBoost;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const SYNAPSE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.008) discard;
    gl_FragColor = vec4(vColor, clamp(vAlpha, 0.0, 0.96));
  }
`;
