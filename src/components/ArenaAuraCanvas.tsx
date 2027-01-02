"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { HERO_AURA_PRESET, type AuraShaderPreset } from "@/data/characters";
import { AURA_FRAGMENT_SHADER, AURA_VERTEX_SHADER } from "@/shaders/auraParticles";

interface ArenaAuraCanvasProps {
  preset: AuraShaderPreset;
  opacity?: number;
  /** Pause/unmount WebGL rendering (e.g. during live 11v11 matches where the pitch covers the screen) */
  paused?: boolean;
}

function buildParticleBuffers(count: number) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  const radii = new Float32Array(count);
  const heights = new Float32Array(count);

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
    sizes[i] = 1.2 + Math.pow(rand(), 2.2) * 3.2;

    const angle = phase * Math.PI * 2;
    const y = -3.1 + h * 6.6;
    const waist = Math.sin(h * Math.PI);
    const spireTaper = Math.pow(1 - h, 0.68);
    const env = (0.32 + 1.15 * waist) * (0.45 + 0.9 * spireTaper);

    positions[i * 3] = Math.cos(angle) * radius * env;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius * env * 0.72;
  }

  return { positions, phases, sizes, radii, heights };
}

function EgoField({
  preset,
  opacity,
  reducedMotion,
  tabHiddenRef,
}: {
  preset: AuraShaderPreset;
  opacity: number;
  reducedMotion: boolean;
  tabHiddenRef: React.MutableRefObject<boolean>;
}) {
  const { gl } = useThree();
  const count = reducedMotion ? 1400 : 2800;
  const buffers = useMemo(() => buildParticleBuffers(count), [count]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(buffers.positions, 3));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(buffers.phases, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(buffers.sizes, 1));
    geo.setAttribute("aRadius", new THREE.BufferAttribute(buffers.radii, 1));
    geo.setAttribute("aHeightNorm", new THREE.BufferAttribute(buffers.heights, 1));
    return geo;
  }, [buffers]);

  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      materialRef.current?.dispose();
    };
  }, []);

  const presetRef = useRef<AuraShaderPreset>(preset);
  const opacityRef = useRef<number>(opacity);
  const primary = useRef(new THREE.Color(HERO_AURA_PRESET.primaryColor));
  const secondary = useRef(new THREE.Color(HERO_AURA_PRESET.secondaryColor));
  const targetPrimary = useRef(new THREE.Color(preset.primaryColor));
  const targetSecondary = useRef(new THREE.Color(preset.secondaryColor));
  const simTime = useRef(0);

  // Parse target hex colors ONLY when preset colors actually change (zero per-frame hex parsing!)
  useEffect(() => {
    presetRef.current = preset;
    targetPrimary.current.set(preset.primaryColor);
    targetSecondary.current.set(preset.secondaryColor);
  }, [preset]);

  useEffect(() => {
    opacityRef.current = opacity;
  }, [opacity]);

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
      uOpacity: { value: 0.45 },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gl]
  );

  useEffect(() => {
    uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
  }, [reducedMotion, uniforms]);

  useFrame((_, rawDelta) => {
    if (tabHiddenRef.current) return;

    const dt = Math.min(rawDelta, 0.05);
    simTime.current += dt;
    uniforms.uTime.value = simTime.current;

    const p = presetRef.current;
    const rate = Math.min(1, dt * 4.5);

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
        ref={materialRef}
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
  paused = false,
}: ArenaAuraCanvasProps) {
  // Default to lightweight CSS aura until mounted so mobile/touch devices never spin up a WebGL context
  const [enableWebgl, setEnableWebgl] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const tabHiddenRef = useRef(false);

  useEffect(() => {
    const mobileMq = window.matchMedia(
      "(hover: none) and (pointer: coarse), (orientation: landscape) and (max-height: 540px)"
    );
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const checkWebglAvailable = () => {
      try {
        const c = document.createElement("canvas");
        return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
      } catch {
        return false;
      }
    };

    const webglSupported = checkWebglAvailable();
    const syncMode = () => {
      setReducedMotion(motionMq.matches);
      // Skip heavy 3D WebGL particle shader on mobile/touch viewports to prevent device overheating
      setEnableWebgl(webglSupported && !mobileMq.matches);
    };

    syncMode();
    mobileMq.addEventListener?.("change", syncMode);
    motionMq.addEventListener?.("change", syncMode);

    const onVisibility = () => {
      tabHiddenRef.current = document.hidden;
      setTabHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      mobileMq.removeEventListener?.("change", syncMode);
      motionMq.removeEventListener?.("change", syncMode);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const fallback = (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 transition-[background] duration-500"
      style={{
        background: `radial-gradient(ellipse 52% 68% at 50% 48%, ${preset.primaryColor}26, ${preset.secondaryColor}12 48%, transparent 74%)`,
      }}
    />
  );

  if (!enableWebgl || paused) return fallback;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      <WebGLErrorBoundary fallback={fallback}>
        <Canvas
          frameloop={tabHidden ? "never" : "always"}
          dpr={[1, 1.25]}
          camera={{ position: [0, 0, 7.2], fov: 46, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: false,
            powerPreference: "default",
          }}
          style={{ width: "100%", height: "100%", pointerEvents: "none" }}
        >
          <EgoField
            preset={preset}
            opacity={opacity}
            reducedMotion={reducedMotion}
            tabHiddenRef={tabHiddenRef}
          />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
