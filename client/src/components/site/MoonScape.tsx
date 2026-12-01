"use client";

import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ *
 * Rover's-eye view of the lunar surface, rendered live with WebGL2.
 *  Pass 1 (once): bake a seamless 384 m terrain tile (height + albedo)
 *  Pass 2 (per frame): ray-march the height field from the rover's camera
 *  mast, with low sunlight, hard airless shadows and the rover's own shadow.
 *  The sky is left transparent, so the site's starfield shows through.
 * ------------------------------------------------------------------ */

const TILE = 384; // metres covered by one terrain tile
const TEX = 1024; // tile resolution (0.375 m per texel)
const DETAIL = 0.137; // second, smaller copy of the tile adds fine detail and hides repetition
const SUN = norm([-0.55, 0.2, -0.81]); // towards the sun: low (≈11°), behind-left of the rover
const SPEED = 0.9; // m/s

function norm(v: number[]) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l) as [number, number, number];
}

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

const GEN = `#version 300 es
precision highp float;
out vec4 o;
uniform float uSize;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec4 h24(vec2 p){ return vec4(h21(p),h21(p+17.13),h21(p+31.71),h21(p+57.37)); }
float pn(vec2 x,float P){ vec2 i=floor(x),f=fract(x),u=f*f*(3.-2.*f);
  return mix(mix(h21(mod(i,P)),h21(mod(i+vec2(1,0),P)),u.x),mix(h21(mod(i+vec2(0,1),P)),h21(mod(i+vec2(1,1),P)),u.x),u.y); }
float fbm(vec2 uv,float P,int oct){ float s=0.,a=.5; for(int k=0;k<8;k++){ if(k>=oct)break; s+=a*pn(uv*P,P); P*=2.; a*=.5; } return s; }
// One layer of craters on an N×N wrapping grid. Returns (height m, ejecta brightness).
vec2 craters(vec2 uv,float N,float dens,float cell,float salt){
  vec2 g=uv*N,c=floor(g),r=vec2(0);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cc=c+vec2(i,j); vec2 w=mod(cc,N)+salt; vec4 h=h24(w);
    if(h.z>dens) continue;
    vec2 ctr=cc+.15+.7*h.xy; float rad=mix(.16,.5,h.w*h.w);
    float d=length(g-ctr)/rad; if(d>3.) continue;
    float fresh=pow(h21(w*1.73),2.); float R=rad*cell;
    float depth=.4*R*mix(.3,1.,fresh), rim=.08*R*mix(.25,1.,fresh);
    float hh = d<1. ? mix(depth*(d*d-1.), rim, smoothstep(.55,1.,d)) : rim*exp(-3.2*(d-1.));
    r.x+=hh; if(fresh>.8) r.y+=exp(-1.6*max(d-1.,0.))*(d<1.?.6:1.)*(fresh-.8)*5.;
  }
  return r;
}
float boulders(vec2 uv,float N,float dens,float cell,float salt){
  vec2 g=uv*N,c=floor(g); float r=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cc=c+vec2(i,j); vec4 h=h24(mod(cc,N)+salt); if(h.z>dens) continue;
    vec2 ctr=cc+.2+.6*h.xy; float rad=mix(.08,.32,h.w); float d=length(g-ctr)/rad;
    if(d<1.) r+=rad*cell*.85*sqrt(1.-d*d);
  }
  return r;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uSize;
  float h=(fbm(uv,3.,5)-.5)*8.+(fbm(uv+.31,24.,4)-.5)*1.2;
  vec2 c1=craters(uv,4.,.55,96.,3.1), c2=craters(uv,16.,.6,24.,7.7), c3=craters(uv,64.,.5,6.,11.3), c4=craters(uv,192.,.35,2.,19.9);
  h+=c1.x+c2.x+c3.x+c4.x+boulders(uv,128.,.12,3.,23.4);
  float alb=.13+.1*(fbm(uv+7.1,6.,4)-.5)+.06*clamp(c2.y+c3.y+c4.y,0.,1.5);
  o=vec4(h,alb,0.,1.);
}`;

