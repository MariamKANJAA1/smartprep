/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export const AbstractRibbons: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webGlAvailable, setWebGlAvailable] = useState<boolean>(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Check WebGL availability
    let gl: WebGLRenderingContext | null = null;
    try {
      const testCanvas = document.createElement('canvas');
      gl = (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl')) as WebGLRenderingContext;
      if (!gl) {
        setWebGlAvailable(false);
        return;
      }
    } catch {
      setWebGlAvailable(false);
      return;
    }

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    camera.position.set(0, 0, 15);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    container.appendChild(renderer.domElement);

    // 2. Cinematic Studio Lighting (Ruby, Coral, Pearl White & Deep Ambient)
    const ambientLight = new THREE.AmbientLight(0x090a0d, 1.5);
    scene.add(ambientLight);

    // Primary Ruby Key Light
    const rubyLight = new THREE.PointLight(0xe94250, 5.0, 35);
    rubyLight.position.set(-6, 4, 8);
    scene.add(rubyLight);

    // Coral Specular Rim Light
    const coralLight = new THREE.PointLight(0xff6b65, 4.2, 30);
    coralLight.position.set(7, -3, 6);
    scene.add(coralLight);

    // Pearl White Specular Kicker
    const pearlLight = new THREE.DirectionalLight(0xf4f3f1, 1.6);
    pearlLight.position.set(0, 9, 10);
    scene.add(pearlLight);

    // Deep Maroon backlight for volumetric silhouette
    const deepBacklight = new THREE.PointLight(0x5a0b12, 3.5, 25);
    deepBacklight.position.set(0, 0, -8);
    scene.add(deepBacklight);

    // 3. Ribbon Group
    const ribbonGroup = new THREE.Group();
    scene.add(ribbonGroup);

    // Helper to generate dynamic, undulating 3D ribbon strips
    interface RibbonData {
      mesh: THREE.Mesh;
      basePositions: Float32Array;
      curve: THREE.CatmullRomCurve3;
      frequency: number;
      speed: number;
      twistSpeed: number;
    }

    const ribbons: RibbonData[] = [];

    function buildRibbon(
      controlPoints: THREE.Vector3[],
      widthRatio: number,
      colorHex: number,
      emissiveHex: number,
      roughness: number = 0.22,
      metalness: number = 0.75,
      frequency: number = 1.0,
      speed: number = 1.0,
      twistSpeed: number = 0.8
    ) {
      const curve = new THREE.CatmullRomCurve3(controlPoints);
      curve.curveType = 'centripetal';

      const segments = 140;
      const geometry = new THREE.BufferGeometry();
      const vertices: number[] = [];
      const normals: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      const sampledPoints = curve.getPoints(segments);
      const frames = curve.computeFrenetFrames(segments, false);

      for (let i = 0; i <= segments; i++) {
        const p = sampledPoints[i];
        const normal = frames.normals[i];
        const binormal = frames.binormals[i];

        // S-shaped ribbon twist
        const twistAngle = Math.sin((i / segments) * Math.PI * 2) * 0.9;
        const offsetDir = binormal.clone().applyAxisAngle(frames.tangents[i], twistAngle);

        const leftPt = p.clone().addScaledVector(offsetDir, widthRatio);
        const rightPt = p.clone().addScaledVector(offsetDir, -widthRatio);

        vertices.push(leftPt.x, leftPt.y, leftPt.z);
        vertices.push(rightPt.x, rightPt.y, rightPt.z);

        normals.push(normal.x, normal.y, normal.z);
        normals.push(normal.x, normal.y, normal.z);

        const u = i / segments;
        uvs.push(u, 0);
        uvs.push(u, 1);

        if (i < segments) {
          const base = i * 2;
          indices.push(base, base + 1, base + 2);
          indices.push(base + 1, base + 3, base + 2);
        }
      }

      const posArray = new Float32Array(vertices);
      geometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();

      const material = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: 0.4,
        roughness,
        metalness,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
        reflectivity: 0.9,
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(geometry, material);
      ribbonGroup.add(mesh);

      ribbons.push({
        mesh,
        basePositions: new Float32Array(posArray),
        curve,
        frequency,
        speed,
        twistSpeed
      });
    }

    // Ribbon 1: Grand Diagonal Primary Ribbon (Ruby Red with high gloss clearcoat)
    buildRibbon(
      [
        new THREE.Vector3(-9.2, -4.8, -3.5),
        new THREE.Vector3(-5.5, -2.6, 0.8),
        new THREE.Vector3(-1.2, 0.4, 2.5),
        new THREE.Vector3(2.8, 2.6, 1.0),
        new THREE.Vector3(6.8, 4.4, -1.8),
        new THREE.Vector3(9.5, 5.2, -4.0)
      ],
      1.05,
      0xe94250,
      0x5a0b12,
      0.18,
      0.75,
      0.8,
      1.1,
      0.7
    );

    // Ribbon 2: Secondary Interlaced Coral Ribbon (Luminous, higher curvature)
    buildRibbon(
      [
        new THREE.Vector3(-8.0, 4.2, -2.8),
        new THREE.Vector3(-4.0, 2.4, 1.5),
        new THREE.Vector3(0.5, -0.6, 2.6),
        new THREE.Vector3(4.2, -2.8, 1.2),
        new THREE.Vector3(8.2, -4.5, -2.0)
      ],
      0.72,
      0xff6b65,
      0x7d141e,
      0.14,
      0.85,
      1.2,
      1.4,
      0.9
    );

    // Ribbon 3: Fine Accent Ribbon (Precision Ruby Line)
    buildRibbon(
      [
        new THREE.Vector3(-6.8, -3.6, 1.8),
        new THREE.Vector3(-2.2, -1.2, 3.2),
        new THREE.Vector3(2.2, 1.8, 2.2),
        new THREE.Vector3(6.2, 3.4, 0.8)
      ],
      0.28,
      0xff4154,
      0x991b24,
      0.1,
      0.9,
      1.5,
      1.8,
      1.2
    );

    // Ribbon 4: Background Deep Shadow Geodesic (Graphite / Deep Dark contrast)
    buildRibbon(
      [
        new THREE.Vector3(-9.5, 2.0, -5.0),
        new THREE.Vector3(-3.8, 0.2, -2.8),
        new THREE.Vector3(3.5, -1.8, -3.5),
        new THREE.Vector3(9.0, -3.0, -5.5)
      ],
      1.5,
      0x1d2028,
      0x15171d,
      0.45,
      0.35,
      0.5,
      0.6,
      0.4
    );

    // 4. Subtle Floating Data Nodes (Constellation points along ribbon flow)
    const particlesCount = 55;
    const particleGeometry = new THREE.OctahedronGeometry(0.08, 0);
    const particleMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf4f3f1,
      emissive: 0xff6b65,
      emissiveIntensity: 0.95,
      roughness: 0.1,
      metalness: 0.9
    });

    const particleInstanced = new THREE.InstancedMesh(particleGeometry, particleMaterial, particlesCount);
    const dummy = new THREE.Object3D();
    const particleBasePositions: { x: number; y: number; z: number; phase: number }[] = [];

    for (let i = 0; i < particlesCount; i++) {
      const t = i / particlesCount;
      const x = -8 + t * 16 + (Math.sin(i * 3.7) * 0.9);
      const y = -4 + t * 8 + (Math.cos(i * 4.2) * 1.0);
      const z = (Math.sin(t * Math.PI * 2) * 2.5) + (Math.random() - 0.5) * 1.0;
      const phase = Math.random() * Math.PI * 2;

      particleBasePositions.push({ x, y, z, phase });
      dummy.position.set(x, y, z);
      const scale = 0.6 + Math.random() * 0.8;
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      dummy.updateMatrix();
      particleInstanced.setMatrixAt(i, dummy.matrix);
    }
    particleInstanced.instanceMatrix.needsUpdate = true;
    ribbonGroup.add(particleInstanced);

    // 5. Interactive Mouse Parallax and Flowing Animation
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      targetX = x * 0.45;
      targetY = -y * 0.35;
    };

    window.addEventListener('mousemove', handleMouseMove);

    let animationFrameId: number;
    const startTime = performance.now();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = (performance.now() - startTime) * 0.001;

      // Smooth parallax damping
      mouseX += (targetX - mouseX) * 0.045;
      mouseY += (targetY - mouseY) * 0.045;

      // Gentle orbital oscillation
      ribbonGroup.rotation.y = mouseX + Math.sin(elapsedTime * 0.28) * 0.08;
      ribbonGroup.rotation.x = mouseY + Math.cos(elapsedTime * 0.22) * 0.05;
      ribbonGroup.position.y = Math.sin(elapsedTime * 0.45) * 0.18;

      // Dynamic vertex wave undulation for ribbons
      ribbons.forEach((ribbon) => {
        const posAttr = ribbon.mesh.geometry.attributes.position;
        const positions = posAttr.array as Float32Array;
        const base = ribbon.basePositions;
        const count = posAttr.count;

        for (let i = 0; i < count; i++) {
          const idx = i * 3;
          const u = i / count;
          // Smooth sine wave displacement along Z and Y
          const waveZ = Math.sin(elapsedTime * ribbon.speed + u * Math.PI * 4 * ribbon.frequency) * 0.16;
          const waveY = Math.cos(elapsedTime * (ribbon.speed * 0.8) + u * Math.PI * 3) * 0.09;

          positions[idx] = base[idx];
          positions[idx + 1] = base[idx + 1] + waveY;
          positions[idx + 2] = base[idx + 2] + waveZ;
        }

        posAttr.needsUpdate = true;
      });

      // Animate floating data nodes
      for (let i = 0; i < particlesCount; i++) {
        const bp = particleBasePositions[i];
        const osc = Math.sin(elapsedTime * 1.2 + bp.phase) * 0.15;
        dummy.position.set(bp.x, bp.y + osc, bp.z + Math.cos(elapsedTime * 0.9 + bp.phase) * 0.15);
        dummy.rotation.x = elapsedTime * 0.5 + bp.phase;
        dummy.rotation.y = elapsedTime * 0.7 + bp.phase;
        dummy.updateMatrix();
        particleInstanced.setMatrixAt(i, dummy.matrix);
      }
      particleInstanced.instanceMatrix.needsUpdate = true;

      // Moving specular reflections
      rubyLight.position.x = -6 + Math.sin(elapsedTime * 0.5) * 2.2;
      rubyLight.position.y = 4 + Math.cos(elapsedTime * 0.4) * 1.8;

      coralLight.position.x = 7 + Math.cos(elapsedTime * 0.6) * 2.0;
      coralLight.position.y = -3 + Math.sin(elapsedTime * 0.5) * 1.5;

      renderer.render(scene, camera);
    };

    animate();

    // Resize Handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-[520px] md:h-[640px] flex items-center justify-center overflow-visible pointer-events-auto">
      {/* Background Cinematic Radial Glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[750px] h-[480px] bg-gradient-to-tr from-[#E94250]/20 via-[#FF6B65]/10 to-transparent rounded-full blur-[130px] -z-10" />
        <div className="absolute top-1/3 left-1/3 w-[380px] h-[380px] bg-[#E94250]/15 rounded-full blur-[95px] -z-10" />
        <div className="absolute bottom-1/4 right-1/4 w-[420px] h-[320px] bg-[#FF6B65]/10 rounded-full blur-[105px] -z-10" />
      </div>

      {/* WebGL 3D Canvas Mount */}
      {webGlAvailable ? (
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      ) : (
        /* CSS / SVG Fallback if WebGL unavailable */
        <div className="w-full h-full flex items-center justify-center relative p-8">
          <svg className="w-full max-w-[850px] h-full" viewBox="0 0 850 520" fill="none">
            <defs>
              <linearGradient id="fallbackRuby" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF6B65" stopOpacity="0.95" />
                <stop offset="50%" stopColor="#E94250" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#450A0A" stopOpacity="0.3" />
              </linearGradient>
              <linearGradient id="fallbackDark" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1D2028" />
                <stop offset="100%" stopColor="#090A0D" />
              </linearGradient>
            </defs>
            <path
              d="M 50 430 C 210 370, 290 190, 500 150 C 640 120, 720 90, 800 45"
              stroke="url(#fallbackDark)"
              strokeWidth="54"
              strokeLinecap="round"
              fill="none"
              opacity="0.6"
            />
            <path
              d="M 80 460 C 230 390, 330 230, 520 170 C 670 120, 740 80, 790 35"
              stroke="url(#fallbackRuby)"
              strokeWidth="42"
              strokeLinecap="round"
              fill="none"
              filter="drop-shadow(0 0 30px rgba(233, 66, 80, 0.65))"
            />
            <path
              d="M 120 45 C 270 130, 370 290, 540 350 C 680 400, 740 450, 780 490"
              stroke="#FF6B65"
              strokeWidth="18"
              strokeLinecap="round"
              fill="none"
              opacity="0.9"
              filter="drop-shadow(0 0 18px rgba(255, 107, 101, 0.75))"
            />
          </svg>
        </div>
      )}

      {/* Floating Status Badges - Raycast / Stripe Style */}
      <div className="absolute -bottom-2 md:bottom-6 left-6 md:left-12 bg-[#15171D]/85 backdrop-blur-md border border-white/10 rounded-xl px-4 py-2.5 flex items-center gap-3 shadow-2xl pointer-events-none ring-1 ring-white/5">
        <div className="w-2.5 h-2.5 rounded-full bg-[#E94250] animate-pulse shadow-sm shadow-[#E94250]" />
        <div className="text-left">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#858A96]">Latent Manifold</p>
          <p className="text-xs font-semibold text-[#F4F3F1]">PBR Decision Boundary</p>
        </div>
      </div>

      <div className="absolute top-4 md:top-10 right-6 md:right-12 bg-[#15171D]/85 backdrop-blur-md border border-white/10 rounded-xl px-4 py-2.5 flex items-center gap-3 shadow-2xl pointer-events-none ring-1 ring-white/5">
        <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#E94250]/20 text-[#FF6B65] font-semibold border border-[#E94250]/30">
          Anti-Leakage
        </span>
        <div className="text-left">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#858A96]">SMOTE Pipeline</p>
          <p className="text-xs font-semibold text-[#F4F3F1]">Strict Train-Only Fitting</p>
        </div>
      </div>
    </div>
  );
};
