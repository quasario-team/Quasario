/*!
 * UImaxxing™ — © 2026 Yogi Suria. All rights reserved.
 * Free to use, modify and ship in your own products, commercial ones
 * included. Not for republication as a component library, and not as
 * machine-learning training data. See LICENSE.
 * @author Yogi Suria <yogi@jumper.xyz>
 * @license SEE LICENSE IN LICENSE
 * @preserve
 * provenance-mark: uim1-1ea983e5.58b08b0e
 */
const VERT = `
attribute vec2 pos;
void main() { gl_Position = vec4(pos, 0.0, 1.0); }
`;
const NOISE = `
/* A square, written out: pow() of a negative number is undefined, and
   some phone GPUs answer it with nonsense where others answer x*x. */
float sq(float x) { return x * x; }
/* A colour turned round the wheel by an angle, its lightness left alone. */
vec3 hueTurn(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a), sa = sin(a);
  return c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca);
}
/* Small multipliers only: a hash that multiplies a pixel position by
   hundreds runs out of float on a phone and comes back as stripes and
   checks instead of noise. */
float hash1(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec2 p) {
  /* The remainder is taken from the same floor, so the two can never
     disagree at a cell's edge and leave a seam there. */
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x),
             mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x), f.y);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(hash3(i), hash3(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
float fbm2(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
float fbm3(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * vnoise3(p); p = p * 2.02 + 11.3; a *= 0.5; }
  return s;
}
float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;
const STAGE = `
precision highp float;
uniform vec2 res;
uniform float dpr, time;
uniform vec2 center;
uniform float radius;
uniform mat3 rot;
uniform vec2 look, touchAt;
uniform float open, eyes, press, lift, flood;
uniform vec3 mood;
uniform float zoom, bulge, wall, vapour, halo;
uniform vec2 scroll, smear, wallAt;
uniform vec3 cViolet, cPeach, cBlue, cIndigo, cBg;
uniform sampler2D tex, wire;
uniform float others;
uniform vec2 cardAt;
/* What the panel can set: the sphere's hue and the aura's, in radians;
   how much colour the sphere holds; the size of its pattern; how fast it
   drifts; how much its dots show. */
uniform float orbHue, orbColour, orbScale, orbFlow, orbDots, orbWhite, orbGloss, orbSharp, orbRim, orbGlow;
${NOISE}

const float ASPECT = 0.5944;

/* The nebula's colours, off the four accents. */
vec3 pink() { return mix(cViolet, cPeach, 0.5) * vec3(1.12, 0.74, 1.0); }
vec3 ember() { return cPeach * vec3(1.0, 0.52, 0.5); }
vec3 lilac() { return mix(cViolet, vec3(1.0), 0.62); }

/* One soft cloud of colour on the orb, about a point that drifts. */
float cloud(vec3 p, vec3 at, float k) {
  vec3 d = p - normalize(at);
  return exp(-dot(d, d) * k);
}

/* The pearl, in greens: a fresh green, a teal, a lime running to yellow,
   a pale mint, and white between them. */
const vec3 P_GREEN = vec3(0.42, 0.9, 0.58);
const vec3 P_TEAL = vec3(0.36, 0.82, 0.76);
const vec3 P_ORANGE = vec3(0.98, 0.66, 0.26);
const vec3 P_YELLOW = vec3(1.0, 0.95, 0.55);
const vec3 P_LIME = vec3(0.8, 0.96, 0.5);
/* A light step that stays in the family of the teal and the green, so a
   turn of the wheel never lands part of the sphere in another colour. */
const vec3 P_SKY = vec3(0.56, 0.9, 0.8);
const vec3 P_MINT = vec3(0.86, 0.99, 0.9);
const vec3 P_WHITE = vec3(0.985, 1.0, 0.99);

/* The aura a touch lets out, and the one the orb leaves as: the violet
   pearl \u2014 magenta, a blue violet, a little cyan. */
const vec3 A_MAGENTA = vec3(0.95, 0.62, 0.97);
const vec3 A_VIOLET = vec3(0.7, 0.66, 0.99);
const vec3 A_CYAN = vec3(0.68, 0.92, 0.99);
/* A stronger cyan, for the touch. */
const vec3 T_CYAN = vec3(0.45, 0.88, 1.0);

/* The sphere's colours as the panel has them set. The auras take the
   same ones, so the two can never drift apart in hue. */
vec3 orbTone(vec3 c) {
  c = hueTurn(c, orbHue);
  return clamp(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, orbColour), 0.0, 1.0);
}

/* One step of the ramp: mostly flat, with a short firm turn between. */
vec3 turn(vec3 a, vec3 b, float x) { return mix(a, b, smoothstep(0.0, 1.0, x)); }

/* The nebula: a field folded through itself, read off a ramp of those
   colours in firm steps, so it runs in streaks and tongues with an edge to
   them, not a blur. A second field opens white gaps in it. */
