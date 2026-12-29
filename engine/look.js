// The four looks. One reel.json works in all of them: a look only changes materials, light, colours and lettering.
import * as THREE from 'three';

export const LOOKS = {
  story: { bg: ['#ffd9a8', '#ff9f7a'], ink: '#2b1b3d', paper: '#fffaf2', text: '#ffffff', accent: '#ffd23f', good: '#2fbf71', bad: '#ef4444', cool: '#3b82f6', card: '#fffaf2f2', cardInk: '#2b1b3d', env: null, mix: 0, font: 'Baloo 2', weight: 800, stroke: '#2b1b3d', shadow: true, shade: '#3a1d3f' },
  xray: { bg: ['#12424d', '#081d26'], ink: '#06161d', paper: '#e9fbff', text: '#eafcff', accent: '#ffc857', good: '#4ade80', bad: '#ff6b6b', cool: '#4dd6ff', card: '#0b2a35e8', cardInk: '#eafcff', env: '#12424d', mix: .72, font: 'Poppins', weight: 700, flat: true },
  info: { bg: ['#fff6e3', '#fdeccb'], ink: '#14213d', paper: '#ffffff', text: '#14213d', accent: '#ffb703', good: '#1f9d61', bad: '#e63946', cool: '#1d6fd1', card: '#ffffff', cardInk: '#14213d', env: '#fbe6bd', mix: .45, font: 'Poppins', weight: 800, flat: true, line: true },
  toon: { bg: ['#ffe45c', '#ffa62b'], ink: '#1b1030', paper: '#ffffff', text: '#ffffff', accent: '#ffe45c', good: '#21a856', bad: '#f5334a', cool: '#2d7ff9', card: '#ffffff', cardInk: '#1b1030', env: null, mix: 0, font: 'Bangers', weight: 400, stroke: '#1b1030', type: 'story', flat: true, line: true, shade: '#ff8a00', edge: '#1b1030', mark: '#ffffff' },
  clay: { bg: ['#cfe8ff', '#f9d5e6'], ink: '#3b2a4a', paper: '#fffaf5', text: '#ffffff', accent: '#ffd166', good: '#4caf7d', bad: '#e76f6f', cool: '#6c9bd9', card: '#fffaf5f5', cardInk: '#3b2a4a', env: '#fff1f5', mix: .22, font: 'Baloo 2', weight: 800, stroke: '#3b2a4a', type: 'story', clay: true, shadow: true, shade: '#7a5a80' },
  cinema: { bg: ['#1b1238', '#05030d'], ink: '#05030d', paper: '#ffffff', text: '#ffffff', accent: '#ffb020', good: '#38e08b', bad: '#ff4d5e', cool: '#5cc8ff', card: '#0d0a1fd9', cardInk: '#ffffff', env: '#120d2b', mix: .6, font: 'Anton', weight: 400 },
};

let hullMat, id = 'story', L = LOOKS.story, ramp, dents, seed = 0;
export const setLook = k => { if (!LOOKS[k]) throw new Error('unknown look ' + k); id = k; L = LOOKS[k]; hullMat = null; };
/** lookId: the family of lettering and colours a look belongs to (Comic and Clay write like the 3D cartoon). */
export const look = () => L, lookId = () => L.type ?? id;
/** Every reel has its own number: other clothes, camera moves and cuts, so no two reels look the same. */
export const setSeed = n => { seed = n >>> 0; }, vary = (n, salt = 0) => { let x = (seed + salt * 0x9e3779b9) >>> 0; x = Math.imul(x ^ x >>> 16, 0x45d9f3b); x = Math.imul(x ^ x >>> 16, 0x45d9f3b); return ((x ^ x >>> 16) >>> 0) % n; };
const bumps = () => { if (dents) return dents; const c = new OffscreenCanvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 240; i++) { const r = 6 + (i * 37 % 26), x = i * 97 % 256, y = i * 57 % 256; for (const [a, b] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { const q = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, r); q.addColorStop(0, i % 2 ? '#ffffff18' : '#00000018'); q.addColorStop(1, '#80808000'); g.fillStyle = q; g.fillRect(x + a - r, y + b - r, 2 * r, 2 * r); } } dents = new THREE.CanvasTexture(c); dents.wrapS = dents.wrapT = THREE.RepeatWrapping; dents.repeat.set(2, 2); return dents; };

