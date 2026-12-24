import * as THREE from 'three';
import '../../engine/lod.js'; // evaluation order: the loader awaits that module first
import { TAU, clamp, lerp } from '../../core/kit.js';
import { A } from '../../engine/lighting.js';
import { AIR_GLSL, LAMP_GLSL, OUT_GLSL, W } from './air.js';

/* ---------- the ground of six lands, the sea around them, and what stands on the horizon ---------- */
export const SEA = -2.1;
const REACH = 640; // from the name's band to the edge of the mesh, well out under the water
const { fbm3, smooth } = A.utils;
const n3 = (x, z) => fbm3(x, z, 3.3, 3);
/* colours of each land: open ground, its darker neighbour, and bare rock */
const PAL = [
  [0xe4ebfb, 0xc3cfec, 0x4a4f6a],
  [0x6f8a7e, 0x3e5c5c, 0x4a4a55],
  [0xcfa877, 0xb0845a, 0x7a5540],
  [0xdbe5f2, 0x9fb2c2, 0x424a5c],
  [0xb9c2d8, 0x7f87a4, 0x4a5068],
  [0x98955a, 0x786e42, 0x6a5038]
];
/* how much of it is snow, how much sand */
const COVER = [
  [1, 0],
  [0.55, 0],
  [0, 1],
  [1, 0],
  [0.85, 0],
  [0.12, 0.35]
];

/* borders and coasts wander; nobody drew them with a ruler */
const wander = (x, z) => x + 130 * (n3(x * 0.012 + 4, z * 0.017) - 0.5);

/** the shape of the country. `near(x, z)` is 0 beside a house and 1 in the open */
export function makeGround({ lands, landOf, near, W: width, DZ }) {
  const edge = i => (lands[i].x1 + lands[i + 1].x0) / 2;
  /* metres to the shore, negative in the water. Between two lands the sea reaches in on both sides, so that from high up
     each is a country of its own */
  function shore(x, z) {
    const az = Math.abs(z) - DZ,
      s = z < 0 ? 0 : 40;
    let zr = 372 + 190 * (n3(x * 0.0052 + s, 2.7 + s) - 0.5) + 60 * (n3(x * 0.021 + s, 7.1) - 0.5);
    for (let i = 0; i < lands.length - 1; i++) {
      /* no two inlets are alike: how deep, how wide, and where they bend */
      const u = Math.abs(Math.sin(i * 7.7 + s + 1)),
        bend = 30 * Math.sin(z * 0.011 + i) + 84 * (n3(z * 0.016 + i * 5, s) - 0.5),
        q = (x - edge(i) - bend) / (26 + 34 * u);
      if (Math.abs(q) < 3) zr = lerp(zr, 178 + 110 * u * u, Math.exp(-q * q * (0.7 + 0.3 * q * q)));
    }
    const xr = width / 2 + 118 + 120 * (n3(z * 0.0064, 11.3 + s) - 0.5) - Math.abs(x);
    const a = zr - az,
      k = clamp(0.5 + (xr - a) / 120, 0, 1);
    return lerp(xr, a, k) - 30 * k * (1 - k);
  }
  function shape(t, x, z, az, m, n, f) {
    const hills = (from, to, tall) => smooth(from, to, az) * tall * (n + 0.62);
    if (t === 0) return m * (18 * Math.max(0, n + 0.18) + f * 5) + hills(176, 330, 150);
    if (t === 1) return m * (n * 9 + f * 3) - m * 1.2 + hills(190, 320, 84) * (0.6 + 0.8 * Math.abs(f + 0.2));
    if (t === 2)
      return (
        m * (Math.pow(Math.abs(Math.sin(x * 0.021 + z * 0.013 + n * 3)), 1.6) * 9 + f * 2) +
        smooth(180, 300, az) * (12 + 26 * Math.pow(Math.abs(Math.sin(x * 0.012 - z * 0.017 + n * 5)), 1.4))
      );
    if (t === 3)
      return (
        m * -7.5 + (1 - m) * 0.8 + f * 2 * (1 - m) + (m > 0.95 ? Math.max(0, n - 0.16) * 70 : 0) + hills(196, 330, 120)
      );
    if (t === 4) return (1 - m) * 0.2 + m * (f * 1.5) + hills(230, 330, 34);
    /* flat-topped hills */
    return m * (n * 7 + f * 2) + smooth(0.02, 0.12, n) * smooth(185, 250, az) * 34;
  }
  return (x, z) => {
    const bx = wander(x, z),
      l = landOf(bx),
      m = near(x, z),
      n = n3(x * 0.012, z * 0.012) - 0.5,
      f = n3(x * 0.045 + 9, z * 0.045) - 0.5,
      flat = Math.max(0, Math.abs(z) - DZ),
      /* the hills do not begin along a line */
      az = flat + smooth(80, 170, flat) * 170 * (n3(x * 0.0125 + (z < 0 ? 31 : 0), 4.4) - 0.56);
    let h = shape(lands[l].type, x, z, az, m, n, f);
    /* one land runs into the next */
    for (const o of [l - 1, l + 1])
      if (lands[o]) {
        const q = clamp(0.5 - Math.abs(bx - edge(Math.min(l, o))) / 52, 0, 0.5);
        if (q > 0) h = lerp(h, shape(lands[o].type, x, z, az, m, n, f), q);
      }
    const c = shore(x, z);
    return c > 0 ? lerp(SEA + 0.3, h, smooth(0, 46, c)) : Math.max(-15, SEA + 0.3 + c * 0.17);
  };
}

