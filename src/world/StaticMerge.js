import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Performance: the city is built from ~1,200 small meshes, which meant ~650 draw calls a frame (twice that
// with shadows). Everything that never moves is baked into a few merged meshes per material and per map
// cell (so frustum culling still works). Objects flagged userData.dynamic (animated) stay as they are.

const CELL = 130; // big cells: few draw calls, still some frustum culling
export const dyn = (o) => { o.userData.dynamic = true; return o; };

function isDynamic(o) { for (let p = o; p; p = p.parent) if (p.userData && p.userData.dynamic) return true; return false; }

/** Materials built with identical settings share one key, so separately created twins still merge. */
/** Plain, untextured Lambert surfaces differ only by colour: bake the colour into the vertices and draw them all at once. */
const bakeable = (m, keep) => m.isMeshLambertMaterial && !m.map && !m.transparent && !m.vertexColors && !keep.has(m) && !m.emissiveMap;
function matKey(m, keep) {
  if (keep.has(m)) return m.uuid;
  if (bakeable(m, keep)) return ['bake', m.emissive.getHexString(), m.emissive.getHexString() === '000000' ? 0 : m.emissiveIntensity, m.side, m.flatShading ? 1 : 0].join('/');
  const c = (x) => (x && x.isColor ? x.getHexString() : '');
  return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity ?? '', m.map ? m.map.uuid : '', m.transparent ? 1 : 0, m.opacity, m.side, m.vertexColors ? 1 : 0,
    m.flatShading ? 1 : 0, m.roughness ?? '', m.metalness ?? '', m.depthWrite ? 1 : 0, m.toneMapped ? 1 : 0, m.visible ? 1 : 0, m.envMapIntensity ?? ''].join('/');
}

export function mergeStatic(scene, roots = scene.children.slice(), keep = new Set()) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), victims = [];
  const v = new THREE.Vector3();
  const each = (fn) => roots.forEach((r) => r.traverse(fn));
  each((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences) return;
    if (!o.visible || isDynamic(o)) return;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
    const g = o.geometry; if (!g || !g.attributes.position) return;
    const attrs = Object.keys(g.attributes).sort().join(','), idx = g.index ? 'i' : 'n';
    g.computeBoundingSphere(); v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const cell = `${Math.floor(v.x / CELL)},${Math.floor(v.z / CELL)}`;
    const cast = o.castShadow && !o.material.isMeshBasicMaterial && !o.material.transparent; // signs and glass need no shadow
    const key = `${matKey(o.material, keep)}|${attrs}|${idx}|${cast ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}|${cell}`;
    let e = groups.get(key); if (!e) groups.set(key, (e = { mat: o.material, bake: bakeable(o.material, keep), cast, recv: o.receiveShadow, order: o.renderOrder, list: [] }));
    e.list.push(o);
  });
  let removed = 0, added = 0;
  for (const e of groups.values()) {
    if (e.list.length < 2) { const o = e.list[0]; o.castShadow = e.cast; continue; }
    const geos = e.list.map((o) => {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (e.bake) { const n = g.attributes.position.count, a = new Float32Array(n * 3), c = o.material.color; for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      return g;
    });
    let merged = null;
    try { merged = mergeGeometries(geos, false); } catch { merged = null; }
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mat = e.bake ? new THREE.MeshLambertMaterial({ vertexColors: true, emissive: e.mat.emissive, emissiveIntensity: e.mat.emissiveIntensity, side: e.mat.side, flatShading: e.mat.flatShading }) : e.mat;
    const m = new THREE.Mesh(merged, mat); m.castShadow = e.cast; m.receiveShadow = e.recv; m.renderOrder = e.order; m.matrixAutoUpdate = false; m.updateMatrix();
    merged.computeBoundingSphere();
    scene.add(m); added++;
    for (const o of e.list) victims.push(o);
  }
  for (const o of victims) { o.parent?.remove(o); removed++; }
  // static leftovers never move either: skip their per-frame matrix work
  each((o) => { if (!isDynamic(o) && !o.isLight && !o.isCamera) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
  return { removed, added };
}
