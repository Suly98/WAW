/** GLSL for the stage. Picture coordinates run from the top left, like the pictures themselves. */
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;`;
export const QUAD = `${HEAD}
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

/** where a screen pixel falls on the picture, and what lies beyond its top and bottom edge on a tall screen */
const VIEW = `
uniform vec4 uView;   // left, top, width, height of the picture on screen, in pixels
uniform vec2 uRes; uniform vec3 uDusk; uniform float uSide; uniform vec3 uFade;   // uFade: how soon the dusk closes in above, below, and how far inside the picture it starts
vec2 toPic(){ return (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uView.xy) / uView.zw; }
vec2 reach(vec2 p){ if (p.y < 0.0) p.y = -p.y * 0.12; else if (p.y > 1.0) p.y = 1.0 - (p.y - 1.0) * 0.12; if (p.x < 0.0) p.x = -p.x; else if (p.x > 1.0) p.x = 2.0 - p.x; return clamp(p, 0.0005, 0.9995); }
vec3 beyond(vec3 c, vec2 q){ float up = smoothstep(0.0, uFade.x, -q.y), dn = smoothstep(-uFade.z, uFade.y, q.y - 1.0), sd = smoothstep(-0.03, 0.09, max(-q.x, q.x - 1.0)); return mix(mix(c, uDusk, max(up * 0.86, sd * step(0.00001, max(-q.x, q.x - 1.0) + 0.03) * uSide)), uDusk, dn); }`;

/** the tower between two photographs: every pixel travels along its own motion */
export const TURN = `${HEAD}
${VIEW}
uniform sampler2D uA0, uA1, uB0, uB1, uFlow; uniform float uT, uPeak, uMix; out vec4 o;
vec3 between(sampler2D a, sampler2D b, vec2 p, vec2 f){
  vec3 x = texture(a, clamp(p - f * uT, 0.0005, 0.9995)).rgb, y = texture(b, clamp(p + f * (1.0 - uT), 0.0005, 0.9995)).rgb;
  vec3 d = abs(x - y); float k = clamp((max(d.r, max(d.g, d.b)) - 0.1) * 4.0, 0.0, 1.0);
  return mix(x, y, mix(uT, 1.0 / (1.0 + exp(-(uT - 0.5) * 12.0)), k));
}
void main(){
  vec2 q = toPic(), p = reach(q); vec2 f = vec2(0.0);
  if (uPeak > 0.0) { float v = clamp(p.y, 0.004, 0.996) * 0.5; f = (vec2(texture(uFlow, vec2(p.x, v)).r, texture(uFlow, vec2(p.x, v + 0.5)).r) * 255.0 - 128.0) / 127.0 * uPeak; }
  vec3 c = between(uA0, uA1, p, f);
  if (uMix > 0.0) c = mix(c, between(uB0, uB1, p, f), uMix);
  o = vec4(beyond(c, q), 1.0);
}`;

export const FILM = `${HEAD}
${VIEW}
uniform sampler2D uA0; out vec4 o;
void main(){ vec2 q = toPic(); o = vec4(beyond(texture(uA0, reach(q)).rgb, q), 1.0); }`;