vec3 nebula(vec3 p, float r, float stir) {
  float now = time * orbFlow;
  float t = now * 0.07;
  p *= orbScale;
  /* Stirred, it folds harder and runs. */
  if (stir > 0.002) p += (vec3(vnoise3(p * 1.6 + now * 0.5), vnoise3(p * 1.6 + 4.1 - now * 0.4), vnoise3(p * 1.6 + 8.3)) - 0.5) * 0.5 * stir;
  vec3 w = p * 0.6 + vec3(0.0, t, 0.0);
  vec3 fold = vec3(vnoise3(w), vnoise3(w + 5.2), vnoise3(w + 9.1)) - 0.5;
  float f = fbm3(p * vec3(0.3, 0.55, 0.3) + fold * (0.9 + 0.8 * stir) + vec3(t, 0.0, -t));
  /* The gaps are broad and soft: two layers of the field carry them. */
  vec3 gp = p * vec3(0.36, 0.6, 0.36) - fold * 1.0 + 3.7 + vec3(0.0, -t, t);
  float g = (vnoise3(gp) * 0.5 + vnoise3(gp * 2.02 + 11.3) * 0.25) / 0.857;
  float x = clamp((f - 0.3) / 0.4, 0.0, 0.999) * 6.0;
  float k = fract(x);
  vec3 c;
  /* The pale step of the ramp: a mint, only as near white as it is let. */
  vec3 pale = mix(P_MINT * vec3(0.84, 0.93, 0.9), P_WHITE, clamp(orbWhite * 0.2, 0.0, 1.0));
  if (x < 1.0) c = turn(pale, P_TEAL, k);
  else if (x < 2.0) c = turn(P_TEAL, P_GREEN, k);
  else if (x < 3.0) c = turn(P_GREEN, P_MINT, k);
  else if (x < 4.0) c = turn(P_MINT, pale, k);
  else if (x < 5.0) c = turn(pale, P_SKY, k);
  else c = turn(P_SKY, P_TEAL, k);
  c = mix(c, mix(pale, P_WHITE, 0.35), clamp(smoothstep(0.46, 0.8, g) * 0.6 * orbWhite, 0.0, 1.0) * (1.0 - 0.7 * stir));
  c = orbTone(c);
  /* And it takes one even glow of colour, the same everywhere it reaches. */
  c = mix(c, orbTone(mix(mix(P_TEAL, P_GREEN, 0.5 + 0.5 * sin(f * 9.0 + time * 0.6)), P_SKY, 0.4)), stir * 0.32);
  /* Milk white at the limb on the light page; on the dark one the colour
     runs clean to the edge. */
  c = mix(c, P_WHITE, pow(r, 8.0) * clamp(0.28 * orbWhite, 0.0, 1.0) * step(0.5, cBg.g));
  return c;
}

/* One card of the wall: a dark slab with a lit edge and the shadow of
   something on it. */
vec4 slab(vec2 uv, vec2 id, float card) {
  vec2 p = (uv - 0.5) * vec2(ASPECT, 1.0);
  /* One screen pixel, in the card's own units: lines are drawn a pixel
     wide however large the card has grown, never a soft band. */
  float px = ASPECT * zoom / (0.7 * radius * dpr);
  float hair = px * 0.75;
  float d = sdBox(p, vec2(ASPECT, 1.0) * 0.5, 0.02);
  float m = smoothstep(px, -px, d);
  /* Drawn like a wireframe: a flat card with its parts in hairline, no
     colour and no shading of its own. Pale with grey line on the light
     page, dark with paler line on the dark one. */
  float day = step(0.5, cBg.g);
  vec3 ink = mix(vec3(0.2), vec3(0.855, 0.86, 0.865), day);
  /* The face is the page's own tone, a breath lifted. */
  vec3 c = cBg + mix(0.022, 0.012, day);
  /* The picture window, the mark in it and the lines of type under it
     are not worked out here: they were drawn once, four cards to a sheet,
     and are read off it. Small and far the sheet thins its lines to
     nothing, so they are lifted back by as much as it has shrunk. */
  float kind = floor(hash1(id + 5.3) * 3.999);
  vec2 sheet = (clamp(uv, 0.004, 0.996) + vec2(mod(kind, 2.0), floor(kind * 0.5))) * 0.5;
  float line = texture2D(wire, sheet).r * clamp(1024.0 * px * 0.5, 1.0, 7.0);
  c = mix(c, ink, clamp(line, 0.0, 1.0));
  /* And a hairline round the edge, just inside it. */
  c = mix(c, ink, exp(-sq((d + px * 1.5) / hair)));
  return vec4(c, m);
}

vec4 cells(vec2 g, vec2 at) {
  float w = 0.70 / zoom;
  vec2 pitch = vec2(w * 1.14, w / ASPECT * 1.08);
  vec2 c = g / pitch + at;
  /* Every other column sits half a card down, while there are many. */
  float stagger = smoothstep(2.0, 3.2, zoom) * 0.5;
  float col = floor(c.x + 0.5);
  c.y += stagger * mod(col, 2.0);
  vec2 id = floor(c + 0.5);
  vec2 f = c - id;
  vec2 uv = f * pitch / vec2(w, w / ASPECT) + 0.5;
  /* The one it stops on is a wireframe like the rest; the rest go a
     little before it does. */
  float win = step(abs(id.x - cardAt.x) + abs(id.y - cardAt.y), 0.5);
  vec4 s = slab(uv, id, win);
  s.a *= mix(others, 1.0, win);
  return s;
}

