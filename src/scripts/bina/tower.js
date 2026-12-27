// A tower of shifted glass boxes: real geometry, its face made of photos projected from where they were taken.
import * as THREE from 'three';
import { at as asset } from './assets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { photo, shot, frame, depthOf, GL } from './photo.js';
import { city } from './city.js';
/** The site's display face, for the names lettered on the building. */
export const SANS = '"Bricolage Grotesque Variable", Arial, sans-serif';
export const Y0 = 8,
  FH = 4.2,
  N = 19,
  TOP = Y0 + N * FH;
const TL = new THREE.TextureLoader();
export const tex = async (p, srgb = true, rep = 0) => {
  const t = await TL.loadAsync(asset(p));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / rep, 1 / rep);
  }
  return t;
};
// viewpoints (the cameras of the Blender scene)
export const A = { pos: [-54, 27, 122], look: [3, 27, -8], fr: [-0.2564, 0.2564, 0.4811, -0.2027] },
  MY = [20, 39, 58, 77],
  MP = [-22.9, 50.8],
  ML = [1.5, -4];
export const WIDE = [-0.8104, 0.8106, 0.6394, -0.2724];
// the streets from close by and from above the roofs
const VIEW = { fr: [-0.9, 0.9, 0.36, -0.6446], low: near(19.3), high: near(62) };
function near(y) {
  const a = 0.41776;
  return [
    [-29.1, y, 65],
    [-29.1 + Math.sin(a), y, 65 - Math.cos(a)],
  ];
}
/** The top rails of the terraces: without their glass they are wires hanging in the sky. */
function dropRails(g) {
  const y = g.attributes.position;
  const rail = (i) => {
    const h = (y.getY(i) - Y0 + FH) % FH;
    return h > 1.09 && h < 1.13;
  };
  const a = g.index.array;
  const keep = [];
  for (let i = 0; i < a.length; i += 3) if (!(rail(a[i]) && rail(a[i + 1]) && rail(a[i + 2]))) keep.push(a[i], a[i + 1], a[i + 2]);
  g.setIndex(keep);
}
export async function makeKule(ren, unis, { small } = {}) {
  const [glb, plan, fon, far, street, above, ...mid] = await Promise.all([
    new GLTFLoader().loadAsync(asset('film/kule.glb')),
    fetch(asset('film/kule.json')).then((r) => r.json()),
    photo('fon.webp'),
    photo('uzak.webp'),
    photo('sokak.webp'),
    photo('cati.webp'),
    ...MY.map((_, j) => photo(`m${j}.webp`)),
  ]);
  fon.wrapS = THREE.MirroredRepeatWrapping;
  const root = new THREE.Group(),
    cW = shot(A.pos, A.look, WIDE, 8, 700),
    cY = shot(...VIEW.low, VIEW.fr, 8, 700),
    cZ = shot(...VIEW.high, VIEW.fr, 8, 700),
    cM = MY.map((y) => shot([MP[0], y, MP[1]], [ML[0], y, ML[1]], frame(38, 0.75), 6, 260));
  const u = {
    tF: { value: fon },
    tA: { value: far },
    dW: { value: null },
    dF: { value: null },
    tY: { value: street },
    dY: { value: null },
    pY: { value: cY.vp },
    nY: { value: cY.nf },
    kY: { value: 0 },
    tZ: { value: above },
    dZ: { value: null },
    pZ: { value: cZ.vp },
    kZ: { value: 0 },
    pW: { value: cW.vp },
    nW: { value: cW.nf },
    tMa: { value: mid[0] },
    tMb: { value: mid[1] },
    dMa: { value: null },
    dMb: { value: null },
    pMa: { value: cM[0].vp },
    pMb: { value: cM[1].vp },
    nM: { value: cM[0].nf },
    kM: { value: 0 },
    kB: { value: 0 },
    uHover: { value: -1 },
    uOpen: { value: new THREE.Vector4(0, 0, -1, 0) },
    uNear: { value: 0 },
  };
  const vs =
    'varying vec3 P;varying vec3 Nn;void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;Nn=normal;gl_Position=projectionMatrix*viewMatrix*w;}';
  const mk = (base, kind) =>
    new THREE.ShaderMaterial({
      side: kind === 'cam' ? THREE.DoubleSide : THREE.FrontSide,
      toneMapped: false,
      uniforms: { ...u, uBase: { value: new THREE.Vector3(...base) } },
      vertexShader: vs,
      fragmentShader: `
    uniform sampler2D tF,tA,tMa,tMb,dW,dMa,dMb;uniform mat4 pW,pMa,pMb;uniform vec2 nW,nM;uniform float kM,kB,uHover;uniform vec4 uOpen;uniform vec3 uBase;varying vec3 P;varying vec3 Nn;${GL}
    void main(){
      #ifdef ACIK
      if(P.y>uOpen.z&&P.y<uOpen.w&&P.x>uOpen.x-.2&&P.x<uOpen.y+.2&&abs(Nn.z)>.5)discard;
      #endif
      vec4 fq=pW*vec4(P,1.);vec2 f=fq.xy/fq.w*.5+.5;vec3 c=${kind === 'fon' ? 'texture2D(tF,f).rgb' : 'uBase*(.75+.35*Nn.y)'};
      vec2 a=(f*vec2(2048.,1152.)-vec2(700.,88.))/vec2(648.,864.),e=min(a,1.-a)/vec2(.05,.02);c=mix(c,texture2D(tA,a).rgb,fSee(dW,fq,nW,.7,vec2(.01)).z*clamp(min(e.x,e.y),0.,1.));
      if(kM>.001){vec4 x=fSee(dMa,pMa*vec4(P,1.),nM,.45,vec2(.07)),y=fSee(dMb,pMb*vec4(P,1.),nM,.45,vec2(.07));float wa=x.z*(1.-kB+.004),wb=y.z*(kB+.004),t=wa+wb;
        if(t>1e-4)c=mix(c,(texture2D(tMa,x.xy).rgb*wa+texture2D(tMb,y.xy).rgb*wb)/t,kM*max(x.z,y.z));}
      float d=distance(P,cameraPosition);c=mix(c,uBase*(.6+.5*Nn.y+.25*Nn.z),smoothstep(11.,4.,d)*${kind === 'x' ? '1.' : '0.'});
      ${kind === 'cam' ? 'float fl=floor((P.y-8.)/4.2);if(abs(fl-uHover)<.5)c*=1.28;' : ''}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    });
  const acik = mk([0.3, 0.2, 0.12], 'cam');
  acik.defines = { ACIK: 1 };
  const camlar = [];
  const mats = {
    siyah: mk([0.017, 0.019, 0.023], 'x'),
    ahsap: mk([0.16, 0.075, 0.035], 'x'),
    cam: mk([0.3, 0.2, 0.12], 'cam'),
    zemin: mk([0.05, 0.042, 0.036], 'x'),
    dam: mk([0.03, 0.035, 0.042], 'x'),
  };
  glb.scene.traverse((o) => {
    if (!o.isMesh) return;
    const k = o.name.replace(/^kule_/, '').split('.')[0];
    if (k === 'kork' || k === 'bina' || k === 'zeminsokak') {
      o.visible = false;
      return;
    }
    if (k === 'siyah') dropRails(o.geometry);
    o.material = mats[k] ?? mats.siyah;
    o.userData.k = k;
    if (o.material === mats.cam) camlar.push(o);
  });
  const cityMat = (sky) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthWrite: !sky,
      toneMapped: false,
      uniforms: u,
      vertexShader: vs,
      defines: sky ? { SKY: 1 } : {},
      fragmentShader: `uniform sampler2D tF,dF,tY,dY,tZ,dZ;uniform mat4 pW,pY,pZ;uniform vec2 nW,nY;uniform float kY,kZ;varying vec3 P;varying vec3 Nn;${GL}
      // On the horizon, what a photo saw right above the far edge of the ground also covers the strip hidden behind that edge.
      vec4 from(vec3 C){
      ${
        sky
          ? `vec2 d=P.xz-C.xz,s=mix(vec2(-150.,-120.),vec2(150.,95.),step(0.,d))-C.xz;s/=d+step(abs(d),vec2(1e-4))*1e-4;
        return vec4(P.x,max(P.y,C.y*(1.-1./clamp(min(s.x,s.y),.05,1.))+.4),P.z,1.);`
          : 'return vec4(P,1.);'
      }}
    void main(){
      vec4 q=pW*from(vec3(${A.pos.map((v) => v.toFixed(1))}));
      ${
        sky
          ? 'vec3 c=texture2D(tF,q.xy/q.w*.5+.5).rgb;'
          : `// what no photo has seen: brick with windows, dark ground
      float a=P.x*Nn.z-P.z*Nn.x;vec2 g=fract(vec2(a/3.1,P.y/3.4));float w=step(.3,g.x)*step(g.x,.68)*step(.28,g.y)*step(g.y,.8);
      vec3 c=Nn.y>.5?(P.y<1.?vec3(.016,.017,.02):vec3(.03,.033,.04)):mix(vec3(.05,.026,.022),vec3(.012,.015,.02),w);`
      }
      // three photos of the streets: from afar, from close by, from above
      // (the ground runs away from the camera, so the depth test is looser far off)
      vec4 r=pY*from(vec3(${VIEW.low[0].map((v) => v.toFixed(1))})),t=pZ*from(vec3(${VIEW.high[0].map((v) => v.toFixed(1))}));
      vec3 f=fSee(dF,q,nW,1.2+q.w*q.w/9000.,vec2(.004)).xyz,z=fSee(dZ,t,nY,.8+t.w*t.w/9000.,vec2(.05)).xyz;vec4 y=fSee(dY,r,nY,.8+r.w*r.w/9000.,vec2(.05));
      // roofs come from above as soon as the camera has left the far photo; seen from the street they are only streaks. What the close photo could not see stays in shadow
      float a1=${sky ? '1.' : 'step(.5,Nn.y)'},up=a1*step(1.,P.y)*${sky ? '0.' : '1.'},kz=max(kZ,kY*up),dark=1.-.6*kY*(a1-up)*(y.w-y.z)*(1.-kz*z.z);
      c=mix(c,texture2D(tZ,z.xy).rgb,z.z);
      c=mix(c,texture2D(tY,y.xy).rgb,y.z*(1.-kz*z.z)*(1.-up));
      c=mix(c,texture2D(tF,f.xy).rgb*dark,f.z*(1.-max(kY*max(y.z,up),kz*z.z)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    });
  const streets = new THREE.Mesh(city(), cityMat(false));
  streets.userData.k = 'sehir';
  // the background photo was taken without the tower: its depth is the streets alone
  const bare = new THREE.Scene();
  bare.add(streets);
  u.dF.value = depthOf(ren, bare, cW, small ? 1536 : 2048, small ? 864 : 1152);
  u.dY.value = depthOf(ren, bare, cY, small ? 1024 : 1536, small ? 576 : 864);
  u.dZ.value = depthOf(ren, bare, cZ, small ? 1024 : 1536, small ? 576 : 864);
  glb.scene.add(streets);
  root.add(glb.scene);
  // horizon: a wide cylinder around the far camera
  const back = new THREE.Mesh(new THREE.CylinderGeometry(330, 330, 700, 96, 1, true), cityMat(true));
  back.position.set(A.pos[0], 200, A.pos[2]);
  back.renderOrder = 0.5;
  back.frustumCulled = false;
  root.add(back);
  // depths: without the horizon
  const tmp = new THREE.Scene();
  tmp.add(glb.scene);
  u.dW.value = depthOf(ren, tmp, cW, small ? 1536 : 2048, small ? 864 : 1152);
  const dM = cM.map((c) => depthOf(ren, tmp, c, 864, 1152));
  root.add(glb.scene);
  u.dMa.value = dM[0];
  u.dMb.value = dM[1];
  // the frontmost box carries the name and the entrance
  const box = plan.kat.map((q) => q.slice().sort((a, b) => b[2] - a[2])[0]);
  const floors = unis.map((_, i) => {
    const [x0, x1, on] = box[i],
      n = Math.max(1, Math.round((x1 - x0 - 0.1) / 1.95)),
      w = (x1 - x0 - 0.1) / n,
      c = (x0 + x1) / 2 - 1.5;
    let px = 0,
      best = 99;
    for (let k = 0; k < n; k++) {
      const x = x0 + 0.05 + w * (k + 0.5);
      if (Math.abs(x - c) < best) {
        best = Math.abs(x - c);
        px = x;
      }
    }
    return { x0, x1, on, px, y: Y0 + i * FH };
  });
  // names: lit letters in front of the glass
  const CW = 2048,
    RH = 100,
    cv = document.createElement('canvas');
  cv.width = CW;
  cv.height = RH * N;
  const g = cv.getContext('2d');
  g.textBaseline = 'middle';
  const ws = [];
  unis.forEach((f, i) => {
    g.font = `700 66px ${SANS}`;
    if ('letterSpacing' in g) g.letterSpacing = '3px';
    const w = Math.ceil(g.measureText(f.k).width) + 60;
    ws.push(w);
    g.shadowColor = '#fff';
    g.shadowBlur = 0;
    g.fillStyle = '#fff';
    g.fillText(f.k, 30, RH * i + RH / 2 + 2);
  });
  const at = new THREE.CanvasTexture(cv);
  at.anisotropy = 8;
  at.generateMipmaps = true;
  const pos = [],
    uv = [],
    fi = [],
    idx = [],
    S = 0.0142; // metres per pixel → capitals about 0.63 m tall
  floors.forEach((f, i) => {
    const w = ws[i] * S,
      h = RH * S,
      x = f.x0 + 0.35,
      y = f.y + 0.12,
      z = f.on + 0.14,
      k = pos.length / 3;
    pos.push(x, y, z, x + w, y, z, x + w, y + h, z, x, y + h, z);
    const v0 = 1 - (i + 1) / N,
      v1 = 1 - i / N,
      uu = ws[i] / CW;
    uv.push(0, v0, uu, v0, uu, v1, 0, v1);
    fi.push(i, i, i, i);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ng.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  ng.setAttribute('fi', new THREE.Float32BufferAttribute(fi, 1));
  ng.setIndex(idx);
  const un = { tN: { value: at }, uCur: { value: -1 }, uAll: { value: 1 } };
  const names = new THREE.Mesh(
    ng,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: un,
      vertexShader:
        'attribute float fi;varying vec2 U;varying float F;void main(){U=uv;F=fi;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tN;uniform float uCur,uAll;varying vec2 U;varying float F;void main(){float a=texture2D(tN,U).a,h=textureLod(tN,U,3.5).a,on=step(abs(F-uCur),.5);vec3 c=mix(vec3(1.,.93,.82),vec3(1.,.8,.45),on);float g=h*mix(.35,.75,on);float o=max(a,g*.8)*uAll;
      gl_FragColor=vec4(mix(vec3(0.02,.02,.03),c,max(a,on*.6)),max(a,h*.8)*uAll);
      #include <colorspace_fragment>
    }`,
    }),
  );
  names.renderOrder = 6;
  names.frustumCulled = false;
  root.add(names);
  // hit boxes
  const hits = [];
  plan.kat.forEach((q, i) =>
    q.forEach(([a, b, on]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, FH, on + 19));
      m.position.set((a + b) / 2, Y0 + (i + 0.5) * FH, (on - 19) / 2);
      m.visible = false;
      m.userData.f = i;
      m.updateMatrixWorld(true);
      hits.push(m);
      root.add(m);
    }),
  );
  // entrance pane: first the stencil, then the photo fading out, with a reflection
  const pane = new THREE.PlaneGeometry(1, 1),
    mask = new THREE.Mesh(
      pane,
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }),
    );
  mask.renderOrder = 1;
  // clear the way to the salon: reset depth inside the stencil (the sunken seating reaches below the tower's floor slab)
  const clr = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      colorWrite: false,
      depthFunc: THREE.AlwaysDepth,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,.99999,1.);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
    }),
  );
  clr.frustumCulled = false;
  clr.renderOrder = 2;
  clr.visible = false;
  const gm = mk([0.3, 0.2, 0.12], 'x');
  gm.transparent = true;
  gm.depthWrite = false;
  gm.uniforms.uK = { value: 0 };
  gm.uniforms.tF = u.tF;
  gm.fragmentShader = gm.fragmentShader
    .replace('void main(){', 'uniform float uK;void main(){')
    .replace(/float d=distance[^\n]*\n/, '\n')
    .replace(
      'gl_FragColor=vec4(c,1.);',
      'vec3 V=normalize(P-cameraPosition),Q=reflect(V,vec3(0.,0.,1.));float fr=.03+.97*pow(1.-abs(V.z),5.);vec3 sk=mix(vec3(.16,.24,.38),vec3(.07,.12,.22),clamp(Q.y*1.6+.3,0.,1.));float al=mix(1.,fr*.9+.02,uK);gl_FragColor=vec4(mix(c,sk,uK),al);',
    );
  const glass = new THREE.Mesh(pane, gm);
  glass.renderOrder = 5;
  mask.visible = glass.visible = false;
  root.add(mask, clr, glass);
  const K = {
    photos: [fon, far, street, above, ...mid],
    root,
    hits,
    floors,
    plan,
    u,
    un,
    names,
    mask,
    glass,
    back,
    cW,
    cM,
    /** k: 0 far … 1 middle distance; y, z: height and distance of the camera */
    blend(k, y, z) {
      u.kM.value = k;
      u.kY.value = THREE.MathUtils.smoothstep((A.pos[2] - z) / (A.pos[2] - 65), 0.2, 0.65);
      u.kZ.value = u.kY.value * THREE.MathUtils.smoothstep(y, 27, 48);
      const x = THREE.MathUtils.clamp((y - MY[0]) / 19, 0, 2.9999),
        j = Math.floor(x);
      u.tMa.value = mid[j];
      u.tMb.value = mid[j + 1];
      u.dMa.value = dM[j];
      u.dMb.value = dM[j + 1];
      u.pMa.value = cM[j].vp;
      u.pMb.value = cM[j + 1].vp;
      u.kB.value = THREE.MathUtils.smoothstep(x - j, 0.34, 0.66);
    },
    open(i) {
      const on = i >= 0;
      mask.visible = clr.visible = glass.visible = on;
      for (const o of camlar) o.material = on ? acik : mats.cam;
      if (!on) {
        u.uOpen.value.set(0, 0, -1, 0);
        return;
      }
      const f = floors[i],
        h = 3.78;
      for (const m of [mask, glass]) {
        m.position.set((f.x0 + f.x1) / 2, f.y + 0.12 + h / 2, f.on - 0.06);
        m.scale.set(f.x1 - f.x0, h, 1);
      }
      u.uOpen.value.set(f.x0, f.x1, f.y + 0.1, f.y + 3.95);
    },
    clear(v) {
      gm.uniforms.uK.value = v;
    },
  };
  return K;
}
