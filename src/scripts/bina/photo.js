// Photo projection: from the camera a picture was taken with, back on to the same geometry. A depth map rules out what it could not see.
import * as THREE from 'three';
import { at as asset } from './assets.js';
// on small screens the photos are built at 70% to save memory
const kisa = Math.min(innerWidth, innerHeight) < 500 ? 0.7 : 1;
export const photo = async (n) => {
  const t = await new THREE.TextureLoader().loadAsync(asset('foto/' + n)),
    im = t.image;
  if (kisa < 1 && im.width > 1400) {
    const c = document.createElement('canvas');
    c.width = Math.round(im.width * kisa);
    c.height = Math.round(im.height * kisa);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, c.width, c.height);
    t.image = c;
  }
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
/** A level camera: position, point looked at (horizontal), frame on the near plane [left, right, top, bottom] in tangents. */
export function shot(pos, look, fr, near, far) {
  const c = new THREE.PerspectiveCamera();
  c.near = near;
  c.far = far;
  c.position.set(...pos);
  c.lookAt(...look);
  c.updateMatrixWorld(true);
  c.projectionMatrix.makePerspective(fr[0] * near, fr[1] * near, fr[2] * near, fr[3] * near, near, far);
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  c.vp = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  c.nf = new THREE.Vector2(near, far);
  return c;
}
export const frame = (fov, asp) => {
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  return [-t * asp, t * asp, t, -t];
};
/** Grows objects in front by r pixels, so the photo's blended edges do not smear on to the surface behind. */
export function sis(ren, d, w, h, r = 3) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    }),
    t = new THREE.Scene(),
    o = ren.shadowMap.enabled;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthFunc: THREE.AlwaysDepth,
      uniforms: { D: { value: d } },
      vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform highp sampler2D D;void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(D,0)-1;float z=1.;for(int y=-${r};y<=${r};y++)for(int x=-${r};x<=${r};x++)z=min(z,texelFetch(D,clamp(p+ivec2(x,y),ivec2(0),s),0).r);gl_FragDepth=z;gl_FragColor=vec4(1.);}`,
    }),
  );
  m.frustumCulled = false;
  t.add(m);
  ren.shadowMap.enabled = false;
  ren.setRenderTarget(rt);
  ren.clear();
  ren.render(t, new THREE.Camera());
  ren.setRenderTarget(null);
  ren.shadowMap.enabled = o;
  m.geometry.dispose();
  m.material.dispose();
  return rt.depthTexture;
}
export function depthOf(ren, scene, cam, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const o = scene.overrideMaterial,
    b = scene.background,
    s = ren.shadowMap.enabled;
  ren.shadowMap.enabled = false;
  scene.background = null;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const auto = cam.matrixWorldAutoUpdate;
  cam.matrixWorldAutoUpdate = false;
  ren.setRenderTarget(rt);
  ren.clear();
  ren.render(scene, cam);
  ren.setRenderTarget(null);
  cam.matrixWorldAutoUpdate = auto;
  scene.overrideMaterial.dispose();
  scene.overrideMaterial = o;
  scene.background = b;
  ren.shadowMap.enabled = s;
  return rt.depthTexture;
}
export const GL = `
// Share of the four nearest depth samples that see the point: edges stay smooth close up.
float fClear(sampler2D D,vec2 u,vec2 nf,float tol,float w){
  vec2 s=vec2(textureSize(D,0)),p=u*s-.5,f=fract(p),d=1./s,o=(floor(p)+.5)*d;
  vec4 z=vec4(texture2D(D,o).r,texture2D(D,o+vec2(d.x,0.)).r,texture2D(D,o+vec2(0.,d.y)).r,texture2D(D,o+d).r)*2.-1.;
  vec4 v=1.-smoothstep(tol,tol*2.,w-2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x)));
  #ifdef SKY
  return max(max(v.x,v.y),max(v.z,v.w)); // the horizon shows no seam along the edges in front of it
  #endif
  return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);}
vec4 fSee(sampler2D D,vec4 q,vec2 nf,float tol,vec2 fe){ // xy: place in the photo, z: visibility, w: inside the frame
  vec2 u=q.xy/q.w*.5+.5;vec2 e=min(u,1.-u)/fe;float k=q.w>0.?clamp(min(e.x,e.y),0.,1.):0.;
  k=k*k*(3.-2.*k);return vec4(u,k*fClear(D,u,nf,tol,q.w),k);}
`;