void main() {
  vec2 fc = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / dpr;
  vec2 q = (fc - center) / radius;
  float r = length(q);
  /* Two throws make the grain triangular, which hides the steps between
     one shade and the next without showing as noise itself. */
  float grain = (hash1(gl_FragCoord.xy + fract(time) * 61.0) + hash1(gl_FragCoord.yx + fract(time) * 37.0 + 19.0) - 1.0) / 255.0 * 2.0;

  /* The page's own ground, and the orb's soft shadow on it. */
  vec3 bg = cBg;
  bg -= exp(-(q.x * q.x * 1.6 + sq(q.y - 1.06) * 46.0)) * 0.07 * (1.0 - vapour);

  /* How far inside the sphere's edge this pixel is. */
  float body = r - 1.0;

  /* A little of the sphere's own light on the page round it: close to
     the edge and gone a short way out, and gone with the sphere. */
  float glowAmt = exp(-max(body, 0.0) * 7.0) * 0.22 * orbGlow * (1.0 - vapour) * (1.0 - lift);
  bg = mix(bg, orbTone(mix(P_GREEN, P_TEAL, 0.5 + 0.5 * sin(atan(q.y, q.x) * 2.0 + time * 0.3))), clamp(glowAmt, 0.0, 0.8));

  /* The aura a press lets out does not stop at the sphere: it runs on
     across the page as one broad swell of the sphere's own colour, with
     no edge to it anywhere, lighter ahead and deeper behind. */
  if (flood > 0.003) {
    float d0 = length(q - touchAt);
    float gate = smoothstep(0.0, 0.1, flood) * (1.0 - smoothstep(0.6, 1.0, flood));
    float wv = vnoise(q * 0.8 + vec2(0.0, time * 0.25));
    float x0 = d0 - (flood * 3.4 - 0.5) + (wv - 0.5) * 0.16;
    float swell = exp(-sq(x0 / 0.62));
    vec3 ac = orbTone(mix(P_GREEN, mix(P_TEAL, P_SKY, 0.5), smoothstep(-0.6, 0.6, x0)));
    bg = mix(bg, ac, swell * 0.55 * smoothstep(3.6, 1.2, d0) * gate);
  }

  vec3 col = bg;
  if (body < 0.0) {
    /* One sphere, and everything on it is a layer of its own surface. */
    vec3 no = vec3(q.x, -q.y, sqrt(1.0 - r * r));
    /* How much of the sphere's own surface still shows here. Once the aura
       has lifted off the middle most of the screen shows none of it, and
       there none of it is worked out: the nebula is the dearest thing in
       the picture and would be drawn only to be covered. */
    float show = mix(1.0, 0.93 * pow(smoothstep(0.5, 1.0, length(q - wallAt * 0.6)), 1.5), lift);
    vec3 aura = cBg;
    if (show > 0.004) {
    /* A press lets an aura out from under the finger: a front that runs
       out across the orb, bending what it passes, and leaves it stirred
       and glowing evenly behind. */
    vec2 fromT = q - touchAt;
    float dT = length(fromT);
    float front = flood * 3.2 - 0.3;
    /* It passes: the stir and its colour ride just behind the front and
       go with it, leaving the sphere as it was. */
    float pass = smoothstep(0.0, 0.08, flood) * (1.0 - smoothstep(0.75, 1.0, flood));
    float stir = exp(-sq((dT - front + 0.2) / 0.3)) * pass;
    float lip = exp(-sq((dT - front) / 0.17)) * pass;
    /* The bend grows with the ring: at the finger itself, where the ring
       is no wider than its own push, it would fold the surface over. */
    vec2 qd = q - fromT / max(dT, 0.001) * lip * 0.09 * smoothstep(0.12, 0.5, dT);
    float rc = min(length(qd), 0.999);
    qd = qd / max(length(qd), 0.0001) * rc;
    vec3 n = vec3(qd.x, -qd.y, sqrt(1.0 - rc * rc));
    vec3 p = n * rot;
    aura = nebula(p, rc, stir);
    aura += P_WHITE * lip * 0.22;
    /* Soft form: a little shade underneath, a broad sheen up top. */
    aura *= 0.93 + 0.07 * n.z + 0.05 * n.y;
    vec3 L = normalize(vec3(touchAt.x * 0.7 - 0.35, -touchAt.y * 0.7 + 0.55, 0.8));
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));

    /* A fine grid of dots pressed into the surface, turning with it: each
       is a small dome, so it takes the light on one side and loses it on
       the other, and the lit side shifts hue with the angle. */
    vec3 ap = abs(p);
    vec2 duv = ap.z >= max(ap.x, ap.y) ? p.xy / ap.z : (ap.x >= ap.y ? p.yz / ap.x : p.xz / ap.y);
    vec2 df = fract(duv * 46.0) - 0.5;
    /* Their edge is as soft as one drawn pixel, however few of those there
       are: a dot finer than the pixels it lands on would otherwise crawl
       and stair-step as the surface moves under it. */
    float cellPx = radius * dpr / 46.0 * max(n.z, 0.3);
    float soft = clamp(1.1 / cellPx, 0.04, 0.2);
    float dm = smoothstep(0.13 + soft, 0.13 - soft, length(df)) * smoothstep(1.0, 0.7, rc) * smoothstep(2.5, 5.0, cellPx);
    vec3 nd = normalize(n + vec3(df.x, -df.y, 0.0) * 1.8);
    float dl = dot(nd, L) - dot(n, L);
    float ds = pow(max(dot(nd, H), 0.0), 20.0);
    vec3 irid = 0.5 + 0.5 * cos(6.2832 * (dot(n, L) * 1.3 + p.x * 0.4 + vec3(0.0, 0.33, 0.67)));

    /* The face, on the orb's own surface so it rolls with it. */
    if (eyes > 0.003 && p.z > 0.0) {
      vec2 e = p.xy - look * vec2(0.17, 0.1);
      vec2 ee = vec2(abs(e.x) - 0.2, e.y - 0.24);
      float face = smoothstep(0.1, 0.5, p.z) * eyes;
      vec3 line = orbTone(mix(P_TEAL, P_GREEN, 0.4) * 0.92);
      /* The eye at rest: one soft pill. */
      float hh = 0.115 * max(open, 0.07);
      float d = sdBox(ee, vec2(0.068, hh), min(0.068, hh));
      /* Cross: the top cut on a slant, low toward the middle of the face. */
      d = mix(d, max(d, (ee.y - 0.05 - ee.x * 0.8) * 0.78), mood.y);
      /* Happy: shut in a smile, an arc and nothing under it. */
      float arc = max(abs(length(ee - vec2(0.0, -0.045)) - 0.075) - 0.02, -(ee.y + 0.035));
      d = mix(d, arc, mood.x);
      /* Dizzy: a cross for each. */
      vec2 xr = vec2(ee.x + ee.y, ee.x - ee.y) * 0.7071;
      float xx = min(sdBox(xr, vec2(0.095, 0.021), 0.021), sdBox(xr.yx, vec2(0.095, 0.021), 0.021));
      d = mix(d, xx, mood.z);
      /* Bright and nearly white, with a line of the nebula's colour round
         them so they read. */
      float ef = vnoise3(p * 5.0 + vec3(0.0, time * 0.35, 0.0)) * 0.5 + (ee.y / 0.115 * 0.5 + 0.5) * 0.6;
      vec3 ink = orbTone(mix(mix(P_WHITE, P_TEAL, 0.16), mix(P_WHITE, P_GREEN, 0.18), smoothstep(0.25, 0.75, ef))) * 0.94;
      ink = mix(ink, P_WHITE, smoothstep(-0.02, -0.07, d) * 0.7);
      aura = mix(aura, line, exp(-sq(d / 0.02)) * face * 0.75);
      aura = mix(aura, ink, smoothstep(0.012, -0.012, d) * face);
      /* The mouth: nothing until it is pressed, then an o of awe, drawn
         the way the eyes are. */
      vec2 mo = (e - vec2(0.0, 0.035)) / vec2(0.03 + 0.03 * press, 0.012 + 0.06 * press);
      float md = (length(mo) - 1.0) * 0.045;
      float mouth = smoothstep(0.1, 0.5, press) * face;
      aura = mix(aura, line, exp(-sq(md / 0.016)) * mouth * 0.75);
      aura = mix(aura, orbTone(mix(P_WHITE, P_GREEN, 0.1)), smoothstep(0.008, -0.008, md) * mouth);
    }

    /* The dots go on last, over the face too: it is under the same skin. */
    aura += dm * orbDots * (dl * 0.12 + ds * mix(vec3(1.0), irid, 0.6) * 0.2 - 0.006);
    /* A coat of glass over all of it. Under it the colour sits a little
       deeper; on it, a window's worth of light: a crescent that follows the
       upper rim and fades out along its length, a broad soft sheen below
       that, and the rim itself catching light all the way round. */
    aura = mix(aura, aura * aura, 0.16 * min(orbGloss, 1.5));
    vec2 toL = normalize(vec2(L.x * 0.6, -1.0));
    float coatEdge = mix(0.07, 0.006, orbSharp);
    float coatOut = length(qd) - 0.94;
    float coatIn = length(qd - toL * -0.11) - 0.9;
    float coatAlong = smoothstep(0.35, 0.95, dot(normalize(qd + 0.0001), toL));
    float crescent = smoothstep(coatEdge, -coatEdge, coatOut) * smoothstep(-coatEdge, coatEdge, coatIn) * coatAlong;
    float coatSheen = pow(max(dot(n, normalize(vec3(L.x * 0.8, 0.6, 0.72))), 0.0), mix(5.0, 16.0, orbSharp)) * 0.22;
    float rimLight = pow(1.0 - n.z, 3.0) * 0.17 * orbRim;
    aura = mix(aura, vec3(0.96, 0.98, 1.0), clamp((crescent * 0.45 + coatSheen * 0.8) * orbGloss + rimLight, 0.0, 0.7));

    /* No hard highlight: the limb just goes softly to white, a little more
       on the side the finger is. */
    {
      vec2 dir = normalize(vec2(-0.45, -0.9) + touchAt * 0.35);
      float side = 0.5 + 0.5 * dot(normalize(q + 0.0001), dir);
      aura = mix(aura, P_WHITE, pow(r, 7.0) * (0.25 + 0.3 * side) * step(0.5, cBg.g));
    }
    }

    /* The inside: dark glass, and the wall of cards on it. */
    /* The ground the cards lie on is the page itself: nothing darker
       behind them to read as a shadow. */
    vec3 inner = cBg;
    if (wall > 0.003) {
      vec2 g = (q - wallAt) / pow(max(no.z, 0.12), bulge);
      vec4 acc = vec4(0.0);
      for (int i = 0; i < 5; i++) {
        float k = (float(i) + hash1(gl_FragCoord.xy + float(i)) - 2.5) / 5.0;
        vec4 s = cells(g, scroll + smear * k);
        acc += vec4(s.rgb * s.a, s.a);
      }
      acc /= 5.0;
      /* Cards over the pale glass, shaded a little toward the limb. */
      inner = mix(inner, acc.rgb / max(acc.a, 0.001), acc.a * wall);
    }

    col = mix(inner, aura, show);
    /* The glass itself: a thin bright limb once the aura has thinned. */
    col += P_WHITE * pow(r, 9.0) * 0.3 * lift * step(0.5, cBg.g);

    /* Going: eaten through by noise, in patches, all over at once. */
    float nz = vapour > 0.003 ? fbm2(q * 2.6 + vec2(0.0, time * 0.3)) : 0.0;
    float gone = smoothstep(-0.1, 0.1, vapour * 2.3 - 0.12 - nz * 1.25);
    float edge = smoothstep(0.0, -2.5 / radius, body);
    col = mix(bg, col, edge * (1.0 - gone));
  }
  gl_FragColor = vec4(col + grain, 1.0);
}
`;
const CARD_VERT = `
attribute vec2 pos;
uniform vec2 res, at;
uniform float half_, dpr;
uniform vec2 tilt;
uniform float zoff;
varying vec2 vuv;
void main() {
  float hh = half_ / 0.5944;
  /* A slice of the card's thickness, this far behind its face. */
  vec3 p = vec3(pos.x * half_, pos.y * hh, -zoff);
  float cx = cos(tilt.x), sx = sin(tilt.x), cy = cos(tilt.y), sy = sin(tilt.y);
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  float w = 1.0 - p.z / (hh * 4.2);
  vec2 s = at + vec2(p.x, -p.y) / w;
  vec2 c = s / (res / dpr) * 2.0 - 1.0;
  vuv = vec2(pos.x * 0.5 + 0.5, 0.5 - pos.y * 0.5);
  gl_Position = vec4(c.x * w, -c.y * w, 0.0, w);
}
`;
const CARD = `
precision highp float;
uniform sampler2D tex;
uniform vec2 tilt, texel;
uniform float time, cardIn, lit, side;
uniform vec3 cViolet, cPeach, cBlue;
varying vec2 vuv;
${NOISE}