/** a photograph with depth: near things move more than far ones, so the camera can really move through it */
export const STILL = `${HEAD}
${VIEW}
uniform sampler2D uA0, uDepth; uniform float uDolly, uHasDepth; uniform vec2 uShift, uEye; out vec4 o;
void main(){
  vec2 q = toPic(), p = reach(q);
  if (uHasDepth > 0.5) { vec2 s = p; for (int i = 0; i < 7; i++) { float d = texture(uDepth, s).r; vec2 g = uEye + (p - uEye) / (1.0 + uDolly * d) - uShift * (d - 0.3); s = mix(s, clamp(g, 0.0005, 0.9995), 0.7); } p = s; }
  o = vec4(beyond(texture(uA0, p).rgb, q), 1.0);
}`;

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.3) * 0.28 + vnoise(p * 4.3 + 3.1) * 0.17; }
/** when the wind reaches this place: 0 first, 1 last */
float reachOf(vec2 uv, float asp, vec2 wind, float seed){ vec2 c = (uv - 0.5) * vec2(min(asp, 1.6), 1.0); float along = dot(c, normalize(wind)) / 1.5 + 0.5; return clamp(along * 0.62 + fbm(uv * vec2(asp, 1.0) * 2.6 + seed) * 0.62 - 0.12, 0.0, 1.0); }`;

/** the finished picture; during a change, the wind takes one scene away as sand and leaves the next */
export const OUT = `${HEAD}
${NOISE}
uniform sampler2D uA, uB; uniform vec2 uRes, uWind; uniform float uP, uTime, uSeed, uPx, uPlain, uVig; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c;
  if (uP <= 0.0) c = texture(uA, uv).rgb;
  else if (uPlain > 0.5) c = mix(texture(uA, uv).rgb, texture(uB, uv).rgb, uP);
  else {
    float asp = uRes.x / uRes.y, w = 0.26, e = clamp((uP * (1.0 + w) - reachOf(uv, asp, uWind, uSeed)) / w, 0.0, 1.0);
    vec2 at = gl_FragCoord.xy / uPx + uSeed * 31.0; float g = clamp((vnoise(at / 1.25) * 0.62 + vnoise(at / 2.9 + 11.0) * 0.38 - 0.5) * 1.55 + 0.5, 0.0, 1.0);
    float run = vnoise(vec2(dot(gl_FragCoord.xy, vec2(-uWind.y, uWind.x)) / (5.0 * uPx), dot(gl_FragCoord.xy, uWind) / (70.0 * uPx) - uTime * 6.0));
    vec3 b = texture(uB, uv).rgb;
    vec3 a = texture(uA, clamp(uv - uWind * e * e * (0.02 + 0.10 * run) , 0.001, 0.999)).rgb;
    float lit = dot(a, vec3(0.3, 0.55, 0.15)); vec3 sand = vec3(0.95, 0.72, 0.49) * (0.35 + lit * 0.9);
    a = mix(a, sand, smoothstep(0.0, 0.75, e) * 0.62);
    float gone = smoothstep(g * 0.8, g * 0.8 + 0.2, e * 1.05 + (run - 0.5) * 0.3 * e * (1.0 - e) * 4.0);
    float haze = e * (1.0 - e) * 4.0;
    b = mix(b, vec3(0.80, 0.58, 0.42) * (0.4 + dot(b, vec3(0.33)) * 0.8), (1.0 - e) * 0.5);
    c = mix(a, b, e <= 0.0 ? 0.0 : e >= 1.0 ? 1.0 : gone) + vec3(0.10, 0.06, 0.03) * haze * (run * 0.6);
  }
  vec2 v = uv - vec2(0.5, 0.54); c *= 1.0 - uVig * smoothstep(0.32, 1.0, length(v * vec2(1.05, 1.15)) * 1.25);
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 190.0;
  o = vec4(c, 1.0);
}`;

/** the grains themselves, each with the colour of the place it left */
export const GRAINS_V = `${HEAD}
${NOISE}
uniform sampler2D uA; uniform vec2 uRes, uWind; uniform float uP, uSeed, uPx, uCount, uSpan; out vec4 vC;
void main(){
  float id = float(gl_VertexID); vec2 h = vec2(hash(vec2(id * 0.137 + 1.7, uSeed + 3.1)), hash(vec2(uSeed + 9.7, id * 0.219 + 0.3))); vec2 r = vec2(hash(h * 91.7 + 2.0), hash(h * 57.1 + 5.0));
  float asp = uRes.x / uRes.y, at = (reachOf(h, asp, uWind, uSeed) + 0.06 + r.x * 0.16) / 1.26, age = (uP - at) * uSpan, life = 0.45 + r.y * 0.9, u = age / life;
  if (u <= 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); return; }
  float t = age; vec2 p = h + uWind * vec2(1.0 / max(asp, 0.8), 1.0) * (t * (0.10 + r.x * 0.22) + t * t * (0.16 + r.y * 0.42));
  p += vec2(sin(h.y * 40.0 + t * 5.0 + r.x * 6.0), cos(h.x * 34.0 + t * 4.0 + r.y * 6.0)) * 0.014 * t; p.y += t * t * 0.03 * (r.x - 0.2);
  vec3 c = textureLod(uA, h, 0.0).rgb; float l = dot(c, vec3(0.3, 0.55, 0.15));
  vC = vec4(mix(c * 1.12, vec3(1.0, 0.80, 0.58) * (0.4 + l * 0.85), 0.5), smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.55, 1.0, u)));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = uPx * mix(2.6, 0.9, r.y) * (1.0 + 0.5 * r.x);
}`;
export const GRAINS_F = `${HEAD}
in vec4 vC; out vec4 o; void main(){ vec2 d = gl_PointCoord - 0.5; float a = vC.a * smoothstep(0.5, 0.28, length(d)); o = vec4(vC.rgb * a, a); }`;
