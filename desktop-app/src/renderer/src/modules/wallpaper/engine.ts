/**
 * Moteur des fonds animés : un petit programme WebGL (un seul triangle qui
 * couvre l'écran) dessiné EN PETIT (640 px de large au plus, voir
 * tailleDeDessin), puis agrandi par la carte graphique. Les dégradés n'ont
 * pas de détail fin, donc l'agrandissement ne se voit pas, et un écran 4K
 * coûte autant qu'un petit écran.
 *
 * Le rythme est un simple minuteur (15, 24 ou 30 images/s) : le processus ne
 * se réveille qu'à chaque image, jamais au rythme de l'écran (144 Hz…).
 * En pause, plus rien ne tourne.
 */
import { lineaire, tailleDeDessin, type Fond, type FondStyle } from '../../../../common/wallpaper';

const STYLE_NUM: Record<FondStyle, number> = { flou: 0, vagues: 1, aurore: 2, halos: 3 };

/** Vitesse de base : un tour complet du dessin prend plusieurs minutes. */
const VITESSE_BASE = 0.6;

const VERTEX = `
attribute vec2 a;
void main(){ gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uT;
uniform float uSeed;
uniform float uN;
uniform float uLum;
uniform int uStyle;
uniform vec3 uC[5];

vec3 pal(float x){
  x = clamp(x, 0.0, 1.0) * (uN - 1.0);
  vec3 c = uC[0];
  for (int i = 1; i < 5; i++) {
    float fi = float(i);
    if (fi < uN) c = mix(c, uC[i], clamp(x - (fi - 1.0), 0.0, 1.0));
  }
  return c;
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uT;
  float s = uSeed;
  vec3 col;

  if (uStyle == 0) {
    // Flou : des taches de couleur qui glissent et se mélangent.
    vec3 acc = vec3(0.0); float ws = 0.0;
    for (int i = 0; i < 5; i++) {
      float fi = float(i);
      if (fi >= uN) break;
      float k = fi + s;
      vec2 c = vec2(asp * (0.5 + 0.45 * sin(t * 0.07 * (1.0 + 0.21 * fi) + k * 1.7)),
                    0.5 + 0.45 * cos(t * 0.06 * (1.0 + 0.17 * fi) + k * 2.3));
      float d = distance(p, c);
      float w = 1.0 / (d * d * d + 0.015);
      acc += uC[i] * w; ws += w;
    }
    col = acc / ws;
  } else if (uStyle == 1) {
    // Vagues : des bandes douces qui ondulent, du sombre (bas) au clair (haut).
    float v = 0.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float base = (fi + 1.0) / 7.0;
      float off = 0.06 * sin(p.x * (1.6 + fi * 0.45) + t * (0.10 + 0.025 * fi) + fi * 1.3 + s)
                + 0.025 * sin(p.x * (3.7 + fi * 0.8) - t * (0.08 + 0.02 * fi) + fi * 2.1 + s);
      v += smoothstep(base + off - 0.05, base + off + 0.05, uv.y) / 6.0;
    }
    col = pal(1.0 - v * 0.92);
    col *= 0.88 + 0.12 * uv.y;
  } else if (uStyle == 2) {
    // Aurore : des voiles qui se tordent lentement.
    vec2 q = p * 1.3 + s;
    vec2 w = vec2(fbm(q + vec2(0.0, t * 0.035)), fbm(q + vec2(5.2, 1.3) - t * 0.03));
    float n = fbm(q + 1.6 * w + vec2(t * 0.02, 0.0));
    col = pal(smoothstep(0.18, 0.82, n) * (0.55 + 0.45 * uv.y) + 0.12 * (uv.y - 0.5));
  } else {
    // Halos : des ronds de lumière très flous qui montent doucement.
    col = mix(uC[0], uC[1], uv.y * 0.9);
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      float k = fi * 7.31 + s;
      float r = 0.12 + 0.16 * fract(sin(k) * 91.7);
      float x = asp * fract(sin(k * 3.1) * 47.3) + 0.08 * sin(t * 0.05 + k);
      float y = fract(fract(sin(k * 1.9) * 13.7) + t * (0.004 + 0.003 * fract(k))) * (1.0 + 2.0 * r) - r;
      float d = distance(p, vec2(x, y));
      float a = smoothstep(r, r * 0.15, d) * 0.45;
      col = mix(col, pal(0.45 + 0.55 * fract(k * 0.37)), a);
    }
  }

  col *= uLum;
  // Retour en sRGB (les couleurs ont été mélangées en linéaire).
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
}
`;

