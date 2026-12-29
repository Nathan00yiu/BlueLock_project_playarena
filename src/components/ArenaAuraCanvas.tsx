"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { HERO_AURA_PRESET, type AuraShaderPreset } from "@/data/characters";
import { AURA_FRAGMENT_SHADER, AURA_VERTEX_SHADER } from "@/shaders/auraParticles";

interface ArenaAuraCanvasProps {
  preset: AuraShaderPreset;
  opacity?: number;
}

function buildParticleBuffers(count: number) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  const radii = new Float32Array(count);
  const heights = new Float32Array(count);
  const displacements = new Float32Array(count * 3);
  const energies = new Float32Array(count);

  let seed = 1337901;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const h = rand();
    const phase = rand();
    const coreBias = Math.pow(rand(), 1.45);
    const radius = 0.08 + coreBias * 1.6;

    phases[i] = phase;
    heights[i] = h;
    radii[i] = radius;
    sizes[i] = 1.1 + Math.pow(rand(), 2.2) * 3.1;

    const angle = phase * Math.PI * 2;
    const y = -3.1 + h * 6.6;
    const waist = Math.sin(h * Math.PI);
    const spireTaper = Math.pow(1 - h, 0.68);
    const env = (0.32 + 1.15 * waist) * (0.45 + 0.9 * spireTaper);

    positions[i * 3] = Math.cos(angle) * radius * env;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius * env * 0.72;
  }

  return { positions, phases, sizes, radii, heights, displacements, energies };
}

function EgoField({
  presetRef,
  opacityRef,
}: {
  presetRef: React.MutableRefObject<AuraShaderPreset>;
  opacityRef: React.MutableRefObject<number>;
}) {
  const { gl } = useThree();
  const count = 9000;
  const buffers = useMemo(() => buildParticleBuffers(count), []);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(buffers.positions, 3));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(buffers.phases, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(buffers.sizes, 1));
    geo.setAttribute("aRadius", new THREE.BufferAttribute(buffers.radii, 1));
    geo.setAttribute("aHeightNorm", new THREE.BufferAttribute(buffers.heights, 1));
    geo.setAttribute(
      "aDisplacement",
      new THREE.BufferAttribute(buffers.displacements, 3)
    );
    geo.setAttribute(
      "aImpulseEnergy",
      new THREE.BufferAttribute(buffers.energies, 1)
    );
    return geo;
  }, [buffers]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const primary = useRef(new THREE.Color(HERO_AURA_PRESET.primaryColor));
  const secondary = useRef(new THREE.Color(HERO_AURA_PRESET.secondaryColor));
  const targetPrimary = useRef(new THREE.Color(HERO_AURA_PRESET.primaryColor));
  const targetSecondary = useRef(new THREE.Color(HERO_AURA_PRESET.secondaryColor));
  const simTime = useRef(0);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uPrimaryColor: { value: new THREE.Color(HERO_AURA_PRESET.primaryColor) },
      uSecondaryColor: { value: new THREE.Color(HERO_AURA_PRESET.secondaryColor) },
      uTurbulence: { value: HERO_AURA_PRESET.turbulence },
      uSpeed: { value: HERO_AURA_PRESET.speed },
      uVortexStrength: { value: HERO_AURA_PRESET.vortexStrength },
      uCurlScale: { value: HERO_AURA_PRESET.curlScale },
      uEmberIntensity: { value: HERO_AURA_PRESET.emberIntensity },
      uScrollShift: { value: 0 },
      uOpacity: { value: 0.45 },
      uReducedMotion: { value: 0.0 },
    }),
    [gl]
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    simTime.current += dt;
    uniforms.uTime.value = simTime.current;

    const p = presetRef.current;
    const rate = Math.min(1, dt * 4.5);

    targetPrimary.current.set(p.primaryColor);
    targetSecondary.current.set(p.secondaryColor);
    primary.current.lerp(targetPrimary.current, rate);
    secondary.current.lerp(targetSecondary.current, rate);

    uniforms.uPrimaryColor.value.copy(primary.current);
    uniforms.uSecondaryColor.value.copy(secondary.current);
    uniforms.uTurbulence.value += (p.turbulence - uniforms.uTurbulence.value) * rate;
    uniforms.uSpeed.value += (p.speed - uniforms.uSpeed.value) * rate;
    uniforms.uVortexStrength.value +=
      (p.vortexStrength - uniforms.uVortexStrength.value) * rate;
    uniforms.uCurlScale.value += (p.curlScale - uniforms.uCurlScale.value) * rate;
    uniforms.uEmberIntensity.value +=
      (p.emberIntensity - uniforms.uEmberIntensity.value) * rate;
    uniforms.uOpacity.value += (opacityRef.current - uniforms.uOpacity.value) * rate;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={AURA_VERTEX_SHADER}
        fragmentShader={AURA_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export default function ArenaAuraCanvas({
  preset,
  opacity = 0.42,
}: ArenaAuraCanvasProps) {
  const presetRef = useRef<AuraShaderPreset>(preset);
  const opacityRef = useRef<number>(opacity);
  const [webglOk, setWebglOk] = useState(true);

  presetRef.current = preset;
  opacityRef.current = opacity;

  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) setWebglOk(false);
    } catch {
      setWebglOk(false);
    }
  }, []);

  const fallback = (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
      style={{
        background: `radial-gradient(ellipse 46% 62% at 50% 48%, ${preset.primaryColor}28, transparent 70%)`,
      }}
    />
  );

  if (!webglOk) return fallback;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      <WebGLErrorBoundary fallback={fallback}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 7.2], fov: 46, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: false,
            powerPreference: "high-performance",
          }}
          style={{ width: "100%", height: "100%", pointerEvents: "none" }}
        >
          <EgoField presetRef={presetRef} opacityRef={opacityRef} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