const RENDER = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uT; uniform vec2 uRes; uniform vec3 uCam; uniform mat3 uRot; uniform vec3 uSun; uniform vec4 uRover; uniform float uTan;
const float W=${TILE.toFixed(1)}, D=${DETAIL};
float H(vec2 p){ return texture(uT,p/W).r + D*texture(uT,p/(W*D)+.5).r; }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 x){ vec2 i=floor(x),f=fract(x),u=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y); }
float box(vec2 q,vec2 c,vec2 b){ vec2 d=abs(q-c)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
// Shadow of the rover itself (body, wheels, camera mast) swept along the sun direction
float roverShadow(vec2 p){
  vec2 f=uRover.zw, r=vec2(f.y,-f.x), q=p-uRover.xy, l=vec2(dot(q,r),dot(q,f));
  vec2 s=-uSun.xz/uSun.y; vec2 sl=vec2(dot(s,r),dot(s,f)); float m=0.;
  for(int k=0;k<5;k++){ float hb=.35+.16*float(k);
    vec2 t=l-sl*hb; float d=box(t,vec2(0,-.55),vec2(.95,1.25));
    for(int w=0;w<3;w++){ float z=-1.5+float(w); d=min(d,min(box(t,vec2(1.08,z),vec2(.13,.3)),box(t,vec2(-1.08,z),vec2(.13,.3)))); }
    m=max(m,smoothstep(.06,-.06,d)); }
  for(int k=0;k<5;k++){ float hb=1.15+.13*float(k); vec2 t=l-sl*hb;
    float d=k<4?box(t,vec2(0,.3),vec2(.06,.06)):box(t,vec2(0,.3),vec2(.24,.1)); m=max(m,smoothstep(.04,-.04,d)); }
  return 1.-.93*m;
}
float softShadow(vec3 p,vec3 L){ float res=1.,t=.12; for(int i=0;i<30;i++){ vec3 q=p+L*t; float d=q.y-H(q.xz); res=min(res,12.*d/t); if(res<.01||t>220.)break; t+=clamp(d*.6,.12,7.); } return clamp(res,0.,1.); }
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y;
  vec3 rd=normalize(uRot*vec3(uv*uTan,1.)), ro=uCam;
  float t=.3,tp=.3; bool hit=false;
  for(int i=0;i<190;i++){ vec3 p=ro+rd*t; float dh=p.y-H(p.xz);
    if(dh<.003*t+.005){ hit=true; break; } tp=t; t+=max(.02+.002*t,dh*.45); if(t>1400.) break; }
  if(!hit){ o=vec4(0); return; }
  for(int i=0;i<6;i++){ float m=.5*(t+tp); vec3 p=ro+rd*m; if(p.y-H(p.xz)<0.) t=m; else tp=m; }
  vec3 p=ro+rd*t; float e=max(.45,.002*t);
  vec3 n=normalize(vec3(H(p.xz-vec2(e,0))-H(p.xz+vec2(e,0)),2.*e,H(p.xz-vec2(0,e))-H(p.xz+vec2(0,e))));
  float near=1.-smoothstep(8.,110.,t);  // fine regolith texture close to the rover
  if(near>0.){ vec2 g=p.xz*1.7, g2=p.xz*6.3;
    vec3 b=vec3(vn(g)-.5,0.,vn(g+19.1)-.5)*.55+vec3(vn(g2)-.5,0.,vn(g2+7.3)-.5)*.35;
    n=normalize(n+near*b); }
  float alb=texture(uT,p.xz/W).g*(1.+.25*(vn(p.xz*.9)-.5))*(1.+near*.3*(vn(p.xz*11.)-.5));
  vec3 L=normalize(uSun); float mu0=max(dot(n,L),0.), mu=max(dot(n,-rd),.05);
  float lit=(.55*2.*mu0/(mu0+mu+1e-3)+.45*mu0)*softShadow(p+n*.04,L)*roverShadow(p.xz);
  vec3 col=vec3(1.,.97,.92)*alb*lit*3.1 + alb*.05*(.6+.4*n.y);
  col*=1.+.4*pow(max(dot(rd,-L),0.),10.);                        // opposition surge (bright zone down-sun)
  col=1.-exp(-col*1.45); col=pow(col,vec3(.4545));
  float fade=smoothstep(1400.,900.,t);
  o=vec4(col*fade,fade);
}`;

type GLState = {
  gl: WebGL2RenderingContext;
  prog: WebGLProgram;
  loc: Record<string, WebGLUniformLocation | null>;
  heights: Float32Array;
};

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const mk = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(s) || "shader");
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, "p");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(p) || "link");
  return p;
}

function setup(canvas: HTMLCanvasElement): GLState | null {
  const gl = canvas.getContext("webgl2", {
    premultipliedAlpha: true,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Pass 1: bake the terrain tile into a float texture
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // Half floats: precise enough for terrain (≈1 cm) and smoothly filterable on every WebGL2 device
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA16F,
    TEX,
    TEX,
    0,
    gl.RGBA,
    gl.HALF_FLOAT,
    null,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    tex,
    0,
  );
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    return null;
  const gen = compile(gl, VERT, GEN);
  gl.useProgram(gen);
  gl.uniform1f(gl.getUniformLocation(gen, "uSize"), TEX);
  gl.viewport(0, 0, TEX, TEX);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // Read heights back once so the rover can sit on the ground and tilt with it
  const px = new Float32Array(TEX * TEX * 4);
  gl.readPixels(0, 0, TEX, TEX, gl.RGBA, gl.FLOAT, px);
  const heights = new Float32Array(TEX * TEX);
  for (let i = 0; i < heights.length; i++) heights[i] = px[i * 4];
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteProgram(gen);

  const prog = compile(gl, VERT, RENDER);
  gl.useProgram(prog);
  const loc: GLState["loc"] = {};
  for (const n of ["uT", "uRes", "uCam", "uRot", "uSun", "uRover", "uTan"])
    loc[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(loc.uT, 0);
  gl.uniform3f(loc.uSun, ...SUN);
  gl.uniform1f(loc.uTan, Math.tan((52 * Math.PI) / 360));
  gl.clearColor(0, 0, 0, 0);
  return { gl, prog, loc, heights };
}

/** Same height function as the shader (bilinear, wrapping) so the rover rests on the ground. */
function sampler(heights: Float32Array) {
  const tex = (u: number, v: number) => {
    const x = (((u % 1) + 1) % 1) * TEX - 0.5;
    const y = (((v % 1) + 1) % 1) * TEX - 0.5;
    const x0 = Math.floor(x),
      y0 = Math.floor(y),
      fx = x - x0,
      fy = y - y0;
    const at = (i: number, j: number) =>
      heights[(((j % TEX) + TEX) % TEX) * TEX + (((i % TEX) + TEX) % TEX)];
    return (
      (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) +
      (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy
    );
  };
  return (x: number, z: number) =>
    tex(x / TILE, z / TILE) +
    DETAIL * tex(x / (TILE * DETAIL) + 0.5, z / (TILE * DETAIL) + 0.5);
}

const pathX = (z: number) => 18 * Math.sin(z / 70) + 6 * Math.sin(z / 23 + 1);

export function MoonScape() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let state: GLState | null = null;
    try {
      state = setup(el);
    } catch (err) {
      console.warn("[MoonScape]", err);
    }
    if (!state) {
      setFailed(true);
      return;
    }
    const { gl, loc } = state;
    const H = sampler(state.heights);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const section = el.parentElement!;
    let scale = window.innerWidth < 700 ? 0.5 : 0.62;
    let raf = 0,
      visible = true,
      last = performance.now(),
      slow = 0,
      fast = 0;
    const look = { x: 0, y: 0, tx: 0, ty: 0 };
    const pose = { pitch: 0, roll: 0, y: 0, init: false };
    let dist = 40; // metres driven

    function resize() {
      const r = section.getBoundingClientRect();
      el!.width = Math.max(2, Math.round(r.width * scale));
      el!.height = Math.max(2, Math.round(r.height * scale));
      gl.viewport(0, 0, el!.width, el!.height);
      gl.uniform2f(loc.uRes, el!.width, el!.height);
    }

    function frame(now: number) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!reduced) dist += SPEED * dt;
      look.x += (look.tx - look.x) * 0.06;
      look.y += (look.ty - look.y) * 0.06;

      // Rover pose from the ground under its wheels
      const z = dist,
        x = pathX(z);
      const dx = (pathX(z + 1) - pathX(z - 1)) / 2;
      const fl = Math.hypot(dx, 1),
        fx = dx / fl,
        fz = 1 / fl,
        rx = fz,
        rz = -fx;
      const at = (a: number, b: number) =>
        H(x + rx * a + fx * b, z + rz * a + fz * b);
      const front = (at(-1, 1) + at(1, 1)) / 2,
        back = (at(-1, -1.5) + at(1, -1.5)) / 2;
      const left = (at(-1, 0) + at(-1, -1)) / 2,
        right = (at(1, 0) + at(1, -1)) / 2;
      const ground = (front + back + left + right) / 4;
      const k = pose.init ? Math.min(1, dt * 3) : 1;
      pose.pitch += (Math.atan2(front - back, 2.5) - pose.pitch) * k;
      pose.roll += (Math.atan2(right - left, 2.1) - pose.roll) * k;
      pose.y += (ground - pose.y) * k;
      pose.init = true;

      const bob = reduced
        ? 0
        : 0.012 * Math.sin(now * 0.009) + 0.006 * Math.sin(now * 0.023);
      const camX = x + fx * 0.3,
        camZ = z + fz * 0.3,
        camY = pose.y + 1.7 + bob;
      // Camera axes: yaw (heading + mouse look), pitch (+ = up), roll (from the wheels)
      const yaw = Math.atan2(fx, fz) + look.x * 0.35;
      const pitch = pose.pitch * 0.6 + 0.01 + look.y * 0.06;
      const roll = pose.roll * 0.6;
      const fwd = [
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      ];
      const r0 = norm([fwd[2], 0, -fwd[0]]); // cross(worldUp, fwd)
      const u0 = [
        fwd[1] * r0[2] - fwd[2] * r0[1],
        fwd[2] * r0[0] - fwd[0] * r0[2],
        fwd[0] * r0[1] - fwd[1] * r0[0],
      ]; // cross(fwd, right)
      const cr = Math.cos(roll),
        sr = Math.sin(roll);
      const rightV = r0.map((v, i) => v * cr + u0[i] * sr);
      const upV = u0.map((v, i) => v * cr - r0[i] * sr);
      gl.uniformMatrix3fv(loc.uRot, false, [...rightV, ...upV, ...fwd]);
      gl.uniform3f(loc.uCam, camX, camY, camZ);
      gl.uniform4f(loc.uRover, x, z, fx, fz);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (hud.current && (now | 0) % 6 === 0) {
        const hdg =
          ((((Math.atan2(fx, fz) * 180) / Math.PI) % 360) + 360 + 41) % 360;
        hud.current.textContent = `HDG ${String(Math.round(hdg)).padStart(3, "0")}°  PITCH ${((pose.pitch * 180) / Math.PI).toFixed(1)}°  ROLL ${((pose.roll * 180) / Math.PI).toFixed(1)}°  ODO ${dist.toFixed(1).padStart(7, "0")} m`;
      }

      // Keep it smooth: adjust render resolution to the device's speed
      if (dt > 0.03) slow++;
      else if (dt < 0.014) fast++;
      if (slow > 20 && scale > 0.35) {
        scale -= 0.08;
        slow = fast = 0;
        resize();
      } else if (fast > 240 && scale < 0.75) {
        scale += 0.05;
        slow = fast = 0;
        resize();
      }
      raf =
        !reduced && visible && !document.hidden
          ? requestAnimationFrame(frame)
          : 0;
    }
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    resize();
    frame(performance.now());
    kick();

    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) frame(performance.now());
    });
    ro.observe(section);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    });
    io.observe(section);
    const onVis = () => !document.hidden && kick();
    document.addEventListener("visibilitychange", onVis);
    const onMove = (e: PointerEvent) => {
      if (reduced) return;
      look.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      look.ty = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {failed ? (
        // Simple painted horizon for browsers without WebGL2
        <div className="absolute inset-x-0 bottom-0 h-[48%] bg-[radial-gradient(120%_70%_at_50%_100%,#4a4a4d_0%,#2b2b2e_45%,#151517_80%,transparent_100%)]" />
      ) : (
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      )}
      <RoverFrame hudRef={hud} />
    </div>
  );
}

/** The rover's own body in the bottom of the frame, camera-style vignette and HUD. */
function RoverFrame({
  hudRef,
}: {
  hudRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <>
      {/* lens vignette + left scrim so hero text stays readable over the ground */}
      <div className="absolute inset-0 bg-[radial-gradient(130%_90%_at_50%_45%,transparent_55%,rgba(3,4,10,0.75)_100%)]" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#05070f]/80 via-[#05070f]/35 to-transparent lg:via-[#05070f]/20" />
      {/* sensor grain */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.07] mix-blend-overlay">
        <filter id="grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
      {/* front of the rover: deck edge with gold insulation foil, and the two front wheels */}
      <svg
        viewBox="0 0 1440 170"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[150px] w-full sm:h-[170px]"
      >
        <defs>
          <linearGradient id="deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a2f3b" />
            <stop offset="0.18" stopColor="#151922" />
            <stop offset="1" stopColor="#07090e" />
          </linearGradient>
          <linearGradient id="foil" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0" stopColor="#6b4c16" />
            <stop offset="0.25" stopColor="#d9b25a" />
            <stop offset="0.45" stopColor="#8a6421" />
            <stop offset="0.6" stopColor="#f0d48a" />
            <stop offset="0.8" stopColor="#7a571b" />
            <stop offset="1" stopColor="#c99d45" />
          </linearGradient>
          <radialGradient id="tyre" cx="0.3" cy="0.3" r="0.9">
            <stop offset="0" stopColor="#5d6472" />
            <stop offset="0.45" stopColor="#2b303a" />
            <stop offset="1" stopColor="#0b0d12" />
          </radialGradient>
          <pattern
            id="tread"
            width="26"
            height="26"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(28)"
          >
            <rect width="26" height="26" fill="url(#tyre)" />
            <rect width="6" height="26" fill="#0d1016" opacity="0.85" />
          </pattern>
        </defs>
        {/* wheels (sunlight from behind-left: bright rim on the left edge) */}
        {[
          { cx: 120, s: 1 },
          { cx: 1320, s: -1 },
        ].map(({ cx, s }) => (
          <g key={cx}>
            <circle cx={cx} cy="250" r="150" fill="url(#tread)" />
            <circle
              cx={cx}
              cy="250"
              r="150"
              fill="none"
              stroke="#9aa3b4"
              strokeOpacity="0.35"
              strokeWidth="3"
              strokeDasharray={s > 0 ? "160 800" : "0 470 160 800"}
            />
            <circle
              cx={cx}
              cy="250"
              r="62"
              fill="#14171f"
              stroke="#3a4150"
              strokeWidth="4"
            />
            <path
              d={`M${cx - s * 120} 112 Q ${cx} 70 ${cx + s * 150} 118 L ${cx + s * 175} 132 Q ${cx} 92 ${cx - s * 140} 126 Z`}
              fill="#1b1f29"
              stroke="#3c4454"
              strokeWidth="2"
            />
          </g>
        ))}
        {/* deck */}
        <path
          d="M250 170 L300 128 Q720 112 1140 128 L1190 170 Z"
          fill="url(#deck)"
        />
        <path
          d="M300 128 Q720 112 1140 128"
          fill="none"
          stroke="#aeb7c8"
          strokeOpacity="0.28"
          strokeWidth="2"
        />
        <path
          d="M520 170 L540 136 Q720 128 900 136 L920 170 Z"
          fill="url(#foil)"
          opacity="0.9"
        />
        <path
          d="M560 150 L610 141 L650 156 L700 140 L760 152 L820 139 L880 151"
          fill="none"
          stroke="#fff3c4"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <path
          d="M548 162 L600 155 L655 166 L720 152 L790 164 L860 154 L905 163"
          fill="none"
          stroke="#4a3410"
          strokeOpacity="0.5"
          strokeWidth="1.5"
        />
      </svg>
      {/* HUD */}
      <div className="absolute inset-3 sm:inset-5">
        {[
          "top-0 left-0 border-t border-l",
          "top-0 right-0 border-t border-r",
          "bottom-0 left-0 border-b border-l",
          "bottom-0 right-0 border-b border-r",
        ].map((c) => (
          <span key={c} className={`absolute h-6 w-6 border-white/25 ${c}`} />
        ))}
      </div>
      <div className="absolute right-6 bottom-[156px] left-6 flex justify-between gap-4 font-mono text-[10px] tracking-wider text-white/45 sm:bottom-[178px] sm:text-[11px]">
        <span>NAVCAM-L · 24 mm · f/8 · 1/500 s</span>
        <span ref={hudRef} className="hidden text-right sm:block">
          HDG 041° PITCH 0.0° ROLL 0.0° ODO 00040.0 m
        </span>
      </div>
    </>
  );
}