export class FondEngine {
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private fond: Fond | null = null;
  private graine = 0;
  private fps = 24;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Temps du dessin (s), qui n'avance que pendant l'animation. */
  private temps = 0;
  private dernier = 0;
  private perdu = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly cote = 640
  ) {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.perdu = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.perdu = false;
      this.init();
      this.dessiner();
    });
    this.init();
  }

  /** WebGL disponible ? Sinon la fenêtre garde un dégradé fixe. */
  get pret(): boolean {
    return this.gl !== null && this.prog !== null;
  }

  private init(): void {
    const gl = this.canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power'
    });
    if (!gl) return;
    const shader = (type: number, src: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('fond animé :', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };
    const vs = shader(gl.VERTEX_SHADER, VERTEX);
    const fs = shader(gl.FRAGMENT_SHADER, FRAGMENT);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const u of ['uRes', 'uT', 'uSeed', 'uN', 'uLum', 'uStyle', 'uC']) this.loc[u] = gl.getUniformLocation(prog, u);
    this.gl = gl;
    this.prog = prog;
    if (this.fond) this.appliquerFond();
  }

  /** Taille de l'écran en pixels réels : le dessin reste petit (voir tailleDeDessin). */
  taille(largeur: number, hauteur: number): void {
    const { w, h } = tailleDeDessin(largeur, hauteur, this.cote);
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    if (this.gl) this.gl.viewport(0, 0, w, h);
    if (this.gl) this.gl.uniform2f(this.loc.uRes, w, h);
    this.dessiner();
  }

  regler(fond: Fond, graine: number, fps: number): void {
    this.fond = fond;
    this.graine = graine;
    this.fps = Math.min(60, Math.max(1, fps));
    this.appliquerFond();
    this.dessiner();
  }

  private appliquerFond(): void {
    const gl = this.gl;
    const f = this.fond;
    if (!gl || !f) return;
    const n = Math.min(5, f.couleurs.length);
    const c = new Float32Array(15);
    for (let i = 0; i < 5; i++) c.set(lineaire(f.couleurs[Math.min(i, n - 1)]), i * 3);
    gl.uniform3fv(this.loc.uC, c);
    gl.uniform1f(this.loc.uN, n);
    gl.uniform1i(this.loc.uStyle, STYLE_NUM[f.style]);
    gl.uniform1f(this.loc.uSeed, this.graine * 3.7);
    gl.uniform1f(this.loc.uLum, f.luminosite / 100);
    gl.uniform2f(this.loc.uRes, this.canvas.width, this.canvas.height);
  }

  /** Dessine une image (au temps courant). */
  dessiner(): void {
    const gl = this.gl;
    if (!gl || !this.fond || this.perdu) return;
    // Le temps reste petit : la précision des calculs ne baisse jamais.
    gl.uniform1f(this.loc.uT, this.temps % 20000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Aller à un instant précis (aperçus, captures). */
  aller(temps: number): void {
    this.temps = temps;
    this.dessiner();
  }

  get enMarche(): boolean {
    return this.timer !== null;
  }

  demarrer(): void {
    if (this.timer || !this.pret) return;
    this.dernier = performance.now();
    const tic = (): void => {
      const now = performance.now();
      // Au plus 0,25 s d'un coup : après un PC en veille, pas de saut.
      const dt = Math.min(0.25, (now - this.dernier) / 1000);
      this.dernier = now;
      this.temps += dt * VITESSE_BASE * (this.fond?.vitesse ?? 1);
      this.dessiner();
      const attente = Math.max(1, 1000 / this.fps - (performance.now() - now));
      this.timer = setTimeout(tic, attente);
    };
    this.timer = setTimeout(tic, 1000 / this.fps);
  }

  arreter(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  detruire(): void {
    this.arreter();
    const ext = this.gl?.getExtension('WEBGL_lose_context');
    ext?.loseContext();
    this.gl = null;
    this.prog = null;
  }
}

/** Dégradé fixe (CSS) quand WebGL manque : jamais d'écran noir. */
export function degradeFixe(fond: Fond): string {
  const c = fond.couleurs;
  return `linear-gradient(160deg, ${c.join(', ')})`;
}

let grainUrl: string | null = null;
/** Petit carreau de grain dessiné une seule fois, répété par CSS (rien à chaque image). */
export function grainTuile(): string {
  if (grainUrl) return grainUrl;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(128, 128);
  let x = 0x9e3779b9;
  for (let i = 0; i < img.data.length; i += 4) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    const v = (x >>> 0) & 255;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  grainUrl = c.toDataURL('image/png');
  return grainUrl;
}
