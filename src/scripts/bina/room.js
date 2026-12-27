// The salon: curved shelf and sunken seating. Surfaces carry photos from two viewpoints; where neither can see, evening light baked in Cycles.
import * as THREE from 'three';
import { at as asset } from './assets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { tex } from './tower.js';
import { photo, shot, frame, depthOf, sis, GL } from './photo.js';

// average tint of the photo (divided by its brightness)
const TON = {
  siva: [1.4, 0.92, 0.6],
  raf: [1.48, 0.91, 0.52],
  mese: [1.56, 0.88, 0.5],
  basamak: [1.37, 0.93, 0.64],
  sehpa: [1.83, 0.81, 0.45],
  keten: [1.24, 0.95, 0.77],
  kirlent: [1.33, 0.93, 0.7],
  yastik: [1.99, 0.77, 0.35],
  ortu: [1.65, 0.86, 0.51],
  hasir: [1.24, 0.95, 0.76],
  kil: [1.5, 0.89, 0.65],
  yaprak: [1.26, 0.96, 0.62],
};
const GAIN = {
  siva: [2.04, 2.48, 3.84],
  raf: [1.12, 1.02, 1.23],
  mese: [1.35, 1.31, 1.52],
  basamak: [2.29, 2.8, 4.16],
  sehpa: [1.19, 1.3, 2.26],
  keten: [1.85, 2.11, 2.89],
  kirlent: [1.44, 2.25, 4.92],
  yastik: [1.69, 1.57, 2.31],
  ortu: [9, 9, 9],
  hasir: [1.68, 2.41, 4.73],
  kil: [1.72, 1.93, 2.46],
  yaprak: [7.98, 7.88, 9],
};
export const AX = { x: 0.35, z: -5.35, rf: 3.75, eye: 1.6 }; // axis of the circle, front radius of the shelf, eye height
export async function makeRoom(ren) {
  const L = (n, s, r) => tex('oda/' + n, s, r);
  const [t0, t1, glb, aks, sd, sn, md, mn, mr, bd, hd, hn, kn, sh, tb, ya, f0, f1] = await Promise.all([
    photo('t0.webp'),
    photo('t1.webp'),
    new GLTFLoader().loadAsync(asset('oda/salon.glb')),
    L('lm-aksam.webp'),
    L('siva-d.jpg', true, 2.2),
    null,
    L('mese-d.jpg', true, 2.6),
    null,
    null,
    L('basamak-d.jpg', true, 1.7),
    L('hasir-d.jpg', true, 0.6),
    null,
    null,
    L('sehpa-d.jpg', true, 2),
    L('tablo.jpg'),
    L('yans-aksam.webp'),
    photo('s0.webp'),
    photo('s1.webp'),
  ]);
  for (const t of [aks]) {
    t.channel = 1;
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  }
  tb.flipY = false;
  const g = new THREE.Group();
  g.visible = false;
  // reflections: panoramas of the room itself, not the sky outside
  const pm = new THREE.PMREMGenerator(ren),
    [env] = [ya].map((t) => {
      const s = new THREE.Scene(),
        b = new THREE.Mesh(
          new THREE.SphereGeometry(5, 48, 24),
          new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, color: new THREE.Color().setScalar(10.4) }),
        );
      b.scale.x = -1;
      b.rotation.y = -Math.PI / 2;
      s.add(b);
      const r = pm.fromScene(s, 0, 0.1, 20).texture;
      t.dispose();
      return r;
    });
  pm.dispose();
  const c0 = shot([-1.5, 1.85, -0.3], [0.9, 1.0, -8.5], frame(60, 4 / 3), 0.1, 30),
    c1 = shot([0.35, 1.62, -5.6], [0.35, 1.6, -9], frame(38, 4 / 3), 0.1, 30);
  const u = {
      uDim: { value: 0 },
      uRoom: { value: g.position },
      tS0: { value: f0 },
      tS1: { value: f1 },
      dS0: { value: null },
      dS1: { value: null },
      pS0: { value: c0.vp },
      pS1: { value: c1.vp },
      nS: { value: c0.nf },
      kS: { value: new THREE.Vector2(1, 0) },
      tK: { value: null },
      tT0: { value: t0 },
      tT1: { value: t1 },
    },
    mats = [];
  // dress a material in the photo; the live course books cast their shadow on it too
  const wear = (m, gain = [1, 1, 1], tur = 0) => {
    const kd = tur;
    m.userData.wear = 1;
    const gu = { value: new THREE.Vector3(...gain) },
      to = { value: new THREE.Vector4(1, 1, 1, 0) };
    m.userData.gain = gu;
    m.userData.ton = to;
    m.toneMapped = false;
    const old = m.onBeforeCompile,
      key = (old ? old.toString() : '') + 'foto' + kd;
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (s, r) => {
      old?.call(m, s, r);
      Object.assign(s.uniforms, u, { uGain: gu, uTon: to });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLP;uniform vec3 uRoom;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvLP=(modelMatrix*vec4(transformed,1.)).xyz-uRoom;');

      s.fragmentShader = s.fragmentShader
        .replace(
          'void main() {',
          `varying vec3 vLP;uniform sampler2D tS0,tS1,dS0,dS1;uniform mat4 pS0,pS1;uniform vec2 nS,kS;uniform float uKis;uniform vec3 uGain;uniform vec4 uTon;uniform sampler2D tK,tT0,tT1;${GL}\nvoid main() {`,
        )
        .replace(
          '#include <colorspace_fragment>',
          `{gl_FragColor.rgb*=uGain;gl_FragColor.rgb/=1.+gl_FragColor.rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))*uTon.rgb,uTon.a);
${kd === 1 ? 'float yc=step(3.6,length(vLP.xz-vec2(.35,-5.35)))*step(vLP.y,3.12)*step(vLP.z,-4.6);gl_FragColor.rgb=mix(gl_FragColor.rgb,dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))*vec3(1.3,.76,.34),yc);' : ''}
vec3 gN=normalize(cross(dFdx(vLP),dFdy(vLP)));vec4 a=fSee(dS0,pS0*vec4(vLP,1.),nS,.08,vec2(.03));float f0=smoothstep(.04,.2,abs(dot(gN,normalize(vec3(-1.5,1.85,-.3)-vLP)))),w=a.z*f0*kS.x;vec3 p=texture2D(tS0,a.xy).rgb;
vec4 b=fSee(dS1,pS1*vec4(vLP,1.),nS,.05,vec2(.06));vec2 kd=vec2(1.7,1.3)/vec2(1024.,768.);float ks=(texture2D(tK,b.xy+kd,1.3).a+texture2D(tK,b.xy-kd,1.3).a+texture2D(tK,b.xy+vec2(kd.x,-kd.y),1.3).a+texture2D(tK,b.xy+vec2(-kd.x,kd.y),1.3).a)*.25*b.w,f1=smoothstep(.04,.2,abs(dot(gN,normalize(vec3(.35,1.62,-5.6)-vLP))));
${kd > 0 ? 'vec3 te=texture2D(tT0,a.xy).rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,te,a.w*f0' + (kd === 1 ? '*mix(1.,smoothstep(.1,.22,te.r),yc)' : '') + ');if(kS.y>.001)gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(tT1,b.xy).rgb,b.w*f1*kS.y);' : ''}
${kd > 0 ? 'w*=1.-b.w*f1*kS.y;' : ''}
if(kS.y>.001){float k=b.z*f1*kS.y;p=mix(p,texture2D(tS1,b.xy).rgb,k/(k+w*(1.-k)+1e-4));w=max(w,k);}
${kd === -1 ? 'w*=1.-.85*kS.y;ks*=.0;' : ''}
gl_FragColor.rgb=mix(gl_FragColor.rgb,p,w)*(1.-uKis)*(1.-.58*ks);}\n#include <colorspace_fragment>`,
        );
    };
    s_(m);
    return m;
  };
  const st = new Set(),
    s_ = (m) => {
      m.stencilWrite = true;
      m.stencilRef = 1;
      m.stencilFunc = THREE.EqualStencilFunc;
      st.add(m);
    };
  u.uKis = { value: 0 };
  // light map + texture: what remains where the photo cannot see (no live lighting)
  const M = ({ map = null, color = '#fff', side = THREE.FrontSide, tur = 0 }) => {
    const m = new THREE.MeshBasicMaterial({ map, color, side, lightMap: aks, lightMapIntensity: Math.PI * 13 });
    mats.push(m);
    return wear(m, [1, 1, 1], tur);
  };
  const n2 = (v) => new THREE.Vector2(v, v),
    C = (r, gg, b) => new THREE.Color(r, gg, b),
    kum = { map: hd, normalMap: hn };
  const mt = {
    siva: M({ tur: 1, map: sd, normalMap: sn, normalScale: n2(0.6), color: C(1.56, 1.56, 1.54) }),
    raf: M({ tur: 2, map: sd, normalMap: sn, normalScale: n2(0.35), color: C(1.72, 1.72, 1.7) }),
    mese: M({ tur: 2, map: md, normalMap: mn, roughnessMap: mr, roughness: 0.9, normalScale: n2(0.6), color: C(0.86, 0.85, 0.8) }),
    basamak: M({ tur: 2, map: bd, roughness: 0.55, color: C(0.66, 0.6, 0.52) }),
    sehpa: M({ map: sh, roughness: 0.42, color: C(0.5, 0.45, 0.4) }),
    keten: M({ tur: 2, normalMap: kn, normalScale: n2(1.1), roughness: 0.95, color: C(0.6, 0.505, 0.385), side: THREE.DoubleSide }),
    kirlent: M({ ...kum, color: C(1.25, 1.15, 1.02), roughness: 0.95 }),
    yastik: M({ ...kum, color: C(0.62, 0.52, 0.42), roughness: 0.95 }),
    ortu: M({ ...kum, color: C(0.8, 0.66, 0.54), roughness: 1, side: THREE.DoubleSide }),
    hasir: M({ tur: 2, ...kum, normalScale: n2(2), color: C(0.98, 0.92, 0.8), roughness: 1 }),
    bronz: M({ color: '#3b3029', metalness: 0.9, roughness: 0.42 }),
    kil: M({ color: C(0.045, 0.032, 0.026), roughness: 0.55 }),
    tablo: M({ map: tb, roughness: 0.6 }),
    led: new THREE.MeshBasicMaterial({ color: '#000' }),
    yaprak: new THREE.MeshLambertMaterial({ color: '#59623a', side: THREE.DoubleSide, vertexColors: true }),
    dal: new THREE.MeshLambertMaterial({ color: '#5b4a3c', vertexColors: true }),
  };
  // the leaves carry their light in vertex colours: skip lighting, warm them for the evening
  for (const m of [mt.yaprak, mt.dal]) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>')
        .replace('#include <opaque_fragment>', 'outgoingLight=diffuse*min(vColor.rgb,vec3(5.))*vec3(.5,.34,.2);\n#include <opaque_fragment>');
    };
    wear(m);
  }
  s_(mt.led);
  for (const [k, v] of Object.entries(GAIN)) mt[k].userData.gain.value.set(...v);
  for (const [k, v] of Object.entries(TON)) mt[k].userData.ton.value.set(...v, 0.8);
  const zem = [];
  glb.scene.traverse((o) => {
    if (!o.isMesh) return;
    const k = o.name.split('.')[0];
    o.material = mt[k] ?? mt.kil;
    o.receiveShadow = false;
    o.userData.sira = k === 'siva' ? 3.3 : k === 'raf' ? 3.2 : 3.1;
    if (k === 'siva' || k === 'raf') zem.push(o);
    o.castShadow = false;
  });
  g.add(glb.scene);
  g.traverse((q) => (q.renderOrder = q.userData.sira ?? 3));
  // live light for the books: a soft spot from the axis towards the shelf
  const key = new THREE.SpotLight('#ffdcb4', 0, 14, 1.05, 0.9, 1.2);
  key.position.set(AX.x + 0.5, 3.35, AX.z + 1.1);
  key.target.position.set(AX.x, 1.1, AX.z - AX.rf);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.012;
  key.shadow.camera.near = 0.6;
  key.shadow.camera.far = 9;
  key.shadow.autoUpdate = false;
  key.shadow.radius = 4;
  const shelf = new THREE.Group();
  shelf.position.set(AX.x, 0, AX.z);
  g.add(shelf, key, key.target);
  mt.led.color.setRGB(5, 3.7, 2.4);
  // both sides of the salon: the rest of the floor, seen while passing the glass (wall, floor, ceiling, fascia)
  const sides = new THREE.Group(),
    ym = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
  s_(ym);
  g.add(sides);
  const q4 = (p, c) => {
    const b = new THREE.BufferGeometry(),
      k = c.flatMap((h) => {
        const t = new THREE.Color(h);
        return [t.r, t.g, t.b];
      });
    b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
    b.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(b, ym);
    m.renderOrder = 3;
    sides.add(m);
  };
  const DO = ['#6f5a45', '#6f5a45', '#a48768', '#a48768'],
    DV = ['#b0926c', '#b0926c', '#d6b88c', '#d6b88c'],
    TV = ['#4d3d2f', '#4d3d2f', '#7a6249', '#7a6249'];
  for (const [a, b] of [
    [-17, -8.15],
    [5.15, 15],
  ]) {
    q4([a, 0, 0, b, 0, 0, b, 0, -7, a, 0, -7], DO);
    q4([a, 0, -7, b, 0, -7, b, 3.2, -7, a, 3.2, -7], DV);
    q4([a, 3.2, 0, b, 3.2, 0, b, 3.2, -7, a, 3.2, -7], TV);
  }
  q4([-17, 3.19, -0.14, 15, 3.19, -0.14, 15, 4.5, -0.14, -17, 4.5, -0.14], ['#5a4736', '#5a4736', '#3a2e25', '#3a2e25']);
  // the course books' shadow on the shelf: not live, drawn once from the shelf photo's camera into a texture
  const krt = new THREE.WebGLRenderTarget(1024, 768, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
    km = new THREE.ShadowMaterial({ opacity: 1, side: THREE.DoubleSide }),
    yok = new THREE.WebGLRenderTarget(4, 4);
  u.tK.value = krt.texture;
  const castShadow = () => {
    const v = g.visible,
      par = g.parent,
      p = g.position.clone(),
      t = new THREE.Scene(),
      off = [],
      ca = ren.getClearAlpha(),
      kc = [key.intensity, c1.matrixWorldAutoUpdate];
    g.visible = true;
    g.position.set(0, 0, 0);
    t.add(g);
    g.updateMatrixWorld(true);
    key.intensity = 1;
    c1.matrixWorldAutoUpdate = false;
    key.shadow.needsUpdate = true;
    ren.setRenderTarget(yok);
    ren.render(t, c1);
    g.traverse((o) => {
      if (o.isMesh && o.visible && !zem.includes(o)) {
        o.visible = false;
        off.push(o);
      }
    });
    for (const o of zem) o.receiveShadow = true;
    ren.setClearAlpha(0);
    t.overrideMaterial = km;
    ren.setRenderTarget(krt);
    ren.clear();
    ren.render(t, c1);
    ren.setRenderTarget(null);
    ren.setClearAlpha(ca);
    for (const o of off) o.visible = true;
    for (const o of zem) o.receiveShadow = false;
    key.intensity = kc[0];
    c1.matrixWorldAutoUpdate = kc[1];
    par?.add(g);
    g.position.copy(p);
    g.visible = v;
    g.updateMatrixWorld(true);
    key.shadow.needsUpdate = true;
  };
  /** Filler books: no live light, dressed in the photo. */
  const es = new Map(),
    sade = (m) => {
      if (!es.has(m)) {
        const b = new THREE.MeshBasicMaterial({ map: m.map, color: m.color, vertexColors: m.vertexColors, side: m.side });
        b.userData.sade = 1;
        es.set(m, wear(b, [1.08, 0.66, 0.53], m.map ? -1 : 0));
      }
      return es.get(m);
    };
  const R = {
    photos: [f0, f1, t0, t1],
    kam: [c0, c1],
    castShadow,
    sade,
    mt,
    g,
    sides,
    key,
    shelf,
    u,
    books: [],
    uni: null,
    wear,
    stencil: s_,
    S0: { p: new THREE.Vector3(-1.5, 1.85, -0.3), l: new THREE.Vector3(0.9, 1.0, -8.5) },
    adopt(o) {
      o.traverse((q) => {
        q.renderOrder = 3;
        for (const m of [q.material].flat())
          if (m?.isMeshStandardMaterial) {
            m.envMap = env;
            s_(m);
          }
      });
    },
    /** Depth maps: without the course books, with the filler books. */
    bake(hide = []) {
      const v = g.visible,
        par = g.parent,
        p = g.position.clone(),
        t = new THREE.Scene();
      g.traverse((o) => {
        if (o.isInstancedMesh && o.visible) hide = [...hide, o];
      });
      for (const o of hide) o.visible = false;
      g.visible = true;
      g.position.set(0, 0, 0);
      t.add(g);
      u.dS0.value = sis(ren, depthOf(ren, t, c0, 1536, 1152), 1536, 1152, 3);
      u.dS1.value = sis(ren, depthOf(ren, t, c1, 1536, 1152), 1536, 1152, 5);
      par?.add(g);
      g.position.copy(p);
      g.visible = v;
      for (const o of hide) o.visible = true;
    },
    /** Seen from outside, the room shows only through the entrance pane. */
    outside(v) {
      for (const m of st) m.stencilFunc = v ? THREE.EqualStencilFunc : THREE.AlwaysStencilFunc;
    },
    light(k, dim) {
      u.kS.value.set(1, k);
      u.uDim.value = dim;
      u.uKis.value = 0.5 * dim;
      for (const m of st) if (m.envMapIntensity !== undefined && !mats.includes(m)) m.envMapIntensity = 1.1 * (1 - 0.5 * dim);
      key.intensity = 26 * (1 - 0.6 * dim);
      key.color.set('#ffd0a0');
    },
  };
  return R;
}