const LAND = () =>
  new THREE.ShaderMaterial({
    uniforms: W,
    vertexShader: `attribute vec3 color; attribute vec3 rock; attribute vec2 cover; varying vec3 vP,vN,vC,vR; varying vec2 vK;
      void main(){ vC = color; vR = rock; vK = cover; vN = normal; vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP,vN,vC,vR; varying vec2 vK; uniform sampler2D uNoise,tPlan; uniform vec3 uMoon,uMoonC,uSkyC,uGndC; uniform vec4 uDoor; uniform float uHigh; ${AIR_GLSL} ${LAMP_GLSL}
      void main(){ float d = distance(vP,cameraPosition), fine = exp(-d*.006);
        vec3 a = texture2D(uNoise,vP.xz*.0115).rgb, a1 = texture2D(uNoise,vP.xz*.0115+vec2(.012,0.0)).rgb, a2 = texture2D(uNoise,vP.xz*.0115+vec2(0.0,.012)).rgb;
        vec3 b = texture2D(uNoise,vP.xz*.071).rgb, b1 = texture2D(uNoise,vP.xz*.071+vec2(.014,0.0)).rgb, b2 = texture2D(uNoise,vP.xz*.071+vec2(0.0,.014)).rgb;
        /* drifts, a finer crust close by, and on sand the ripples the wind leaves */
        vec2 g = vec2(a1.x-a.x,a2.x-a.x)*(1.9-.7*uHigh)+vec2(a1.y-a.y,a2.y-a.y)*.5+vec2(b1.x-b.x,b2.x-b.x)*.9*fine+vec2(b1.z-b.z,b2.z-b.z)*.35*fine;
        float rip = vK.y*fine*.16; g += rip*cos(dot(vP.xz,vec2(1.5,.62))+a.x*16.0)*vec2(.92,.38);
        vec3 N = normalize(normalize(vN)-vec3(g.x,0.0,g.y));
        vec2 uv = onMap(vP.xz); vec2 marks = texture2D(tPlan,uv).rg*step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0);
        float steep = smoothstep(.93,.74,normalize(vN).y+(b.y-.5)*.2+(a.z-.5)*.14);
        vec3 alb = vC*(.86+.28*a.y)*(.92+.16*b.x); alb = mix(alb, vR*(.6+.8*b.y), steep*(1.0-vK.y*.6));
        alb *= mix(vec3(1.0), vec3(.62,.66,.78), marks.g*.8);
        alb = mix(alb*.42, alb, smoothstep(${(SEA + 0.05).toFixed(2)}, ${(SEA + 1.5).toFixed(2)}, vP.y+b.x*.9)); /* where the waves reach */
        float nl = dot(N,uMoon), day = max(mix(nl, nl*.75+.25, vK.x*.5), 0.0);
        vec3 V = normalize(cameraPosition-vP), c = alb*(uMoonC*day+mix(uGndC,uSkyC,N.y*.5+.5));
        /* snow lets some light through where a crest stands against the moon */
        c += alb*uMoonC*vec3(.55,.75,1.1)*vK.x*.22*pow(max(dot(-V,uMoon),0.0),3.0)*(1.0-N.y*.5);
        vec2 s = floor(vP.xz*21.0); float spark = fract(sin(dot(s,vec2(12.9898,78.233)))*43758.5453); c += uMoonC*vK.x*exp(-d*.06)*step(.994,spark)*step(length(fract(vP.xz*21.0)-.5),.34)*pow(max(0.0,sin(spark*4000.0+dot(V,vec3(31.0,17.0,23.0)))),6.0)*1.6;
        c *= 1.0-marks.r*.72;
        vec2 l = lampAt(vP.xz)*step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0);
        /* lamplight comes in low from the walls, so every hollow in the snow shows in it */
        float low = clamp(.8+1.6*(g.x+g.y)+.5*(b.x-.5),.3,1.5); vec3 la = mix(alb, vec3(.62,.60,.62), uHigh*.72); /* from high up every street shines alike, whatever it is made of */
        /* the eye gives up the blue of the night wherever a lamp is */
        c *= 1.0-mix(.42,.8,uHigh)*min(1.0,l.r+l.g*1.5);
        c += la*uLampC*(l.r*l.r*1.5+l.r*.42)*low+la*uLampC*vec3(1.0,.86,.9)*l.g*l.g*mix(.24,.5,uHigh);
        vec3 D = uDoor.xyz-vP; float r2 = dot(D,D); c += alb*vec3(1.0,.52,.19)*uDoor.w*max(dot(N,normalize(D))*.8+.2,0.0)/(1.0+r2*.24)*smoothstep(400.0,60.0,r2);
        gl_FragColor = vec4(haze(c,vP),1.0); ${OUT_GLSL} }`
  });