const gradient = () => {
  if (!ramp) { ramp = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true; }
  return ramp;
};

/** Material of a solid thing. env: part of the surroundings, pulled towards the colour of the look so people and organs stand out. */
export function mat(color, o = {}) {
  const c = new THREE.Color(color); if (o.env && L.env) c.lerp(new THREE.Color(L.env), L.mix);
  const extra = { side: o.side ?? THREE.FrontSide, transparent: o.opacity !== undefined, opacity: o.opacity ?? 1 };
  if (o.glow) { extra.emissive = new THREE.Color(o.glowColor ?? color); extra.emissiveIntensity = o.glow; }
  if (L.flat) return new THREE.MeshToonMaterial({ color: c, gradientMap: gradient(), ...extra });
  if (L.clay) return new THREE.MeshStandardMaterial({ color: c, roughness: .92, bumpMap: bumps(), bumpScale: 2.2, ...extra });
  return new THREE.MeshStandardMaterial({ color: c, roughness: o.rough ?? (id === 'cinema' ? .42 : .62), metalness: o.metal ?? 0, ...extra });
}

/** See-through skin: bright at the edges, clear in the middle, so the organs inside stay readable. */
export function ghost(color = L.cool, strength = 1) {
  const light = lookId() === 'info' || lookId() === 'story';
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(light ? '#3f7fb8' : color) }, s: { value: strength }, base: { value: light ? .2 : .07 } },
    vertexShader: 'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec3 n,v; uniform vec3 c; uniform float s,base; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.); gl_FragColor=vec4(c,(base+f*.85)*s); }',
  });
}

const hull = () => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { c: { value: new THREE.Color(L.ink) }, w: { value: .00085 } },
  vertexShader: 'uniform float w; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); p.xyz+=n*w*-p.z; gl_Position=projectionMatrix*p; }',
  fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); }' });
/** Ink outline round every solid thing, only in the infographic look. */
export function outline(root) {
  if (!L.line) return; hullMat ??= hull(); const list = []; root.updateMatrixWorld(true);
  root.traverse(m => { if (m.isMesh && !m.isInstancedMesh && !m.userData.plain && !m.material.transparent) { if (m.userData.noodle) return list.push(m); m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius * m.getWorldScale(new THREE.Vector3()).x > .06) list.push(m); } });
  for (const m of list) { const o = new THREE.Mesh(m.geometry, hullMat); o.userData.plain = true; m.add(o); }
}

export function lights(scene, big = 4) {
  const add = (l, x, y, z) => { l.position.set(x, y, z); scene.add(l); return l; };
  if (L.shadow) {
    scene.add(new THREE.HemisphereLight('#fff4e0', '#c98f7a', 1.7));
    const s = add(new THREE.DirectionalLight('#fff1d6', 2.6), 2.4, 4.2, 3.4); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.radius = 6; s.shadow.bias = -.0006; s.shadow.normalBias = .02;
    Object.assign(s.shadow.camera, { left: -big, right: big, top: big, bottom: -big, far: 14 }); add(new THREE.DirectionalLight('#ffb9d2', .7), -3, 2, 1);
  } else if (L.line) { scene.add(new THREE.AmbientLight('#ffffff', 1.5)); add(new THREE.DirectionalLight('#ffffff', 2.1), 2, 4, 4); }
  else if (id === 'xray') { scene.add(new THREE.AmbientLight('#bdeeff', 1.3)); add(new THREE.DirectionalLight('#e4fbff', 2), 2, 3, 4); }
  else { scene.add(new THREE.AmbientLight('#8a7cff', .55)); add(new THREE.DirectionalLight('#ffd9a0', 2.3), 2.5, 3, 3); add(new THREE.DirectionalLight('#6a7dff', 3), -3, 2.4, -2.4); add(new THREE.DirectionalLight('#ff5c8a', 1.6), 3, .6, -3); }
}
