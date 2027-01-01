import * as THREE from 'three';

const STARFIELD_VERTEX_SHADER = /* glsl */ `
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * (180.0 / max(-mvPosition.z, 10.0)) * uPixelRatio, 1.0, 4.5 * uPixelRatio);
  }
`;

const STARFIELD_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float glow = exp(-d * d * 4.5);
    gl_FragColor = vec4(0.88, 0.90, 0.92, glow * vAlpha * 0.65);
  }
`;

/**
 * Minimalist deep-space background starfield (1 draw call, static geometry).
 */
export class StarfieldLayer {
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;

  constructor(starCount = 950, pixelRatio = 1) {
    const positions = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const alphas = new Float32Array(starCount);

    // Deterministic lightweight LCG so starfield is crisp and consistent
    let seed = 918273645;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < starCount; i++) {
      const u = rand();
      const v = rand();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const radius = 42 + rand() * 78;

      const sinPhi = Math.sin(phi);
      positions[i * 3] = radius * sinPhi * Math.cos(theta);
      positions[i * 3 + 1] = radius * sinPhi * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);

      sizes[i] = 0.55 + Math.pow(rand(), 3) * 1.6;
      alphas[i] = 0.08 + Math.pow(rand(), 2) * 0.36;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: STARFIELD_VERTEX_SHADER,
      fragmentShader: STARFIELD_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.Points(this.geometry, this.material);
    this.object.frustumCulled = false;
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio!.value = pixelRatio;
  }

  public update(deltaSeconds: number): void {
    this.object.rotation.y += deltaSeconds * 0.008;
    this.object.rotation.x += deltaSeconds * 0.002;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