float lum(vec2 p) { return dot(texture2D(tex, p).rgb, vec3(0.3, 0.6, 0.1)); }

void main() {
  vec2 uv = vuv;
  vec2 p = (uv - 0.5) * vec2(0.5944, 1.0);
  float d = sdBox(p, vec2(0.5944, 1.0) * 0.5, 0.03);
  float mask = smoothstep(0.004, -0.004, d);
  if (mask < 0.002) discard;
  /* It shows from the middle outward, over the wireframe that held its
     place. */
  float shown = smoothstep(0.0, 0.35, lit * 1.35 - length((uv - 0.5) * vec2(0.5944, 1.0)) * 1.1 - vnoise(uv * 5.0) * 0.12);

  /* A slice behind the face: the card's side. It takes the colour of the
     picture's own edge beside it, so face and side read as one piece, under
     a polished skin: ridges running the length of the side, a bright lip
     where it meets the face, and a glint that slides as the card tips. */
  if (side > 0.0) {
    vec3 rim = texture2D(tex, uv).rgb;
    float ridge = 0.5 + 0.5 * cos(side * 6.2832 * 3.0);
    float run = dot(uv - 0.5, vec2(0.7, 0.7)) * 5.0 + tilt.y * 6.0 - tilt.x * 5.0;
    float glint = pow(0.5 + 0.5 * sin(run), 6.0);
    vec3 sky = 0.5 + 0.5 * cos(6.2832 * (run * 0.16 + vec3(0.0, 0.33, 0.67)));
    vec3 ec = mix(rim, vec3(0.8, 0.82, 0.87), 0.42) * (0.5 + 0.6 * ridge) * mix(1.05, 0.62, side);
    ec += mix(vec3(1.0), sky, 0.35) * glint * (0.25 + 0.5 * ridge);
    ec += vec3(1.0) * smoothstep(0.14, 0.0, side) * 0.3;
    float ea = mask * cardIn * shown;
    gl_FragColor = vec4(ec * ea, ea);
    return;
  }

  vec3 base = texture2D(tex, uv).rgb;
  float l = dot(base, vec3(0.3, 0.6, 0.1));
  /* Relief, off the picture's own light and dark. */
  vec2 e = texel * 2.0;
  float dx = lum(uv + vec2(e.x, 0.0)) - lum(uv - vec2(e.x, 0.0));
  float dy = lum(uv + vec2(0.0, e.y)) - lum(uv - vec2(0.0, e.y));
  vec3 n = normalize(vec3(-dx * 1.1, dy * 1.1, 1.0));
  vec3 L = normalize(vec3(tilt.y * 1.8 - 0.25, tilt.x * 1.8 + 0.35, 1.0));
  float relief = dot(n, L) - L.z;

  /* Where the foil is: the card inside the case most of all. */
  float inner = smoothstep(0.01, -0.01, sdBox(uv - vec2(0.5, 0.62), vec2(0.395, 0.325), 0.03));
  float foil = mix(0.55, 1.0, inner) * (0.45 + 0.55 * smoothstep(0.08, 0.7, l));

  /* The rainbow slides across as the card tips. */
  float phase = dot(uv - 0.5, vec2(0.9, 0.62)) * 0.85 + (n.x + n.y) * 0.3 + tilt.y * 3.4 - tilt.x * 2.8;
  vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (phase + vec3(0.0, 0.33, 0.67)));
  vec3 holo = mix(rainbow, cViolet * 1.15, 0.16);
  float band = pow(0.5 + 0.5 * sin(phase * 4.0 + l * 2.5), 1.3);
  /* Hardly there face-on; the more it tips, the more of it shows. */
  float swing = min(0.22 + 3.2 * length(tilt), 1.5);
  vec3 col = base * (0.94 + relief * 0.55);
  vec3 sheen = holo * (0.45 + 0.55 * band) * foil * 0.62 * swing;
  col = 1.0 - (1.0 - col) * (1.0 - sheen);
  /* And some of it as light of its own, so the colour stays colour. */
  col += (rainbow - 0.5) * band * foil * swing * 0.3;

  /* Stars in the foil, each catching at its own angle. */
  vec2 sg = uv * vec2(34.0, 57.0);
  vec2 sid = floor(sg);
  float sh = hash1(sid);
  vec2 sf = fract(sg) - 0.5 - (vec2(hash1(sid + 1.3), hash1(sid + 2.9)) - 0.5) * 0.5;
  float sd = length(sf);
  float star = exp(-sd * sd * 110.0) + exp(-abs(sf.x) * 26.0 - abs(sf.y) * 5.0) * 0.5 + exp(-abs(sf.y) * 26.0 - abs(sf.x) * 5.0) * 0.5;
  float twinkle = pow(max(sin(sh * 60.0 + phase * 16.0 + time * 0.6), 0.0), 9.0) * step(0.5, sh);
  col += mix(vec3(1.0), rainbow, 0.5) * star * twinkle * foil * 1.5;

  /* The clear coat: a tight glare and a wide, rough one. */
  float g = dot(uv - 0.5, vec2(0.78, 0.62)) - (tilt.y * 1.5 - tilt.x * 1.2) - 0.12;
  float rough = vnoise(uv * vec2(260.0, 440.0));
  col += vec3(1.0) * (exp(-g * g / 0.0016) * 0.2 + exp(-g * g / 0.03) * (0.09 + 0.06 * rough));
  col += pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 60.0) * 0.12;
  /* The case's edge. */
  col += mix(cViolet, vec3(1.0), 0.6) * exp(-abs(d) * 220.0) * 0.35;

  float a = mask * cardIn * shown;
  gl_FragColor = vec4(col * a, a);
}
`;
const POST = `
precision highp float;
uniform sampler2D scene;
uniform vec2 res, burstAt;
uniform float dpr, burst, time, orbHue;
${NOISE}
void main() {
  vec2 fc = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / dpr;
  float W = res.x / dpr;
  vec2 bq = (fc - burstAt) / W;
  float bd = length(bq);
  vec2 dir = bq / max(bd, 0.001);
  float wv = fbm2(bq * 1.1 + vec2(0.0, time * 0.25));
  /* It leaves the card quickly and eases off as it goes. */
  float out_ = 1.0 - pow(1.0 - burst, 1.8);
  /* Across the ring: 0 at its crest, 1 a ring's width outside it. */
  float x = (bd - out_ * 3.1 + (wv - 0.5) * 0.08) / 0.64;
  float on = smoothstep(0.0, 0.16, burst) * (1.0 - smoothstep(0.6, 1.0, burst));
  float crest = exp(-x * x);
  /* One swell, and everything under it is carried outward: the picture is
     read from nearer the middle, never from further out. */
  float bend = -crest * 0.11 * W * on * smoothstep(0.0, 0.22, bd);
  vec2 at = gl_FragCoord.xy;
  vec2 push = vec2(dir.x, -dir.y) * bend * dpr;
  vec3 col = vec3(
    texture2D(scene, (at + push * 1.1) / res).r,
    texture2D(scene, (at + push) / res).g,
    texture2D(scene, (at + push * 0.9) / res).b);
  /* The sphere's own teal, green and pale step, turned as it is turned. */
  vec3 tint = clamp(hueTurn(mix(mix(vec3(0.56, 0.9, 0.86), vec3(0.6, 0.95, 0.72), wv), vec3(0.8, 0.97, 0.9), smoothstep(0.35, 0.75, 1.0 - wv)), orbHue), 0.0, 1.0);
  col = mix(col, tint, crest * 0.26 * on);
  /* The light caught on its leading edge. */
  col += vec3(1.0) * exp(-sq((x - 0.9) / 0.3)) * 0.08 * on;
  col += (hash1(gl_FragCoord.xy + fract(time) * 53.0) + hash1(gl_FragCoord.yx + fract(time) * 29.0 + 7.0) - 1.0) / 255.0 * 2.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
    throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}