/** the land as one mesh, its colours running into one another. Returns the heights for the sea to know its depth by */
export function buildLand(scene, map) {
  const { lands, landOf, ground, W: width, DZ } = map,
    tw = width + 900,
    td = (REACH + DZ) * 2,
    nx = Math.round(tw / 9.5),
    nz = Math.round(td / 9.6),
    geo = new THREE.PlaneGeometry(tw, td, nx, nz).rotateX(-Math.PI / 2),
    P = geo.attributes.position,
    col = new Float32Array(P.count * 3),
    rock = new Float32Array(P.count * 3),
    cover = new Float32Array(P.count * 2),
    depth = new Uint8Array(P.count),
    c1 = new THREE.Color(),
    c2 = new THREE.Color(),
    r1 = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      z = P.getZ(i),
      y = ground(x, z);
    P.setY(i, y);
    const bx = wander(x, z),
      l = landOf(bx),
      t = lands[l].type,
      k = clamp(n3(x * 0.03, z * 0.03) * 1.6 - 0.3, 0, 1);
    let snow = COVER[t][0],
      sand = COVER[t][1];
    c1.setHex(PAL[t][0]).lerp(c2.setHex(PAL[t][1]), k);
    r1.setHex(PAL[t][2]);
    for (const o of [l - 1, l + 1])
      if (lands[o]) {
        const e = o < l ? (lands[o].x1 + lands[l].x0) / 2 : (lands[l].x1 + lands[o].x0) / 2,
          q = clamp(0.5 - Math.abs(bx - e) / 70, 0, 0.5),
          u = lands[o].type;
        if (q > 0) {
          c1.lerp(c2.setHex(PAL[u][0]).lerp(r1.clone().setHex(PAL[u][1]), k), q);
          snow = lerp(snow, COVER[u][0], q);
          sand = lerp(sand, COVER[u][1], q);
        }
      }
    const high = clamp((y - 24) / 26, 0, 1) * (t === 5 ? 0.25 : t === 2 ? 0 : 1);
    c1.lerp(c2.setHex(0xe9f0ff), high);
    c1.toArray(col, i * 3);
    r1.toArray(rock, i * 3);
    cover[i * 2] = Math.max(snow, high);
    cover[i * 2 + 1] = sand * (1 - high);
    depth[i] = clamp((y + 14) / 28, 0, 1) * 255;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('rock', new THREE.BufferAttribute(rock, 3));
  geo.setAttribute('cover', new THREE.BufferAttribute(cover, 2));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, LAND());
  land.name = 'land';
  scene.add(land);
  const t = new THREE.DataTexture(depth, nx + 1, nz + 1, THREE.RedFormat);
  t.unpackAlignment = 1;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  buildSea(scene, t, tw, td);
  buildRidges(scene, width, DZ);
}

