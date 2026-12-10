/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface ThreeLatentSpaceProps {
  dataPoints: Record<string, any>[];
  targetColumn: string;
  featureNames: string[];
  majorityClass?: string;
  minorityClass?: string;
}

export const ThreeLatentSpace: React.FC<ThreeLatentSpaceProps> = ({
  dataPoints,
  targetColumn,
  featureNames,
  majorityClass = '0',
  minorityClass = '1'
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Available numerical features for 3D axis assignment
  const numericFeatures = featureNames.filter((f) => {
    const val = dataPoints[0]?.[f];
    return typeof val === 'number' && !isNaN(val) && f !== targetColumn && f !== '_is_synthetic';
  });

  const [axisX, setAxisX] = useState<string>(numericFeatures[0] || 'montant');
  const [axisY, setAxisY] = useState<string>(numericFeatures[1] || numericFeatures[0] || 'score_risque_client');
  const [axisZ, setAxisZ] = useState<string>(numericFeatures[2] || numericFeatures[1] || 'heure');
  const [pointScale, setPointScale] = useState<number>(1.0);
  const [showBoundary, setShowBoundary] = useState<boolean>(true);
  const [showSyntheticOnly, setShowSyntheticOnly] = useState<boolean>(false);

  // Keep latest state in ref to avoid recreating WebGL context
  const stateRef = useRef({
    dataPoints,
    targetColumn,
    axisX,
    axisY,
    axisZ,
    pointScale,
    showBoundary,
    showSyntheticOnly,
    majorityClass,
    minorityClass
  });

  useEffect(() => {
    stateRef.current = {
      dataPoints,
      targetColumn,
      axisX,
      axisY,
      axisZ,
      pointScale,
      showBoundary,
      showSyntheticOnly,
      majorityClass,
      minorityClass
    };
  }, [dataPoints, targetColumn, axisX, axisY, axisZ, pointScale, showBoundary, showSyntheticOnly, majorityClass, minorityClass]);

  // Request render trigger
  const requestRenderRef = useRef<() => void>(() => {});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL renderer (threejs skill mandate)
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;

    // Renderer with standard physical setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);
    scene.fog = new THREE.FogExp2(0x090d16, 0.025);

    // Studio Environment map using PMREMGenerator & RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(12, 10, 16);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.1;
    controls.minDistance = 3;
    controls.maxDistance = 50;

    // Studio 3-point lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff3db, 2.2);
    keyLight.position.set(10, 15, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 1.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 1.5);
    rimLight.position.set(-10, 8, -10);
    scene.add(rimLight);

    // Grid Floor
    const grid = new THREE.GridHelper(16, 16, 0x334155, 0x1e293b);
    grid.position.y = -0.01;
    scene.add(grid);

    // Dynamic points & boundary container
    const pointsGroup = new THREE.Group();
    scene.add(pointsGroup);

    // Reusable materials
    const normalMaterial = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.25,
      metalness: 0.8
    });

    const minorityMaterial = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.15,
      metalness: 0.9,
      emissive: 0x881337,
      emissiveIntensity: 0.4
    });

    const syntheticMaterial = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.6,
      emissive: 0x78350f,
      emissiveIntensity: 0.5
    });

    const boundaryMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.25,
      roughness: 0.2,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    // Rebuild points function
    function updateScenePoints() {
      // Clear previous meshes
      while (pointsGroup.children.length > 0) {
        const obj = pointsGroup.children[0];
        pointsGroup.remove(obj);
        if ((obj as any).geometry) (obj as any).geometry.dispose();
      }

      const { dataPoints: rows, targetColumn: targetCol, axisX: ax, axisY: ay, axisZ: az, pointScale: scale, showBoundary: bnd, showSyntheticOnly: synthOnly } = stateRef.current;
      if (!rows || rows.length === 0) return;

      // Calculate min/max for normalization to [-5, 5]
      const getBounds = (col: string) => {
        let min = Infinity;
        let max = -Infinity;
        rows.forEach((r) => {
          const v = Number(r[col]);
          if (!isNaN(v)) {
            if (v < min) min = v;
            if (v > max) max = v;
          }
        });
        return { min: min === Infinity ? 0 : min, max: max === -Infinity ? 1 : max };
      };

      const bX = getBounds(ax);
      const bY = getBounds(ay);
      const bZ = getBounds(az);

      const norm = (val: number, b: { min: number; max: number }) => {
        const span = b.max - b.min || 1;
        return ((val - b.min) / span) * 10 - 5;
      };

      // Composite 3D Marker: procedural composite sphere + orbit ring for each point
      const sphereGeo = new THREE.SphereGeometry(0.18 * scale, 12, 12);
      const ringGeo = new THREE.RingGeometry(0.24 * scale, 0.28 * scale, 12);

      rows.forEach((r, idx) => {
        const isSynth = r['_is_synthetic'] === 1;
        if (synthOnly && !isSynth) return;

        const vx = norm(Number(r[ax]) || 0, bX);
        const vy = Math.max(0, norm(Number(r[ay]) || 0, bY) + 5); // ground plane offset
        const vz = norm(Number(r[az]) || 0, bZ);

        const isMinority = String(r[targetCol]) === stateRef.current.minorityClass;
        const mat = isSynth ? syntheticMaterial : isMinority ? minorityMaterial : normalMaterial;

        // Composite mesh group
        const nodeGroup = new THREE.Group();
        const sphereMesh = new THREE.Mesh(sphereGeo, mat);
        nodeGroup.add(sphereMesh);

        if (isMinority || isSynth) {
          const ringMesh = new THREE.Mesh(ringGeo, mat);
          ringMesh.rotation.x = Math.PI / 2;
          nodeGroup.add(ringMesh);
        }

        nodeGroup.position.set(vx, vy, vz);
        pointsGroup.add(nodeGroup);
      });

      // Procedural Decision Boundary plane / curved surface
      if (bnd) {
        const planeGeo = new THREE.PlaneGeometry(12, 12, 10, 10);
        // Slightly curve the hyperplane to mimic a non-linear kernel
        const posAttr = planeGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const u = posAttr.getX(i);
          const v = posAttr.getY(i);
          posAttr.setZ(i, Math.sin(u * 0.4) * 0.8 + Math.cos(v * 0.3) * 0.5);
        }
        planeGeo.computeVertexNormals();

        const planeMesh = new THREE.Mesh(planeGeo, boundaryMaterial);
        planeMesh.rotation.x = -Math.PI / 2.8;
        planeMesh.position.set(0, 3.5, 0);
        pointsGroup.add(planeMesh);
      }
    }

    // Animation & pacing loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = () => {
      updateScenePoints();
      requestRender();
    };

    controls.addEventListener('change', requestRender);

    // Initial draw
    updateScenePoints();
    requestRender();

    // Resize handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('change', requestRender);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.dispose();
    };
  }, []);

  // Trigger re-render whenever state changes
  useEffect(() => {
    requestRenderRef.current();
  }, [axisX, axisY, axisZ, pointScale, showBoundary, showSyntheticOnly, dataPoints]);

  return (
    <div className="relative w-full h-[540px] rounded-xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl">
      {/* 3D Scene Viewport */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Clean Inline Legend Strip */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none bg-slate-950/85 border border-slate-800/80 rounded-lg px-3 py-1.5 flex flex-wrap items-center gap-4 text-[11px] font-mono text-slate-200">
        <span className="font-semibold text-slate-100">Espace 3D Latent · PBR</span>
        <span className="inline-flex items-center gap-1.5 text-sky-300">
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          Classe 0 ({majorityClass})
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-300">
          <span className="w-2 h-2 rounded-full bg-rose-400" />
          Classe 1 ({minorityClass})
        </span>
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          Synthétiques SMOTE
        </span>
      </div>

      {/* Unified Bottom Control Dock (Three.js Skill Directive 5: Zero Viewport Occlusion) */}
      <div
        className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-[900px] transition-transform duration-300"
        style={{
          transform: isCollapsed ? 'translate(-50%, calc(100% - 38px))' : 'translate(-50%, 0)'
        }}
      >
        {/* Toggle Bar */}
        <div className="flex justify-center mb-1">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-4 py-1.5 rounded-t-lg border-t border-x border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            {isCollapsed ? '▴ Afficher Contrôles 3D' : '▾ Masquer Contrôles 3D'}
          </button>
        </div>

        {/* Control Surface (Solid / rgba surface, no backdrop-filter) */}
        <div className="bg-slate-900 border border-slate-700/80 rounded-xl p-4 shadow-2xl text-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-center text-xs">
            {/* Axis X */}
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Axe X (Rouge)</label>
              <select
                value={axisX}
                onChange={(e) => setAxisX(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {numericFeatures.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            {/* Axis Y */}
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Axe Y (Vert)</label>
              <select
                value={axisY}
                onChange={(e) => setAxisY(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {numericFeatures.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            {/* Axis Z */}
            <div>
              <label className="block text-slate-400 mb-1 font-medium">Axe Z (Bleu)</label>
              <select
                value={axisZ}
                onChange={(e) => setAxisZ(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {numericFeatures.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            {/* Toggles */}
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={showBoundary}
                  onChange={(e) => setShowBoundary(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-0"
                />
                Frontière de Décision (3D)
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                <input
                  type="checkbox"
                  checked={showSyntheticOnly}
                  onChange={(e) => setShowSyntheticOnly(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-0"
                />
                Points SMOTE Uniquement
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
