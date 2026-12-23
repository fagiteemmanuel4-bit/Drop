"use client";

import { useEffect, useRef, useState } from "react";

const VERTEX = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

// A wobbling glass sphere. Its reflections are thin curved light bands that split into blue and amber.
const FRAGMENT = `
precision highp float;
uniform vec2 res; uniform float t; uniform vec2 ptr;

float wave(vec2 a){
  return sin(a.x*3.0 + t*0.9) * 0.45 + sin(a.y*4.0 - t*0.7 + 1.7) * 0.35 + sin((a.x+a.y)*5.0 + t*1.1) * 0.2;
}
float band(float x, float c, float w){ float d = (x-c)/w; return exp(-d*d); }

void main(){
  vec2 uv = (gl_FragCoord.xy*2.0 - res) / min(res.x, res.y);
  uv *= 1.16;
  float ang = atan(uv.y, uv.x);
  float radius = 1.0 + 0.028*sin(ang*3.0 + t*0.8) + 0.018*sin(ang*5.0 - t*1.15);
  vec2 q = uv / radius;
  float r = length(q);
  float px = 2.6 / min(res.x, res.y);
  float inside = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  float z = sqrt(max(0.0, 1.0 - r*r));

  vec2 w = vec2(wave(q*1.1 + ptr*0.6), wave(q.yx*1.2 - ptr*0.4 + 2.0));
  vec3 n = normalize(vec3(q + w*0.17*z, z + 0.12));

  float flow = n.y + 0.55*n.x*n.x + 0.22*w.x + ptr.y*0.12;
  vec3 col = vec3(0.022, 0.022, 0.028);
  // Dispersion: blue, white and amber offset slightly along the same fold
  float fold = band(n.x + n.y*0.5 + 0.25*w.y, -0.15, 0.75);
  col += vec3(0.36, 0.60, 1.00) * band(flow, -0.20, 0.13) * fold;
  col += vec3(0.90, 0.95, 1.00) * band(flow, -0.34, 0.07) * fold;
  col += vec3(1.00, 0.62, 0.30) * band(flow, -0.47, 0.11) * fold * 0.95;
  col += vec3(0.55, 0.57, 0.64) * band(flow, 0.52, 0.16) * 0.5;

  float fres = pow(1.0 - z, 3.0);
  vec3 rim = mix(vec3(1.0, 0.68, 0.42), vec3(0.62, 0.80, 1.0), smoothstep(-0.6, 0.7, q.y - q.x*0.4));
  col += rim * fres * 0.85;
  vec3 light = normalize(vec3(-0.5 + ptr.x*0.3, 0.65 + ptr.y*0.3, 0.6));
  float spec = max(dot(n, light), 0.0);
  col += vec3(1.0) * (pow(spec, 90.0) * 0.95 + pow(spec, 8.0) * 0.13);

  float halo = exp(-max(r - 1.0, 0.0) * 14.0) * 0.16 * (1.0 - inside) * (1.0 - smoothstep(1.0, 1.15, length(uv)));
  vec3 outc = col*inside + rim*halo;
  gl_FragColor = vec4(outc, max(inside, halo));
}`;

export default function LiquidOrb() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl", { premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return setFallback(true);

    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return setFallback(true);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, "res");
    const uT = gl.getUniformLocation(program, "t");
    const uPtr = gl.getUniformLocation(program, "ptr");

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const target = [0, 0];
    const ptr = [0, 0];
    let frame = 0;
    let visible = true;
    let time = 4;
    let last = 0;

    const draw = () => {
      gl.uniform2f(uRes, el.width, el.height);
      gl.uniform1f(uT, time);
      gl.uniform2f(uPtr, ptr[0], ptr[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      time += last ? Math.min(now - last, 50) / 1000 : 0;
      last = now;
      ptr[0] += (target[0] - ptr[0]) * 0.04;
      ptr[1] += (target[1] - ptr[1]) * 0.04;
      draw();
      frame = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !still.matches) frame = requestAnimationFrame(loop);
      else draw();
    };
    const resize = new ResizeObserver(() => {
      const size = Math.round(el.clientWidth * Math.min(window.devicePixelRatio, 1.75));
      el.width = el.height = size;
      gl.viewport(0, 0, size, size);
      draw();
    });
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
    const move = (e: PointerEvent) => {
      target[0] = (e.clientX / window.innerWidth) * 2 - 1;
      target[1] = 1 - (e.clientY / window.innerHeight) * 2;
    };
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); setFallback(true); };

    resize.observe(el);
    seen.observe(el);
    still.addEventListener("change", sync);
    window.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("webglcontextlost", lost);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      still.removeEventListener("change", sync);
      window.removeEventListener("pointermove", move);
      el.removeEventListener("webglcontextlost", lost);
    };
  }, []);

  return (
    <div aria-hidden className="relative aspect-square w-full">
      {fallback && <div className="mini-orb absolute inset-[7%]" />}
      <canvas ref={canvas} className={`size-full ${fallback ? "hidden" : ""}`} />
    </div>
  );
}