/* ---------- the sea ----------
   One flat square. Waves, the road of light under the moon and the lamps along the shore are all in the shader. */
function buildSea(scene, tShore, tw, td) {
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(tw + 16000, 18000).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: {
        ...W,
        tShore: { value: tShore },
        uShore: { value: new THREE.Vector4(-tw / 2, -td / 2, 1 / tw, 1 / td) }
      },
      vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vP; uniform sampler2D uNoise,tShore; uniform vec4 uShore; uniform float uTime,uHigh; uniform vec3 uMoonC,uSkyC; ${AIR_GLSL} ${LAMP_GLSL}
        vec2 slope(vec2 p){ vec2 a = texture2D(uNoise,p).rg; return vec2(texture2D(uNoise,p+vec2(.02,0.0)).r-a.r, texture2D(uNoise,p+vec2(0.0,.02)).r-a.r); }
        void main(){ vec3 v = vP-cameraPosition; float d = length(v); v /= d; float t = uTime, near = 1.0/(1.0+d*.0035);
          vec2 g = slope(vP.xz*.0061+vec2(t*.0016,-t*.0011))*1.3+slope(vP.zx*.023+vec2(-t*.0042,t*.003))*1.1*(.35+.65*near)+slope(vP.xz*.09+vec2(t*.012,t*.009))*.9*near*near;
          vec3 N = normalize(vec3(-g.x*.9,1.0,-g.y*.9)), R = reflect(v,N); R.y = abs(R.y);
          float F = .02+.98*pow(1.0-max(dot(-v,N),0.0),5.0), up = texture2D(tShore,(vP.xz-uShore.xy)*uShore.zw).r*28.0-14.0, deep = ${SEA.toFixed(1)}-up;
          vec2 q = (vP.xz-uShore.xy)*uShore.zw; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) deep = 12.0;
          vec3 body = mix(vec3(.014,.046,.074), vec3(.0045,.012,.034), smoothstep(-.4,6.0,deep))*(.6+.8*max(uSkyC.b*4.0,.0));
          vec3 c = mix(body, skyBase(R), F*.92);
          /* the road under the moon: broad where the water is rough, broken into flakes close by */
          vec3 h = normalize(vec3(R.x,R.y*.62,R.z)), m = normalize(vec3(sunD.x,sunD.y*.62,sunD.z)); float s = max(dot(h,m),0.0);
          c += sunC*moon*(pow(s,46.0)*.10+pow(s,420.0)*.9+pow(s,2600.0)*2.6*near)*(1.0-uHigh*.8);
          /* lamps on the shore, drawn out towards the eye by the ripples */
          vec2 dir = normalize(v.xz+1e-4), side = vec2(-dir.y,dir.x)*(g.x+g.y)*26.0, lamp = vec2(0.0);
          for (int i = 0; i < 5; i++) { float r = float(i)*float(i)*1.2+2.0; vec2 p = vP.xz+dir*r+side*(.3+float(i)*.35), u = onMap(p); lamp += lampAt(p)*step(0.0,u.x)*step(u.x,1.0)*step(0.0,u.y)*step(u.y,1.0)*(1.0-float(i)*.16); }
          float rip = texture2D(uNoise,vec2(dot(vP.xz,dir)*.16+t*.02,dot(vP.xz,vec2(-dir.y,dir.x))*.035)).r; c += uLampC*(lamp.r*.13+lamp.g*lamp.g*.005)*smoothstep(.34,.86,rip+(g.x+g.y)*.6)*(1.0-.92*uHigh);
          /* a thin line of foam that breathes */
          float edge = smoothstep(.55,.0,abs(deep-.25-.22*sin(t*.5+vP.x*.05+vP.z*.04))+(texture2D(uNoise,vP.xz*.06).g-.5)*.8); c += vec3(.7,.8,1.0)*uSkyC*.6*edge*smoothstep(.0035,.03,fwidth(deep)/(length(fwidth(vP.xz))+1e-4));
          gl_FragColor = vec4(haze(c,vP),1.0); ${OUT_GLSL} }`
    })
  );
  sea.name = 'sea';
  sea.position.y = SEA;
  scene.add(sea);
}

/* ---------- other countries, a long way off ----------
   Two broken rings of mountains around everything. Tonight's sleigh does not go there; somebody else's might. */
let ridges = null;
function buildRidges(scene, width, DZ) {
  const p = [],
    ix = [],
    N = 260;
  for (const [out, tall, seed] of [
    [900, 150, 3],
    [1750, 330, 17]
  ]) {
    const o = p.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU,
        x = Math.cos(a) * (width / 2 + 300 + out),
        z = Math.sin(a) * (REACH * 0.7 + DZ + out),
        ca = Math.cos(a) * 9,
        sa = Math.sin(a) * 9,
        w = smooth(0.42, 0.62, fbm3(ca * 0.33 + seed, sa * 0.33, seed, 2)),
        h =
          SEA -
          6 +
          w * tall * (0.35 + 0.9 * fbm3(ca * 1.9, sa * 1.9, seed + 5, 3) + 0.35 * fbm3(ca * 8, sa * 8, seed, 2)),
        f = 40 + h * 1.1;
      p.push(
        x - Math.cos(a) * f,
        SEA - 6,
        z - Math.sin(a) * f,
        x,
        h,
        z,
        x + Math.cos(a) * f,
        SEA - 6,
        z + Math.sin(a) * f
      );
      if (i < N) {
        const q = o + i * 3;
        ix.push(q, q + 1, q + 3, q + 3, q + 1, q + 4, q + 1, q + 2, q + 4, q + 4, q + 2, q + 5);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  ridges = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: W,
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 vP,vN; void main(){ vN = normal; vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vP,vN; uniform sampler2D uNoise; uniform vec3 uMoon,uMoonC,uSkyC; ${AIR_GLSL}
        void main(){ vec3 N = normalize(vN); N *= sign(N.y+1e-4); vec2 q = vec2(atan(vP.z,vP.x)*3.0,vP.y*.0045); vec3 n = texture2D(uNoise,q*vec2(1.0,.7)).rgb; N = normalize(N+vec3(n.x-.5,0.0,n.y-.5)*1.3);
          vec3 alb = mix(vec3(.05,.06,.10),vec3(.62,.70,.88),smoothstep(.30,.62,vP.y*.0032+n.z*.55)); vec3 c = alb*(uMoonC*max(dot(N,uMoon)*.8+.2,0.0)+uSkyC*.8); gl_FragColor = vec4(haze(c,vP),1.0); ${OUT_GLSL} }`
    })
  );
  ridges.name = 'far countries';
  scene.add(ridges);
}
/** from straight above a mountain range is only a line on the water */
export const farCountries = on => {
  ridges.visible = on;
};