function program(gl, vert, frag) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vert));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, "pos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(p) ?? "link");
  const at = /* @__PURE__ */ new Map();
  return {
    p,
    u: (name) => {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
      return at.get(name);
    }
  };
}
const TUNE = {
  orbHue: 55,
  colour: 1.6,
  scale: 1.1,
  flow: 2.8,
  dots: 3,
  white: 0.4,
  gloss: 1.1,
  sharp: 0.7,
  rim: 3,
  glow: 3
};
function createGachaGl(canvas, cardSrc, density = 1.5, palette = {}) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: true,
    premultipliedAlpha: true
  });
  if (!gl) return null;
  const stage = program(gl, VERT, STAGE);
  const card = program(gl, CARD_VERT, CARD);
  const post = program(gl, VERT, POST);
  const scene = gl.createTexture();
  const fbo = gl.createFramebuffer();
  let sceneW = 0, sceneH = 0;
  const sizeScene = () => {
    if (sceneW === canvas.width && sceneH === canvas.height) return;
    sceneW = canvas.width;
    sceneH = canvas.height;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      sceneW,
      sceneH,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      scene,
      0
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
  };
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([8, 8, 10, 255])
  );
  let texel = [1 / 800, 1 / 1346];
  const img = new Image();
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    texel = [1 / img.naturalWidth, 1 / img.naturalHeight];
  };
  if (cardSrc) img.src = cardSrc;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const wire = gl.createTexture();
  {
    const sheet = document.createElement("canvas");
    sheet.width = 1024;
    sheet.height = 2048;
    const c = sheet.getContext("2d");
    c.fillStyle = "black";
    c.fillRect(0, 0, 1024, 2048);
    c.strokeStyle = "white";
    c.lineJoin = "round";
    c.lineCap = "butt";
    const ASPECT = 0.5944;
    const ROWS = [
      [0.74, 0.58, 0.8],
      [0.62, 0.79, 0.55],
      [0.8, 0.66, 0.7],
      [0.56, 0.76, 0.63]
    ];
    for (let k = 0; k < 4; k++) {
      c.save();
      c.setTransform(
        512 / ASPECT,
        0,
        0,
        1024,
        k % 2 * 512 + 256,
        Math.floor(k / 2) * 1024 + 512
      );
      c.lineWidth = 2.6 / 1024;
      c.beginPath();
      c.roundRect(-0.235, -0.13 - 0.2, 0.47, 0.4, 0.01);
      c.stroke();
      c.translate(0, -0.13);
      c.beginPath();
      if (k === 0) c.arc(0, 0, 0.105, 0, Math.PI * 2);
      else if (k === 1) {
        c.moveTo(0, -0.12);
        c.lineTo(0.12, 0);
        c.lineTo(0, 0.12);
        c.lineTo(-0.12, 0);
        c.closePath();
      } else if (k === 2) {
        for (let i = 0; i <= 120; i++) {
          const a = i / 120 * Math.PI * 2, r = 0.085 + 0.04 * Math.cos(a * 5);
          c.lineTo(Math.sin(a) * r, Math.cos(a) * r);
        }
        c.closePath();
      } else {
        const bite = [0.05, -0.03], R = 0.115, r = 0.075;
        const d = Math.hypot(bite[0], bite[1]), at = Math.atan2(bite[1], bite[0]);
        const big = Math.acos((R * R + d * d - r * r) / (2 * R * d)), small = Math.acos((r * r + d * d - R * R) / (2 * r * d));
        if (Number.isFinite(big) && Number.isFinite(small)) {
          c.arc(0, 0, R, at + big, at - big);
          c.arc(bite[0], bite[1], r, at - small, at + small, true);
          c.closePath();
        } else {
          c.arc(0, 0, R, 0, Math.PI * 2);
          c.moveTo(bite[0] + r, bite[1]);
          c.arc(bite[0], bite[1], r, 0, Math.PI * 2);
        }
      }
      c.stroke();
      c.translate(0, 0.13);
      c.beginPath();
      for (let row = 0; row < 3; row++) {
        const y = (row + 8.5) / 13 - 0.5;
        c.moveTo((0.14 - 0.5) * ASPECT, y);
        c.lineTo((ROWS[k][row] - 0.5) * ASPECT, y);
      }
      c.stroke();
      c.restore();
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, wire);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.LUMINANCE,
      gl.LUMINANCE,
      gl.UNSIGNED_BYTE,
      sheet
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
  }
  const violet = palette.violet || [0.51, 0.56, 0.98];
  const peach = palette.peach || [0.98, 0.78, 0.28];
  const blue = palette.blue || [0.51, 0.56, 0.98];
  const indigo = palette.indigo || [0.11, 0.18, 0.44];
  let bg = palette.bg || [0.12, 0.12, 0.12];
  let dpr = 1;
  let cap = density, slow = 0, drawn = 0;
  const pace = () => {
    const at = performance.now(), gap = at - drawn;
    drawn = at;
    if (gap > 200) return;
    slow = gap > 22 ? slow + 1 : Math.max(0, slow - 0.25);
    if (slow > 12 && cap > 1) {
      cap = Math.max(1, cap - 0.25);
      slow = 0;
    }
  };
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, cap);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  const drawStage = (f) => {
    const u = stage.u;
    gl.useProgram(stage.p);
    gl.uniform2f(u("res"), canvas.width, canvas.height);
    gl.uniform1f(u("dpr"), dpr);
    gl.uniform1f(u("time"), f.time);
    gl.uniform2f(u("center"), f.center[0], f.center[1]);
    gl.uniform1f(u("radius"), f.radius);
    gl.uniformMatrix3fv(u("rot"), false, f.rot);
    gl.uniform2f(u("look"), f.look[0], f.look[1]);
    gl.uniform2f(u("touchAt"), f.touch[0], f.touch[1]);
    gl.uniform1f(u("open"), f.open);
    gl.uniform1f(u("eyes"), f.eyes);
    gl.uniform1f(u("press"), f.press);
    gl.uniform3f(u("mood"), f.mood[0], f.mood[1], f.mood[2]);
    gl.uniform1f(u("flood"), f.flood);
    gl.uniform1f(u("lift"), f.lift);
    gl.uniform1f(u("zoom"), f.zoom);
    gl.uniform1f(u("bulge"), f.bulge);
    gl.uniform1f(u("wall"), f.wall);
    gl.uniform1f(u("vapour"), f.vapour);
    gl.uniform1f(u("others"), f.others);
    gl.uniform1f(u("halo"), f.halo);
    gl.uniform2f(u("scroll"), f.scroll[0], f.scroll[1]);
    gl.uniform2f(u("smear"), f.smear[0], f.smear[1]);
    gl.uniform2f(u("wallAt"), f.wallAt[0], f.wallAt[1]);
    gl.uniform2f(u("cardAt"), targetCell[0], targetCell[1]);
    gl.uniform3fv(u("cViolet"), violet);
    gl.uniform3fv(u("cPeach"), peach);
    gl.uniform3fv(u("cBlue"), blue);
    gl.uniform3fv(u("cIndigo"), indigo);
    gl.uniform3fv(u("cBg"), bg);
    gl.uniform1f(u("orbHue"), tune.orbHue * Math.PI / 180);
    gl.uniform1f(u("orbColour"), tune.colour);
    gl.uniform1f(u("orbScale"), tune.scale);
    gl.uniform1f(u("orbFlow"), tune.flow);
    gl.uniform1f(u("orbDots"), tune.dots);
    gl.uniform1f(u("orbWhite"), tune.white);
    gl.uniform1f(u("orbGloss"), tune.gloss);
    gl.uniform1f(u("orbSharp"), tune.sharp);
    gl.uniform1f(u("orbRim"), tune.rim);
    gl.uniform1f(u("orbGlow"), tune.glow);
    gl.uniform1i(u("tex"), 0);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, wire);
    gl.uniform1i(u("wire"), 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  let tune = TUNE;
  let targetCell = [0, 0];
  return {
    resize,
    /** The page has changed theme: take its ground colour again. */
    retheme(next) {
      if (next) bg = next;
    },
    /** The panel has moved: draw with these from the next frame. */
    tune(next) {
      tune = next;
    },
    /** Which cell of the wall the run will stop on. */
    target(cell) {
      targetCell = cell;
    },
    draw(f) {
      pace();
      resize();
      const wave = f.burst > 3e-3 && f.burst < 0.999;
      if (wave) sizeScene();
      gl.bindFramebuffer(gl.FRAMEBUFFER, wave ? fbo : null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.disable(gl.BLEND);
      drawStage(f);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (f.cardIn > 3e-3) {
        const u = card.u;
        gl.useProgram(card.p);
        gl.uniform2f(u("res"), canvas.width, canvas.height);
        gl.uniform1f(u("dpr"), dpr);
        gl.uniform2f(u("at"), f.card[0], f.card[1]);
        gl.uniform1f(u("half_"), f.cardHalf);
        gl.uniform2f(u("tilt"), f.tilt[0], f.tilt[1]);
        gl.uniform2f(u("texel"), texel[0], texel[1]);
        gl.uniform1f(u("time"), f.time);
        gl.uniform1f(u("cardIn"), f.cardIn);
        gl.uniform1f(u("lit"), f.cardLit);
        gl.uniform3fv(u("cViolet"), violet);
        gl.uniform3fv(u("cPeach"), peach);
        gl.uniform3fv(u("cBlue"), blue);
        gl.uniform1i(u("tex"), 0);
        const SLICES = 12, thick = f.cardHalf * 0.11;
        for (let i = SLICES; i >= 0; i--) {
          gl.uniform1f(u("zoff"), thick * i / SLICES);
          gl.uniform1f(u("side"), i / SLICES);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      if (wave) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.disable(gl.BLEND);
        const u = post.u;
        gl.useProgram(post.p);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, scene);
        gl.uniform1i(u("scene"), 1);
        gl.uniform2f(u("res"), canvas.width, canvas.height);
        gl.uniform2f(u("burstAt"), f.burstAt[0], f.burstAt[1]);
        gl.uniform1f(u("dpr"), dpr);
        gl.uniform1f(u("burst"), f.burst);
        gl.uniform1f(u("orbHue"), tune.orbHue * Math.PI / 180);
        gl.uniform1f(u("time"), f.time);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.activeTexture(gl.TEXTURE0);
      }
    },
    dispose() {
      gl.deleteTexture(tex);
      gl.deleteTexture(wire);
      gl.deleteBuffer(quad);
      gl.deleteProgram(stage.p);
      gl.deleteProgram(card.p);
      gl.deleteProgram(post.p);
      gl.deleteTexture(scene);
      gl.deleteFramebuffer(fbo);
    }
  };
}
export {
  TUNE,
  createGachaGl
};
