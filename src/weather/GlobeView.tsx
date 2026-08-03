import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { DEFAULT_LAT, DEFAULT_LON } from './constants';
import type { ThreeState } from './types';

interface Props {
  active: boolean;
  marker: { lat: number; lon: number } | null;
  onGlobeClick?: (lat: number, lon: number) => void;
}

function latLonToVec3(lat: number, lon: number, r: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
}

export default function GlobeView({ active, marker, onGlobeClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<ThreeState | null>(null);

  useEffect(() => {
    if (!active || !containerRef.current) return;
    const container = containerRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 3.2);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const globeGeo = new THREE.SphereGeometry(1, 64, 64);
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const tex = loader.load(
      'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
    );
    const globeMat = new THREE.MeshPhongMaterial({ map: tex, shininess: 6 });
    const globe = new THREE.Mesh(globeGeo, globeMat);
    globeGroup.add(globe);

    const radarGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(1.005, 64, 64),
      new THREE.MeshBasicMaterial({ color: 0x00aaff, transparent: true, opacity: 0.0 }),
    );
    globeGroup.add(radarGlobe);

    const atmosphereGeo = new THREE.SphereGeometry(1.12, 64, 64);
    const atmosphereMat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
          gl_FragColor = vec4(0.3, 0.7, 1.0, 1.0) * intensity;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });
    const atmosphere = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    scene.add(atmosphere);

    const pinGeo = new THREE.SphereGeometry(0.03, 12, 12);
    const pinMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.visible = false;
    globeGroup.add(pin);

    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 1);
    dir.position.set(5, 3, 5);
    scene.add(dir);

    const state: ThreeState = {
      renderer,
      scene,
      camera,
      globe,
      globeGroup,
      radarGlobe,
      atmosphere,
      pin,
      rotX: 0.3,
      rotY: 0,
      dist: 3.2,
      dragging: null,
      autoRotate: true,
      raf: 0,
    };
    stateRef.current = state;

    const onDown = (e: PointerEvent) => {
      state.dragging = { x: e.clientX, y: e.clientY, rx: state.rotX, ry: state.rotY };
      state.autoRotate = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!state.dragging) return;
      state.rotY = state.dragging.ry + (e.clientX - state.dragging.x) * 0.005;
      state.rotX = state.dragging.rx + (e.clientY - state.dragging.y) * 0.005;
      state.rotX = Math.max(-1.4, Math.min(1.4, state.rotX));
    };
    const onUp = () => {
      state.dragging = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      state.dist = Math.max(1.6, Math.min(6, state.dist + e.deltaY * 0.003));
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const animate = () => {
      if (state.autoRotate) state.rotY += 0.0015;
      state.globeGroup.rotation.x = state.rotX;
      state.globeGroup.rotation.y = state.rotY;
      state.camera.position.z = state.dist;
      state.renderer.render(state.scene, state.camera);
      state.raf = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(state.raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      stateRef.current = null;
    };
  }, [active]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state || !marker) return;
    const v = latLonToVec3(marker.lat, marker.lon, 1.04);
    state.pin.position.copy(v);
    state.pin.visible = true;
    state.autoRotate = false;
    const targetY = -(marker.lon + 180) * (Math.PI / 180) - Math.PI / 2;
    const targetX = (90 - marker.lat) * (Math.PI / 180) - Math.PI / 2;
    state.rotY = targetY;
    state.rotX = Math.max(-1.4, Math.min(1.4, targetX - 0.3));
  }, [marker]);

  return <div ref={containerRef} className="absolute inset-0 z-0" />;
}
