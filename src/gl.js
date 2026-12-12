// Film: a small hand-written WebGL player for the generated stills.
// It cross-dissolves between frames (lights first, or a sweep of daylight),
// makes warm pixels flicker like lamps and monitors, adds film grain and a
// slow push-in, and drifts with the cursor. One shared rAF drives every film.

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`

const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D uA,uB;
uniform float uMix,uStyle,uTime,uPulse,uZoom,uDim,uGrain;
uniform vec2 uRes,uImgA,uImgB,uMouse,uFocus;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 cover(vec2 uv,vec2 img){
  float ca=uRes.x/uRes.y,ia=img.x/img.y;
  vec2 s=ca>ia?vec2(1.,ia/ca):vec2(ca/ia,1.);
  s/=uZoom;
  vec2 c=.5+(1.-s)*(uFocus-.5);
  return clamp((uv-.5)*s+c+uMouse*.012,0.,1.);
}
float warm(vec3 c){return smoothstep(.45,.95,max(c.r,c.g))*smoothstep(.02,.3,c.r-c.b);}
void main(){
  vec3 a=texture2D(uA,cover(v,uImgA)).rgb;
  vec3 b=texture2D(uB,cover(v,uImgB)).rgb;
  float m=uMix;
  if(uStyle<.5){
    float w=max(warm(b),dot(b,vec3(.299,.587,.114)));
    m=smoothstep(0.,.45,uMix*1.45-(1.-w));
  }else if(uStyle<1.5){
    m=smoothstep(0.,.4,uMix*1.4-(1.-v.x));
  }
  vec3 col=mix(a,b,m);
  col+=m*(1.-m)*4.*vec3(1.,.78,.45)*.12;
  float w=warm(col);
  float cell=hash(floor(v*vec2(26.,15.)));
  float fl=.5+.5*sin(uTime*(.8+cell*2.2)+cell*40.);
  col+=col*w*uPulse*(.05+.2*fl);
  col+=(hash(gl_FragCoord.xy+fract(uTime)*71.)-.5)*uGrain;
  col*=mix(.8,1.,smoothstep(.95,.3,length(v-.5)));
  gl_FragColor=vec4(col*uDim,1.);
}`

const films = new Set()
let running = false
let mouseX = 0
let mouseY = 0

function loop(now) {
  let any = false
  films.forEach((f) => { if (f.visible && f.ready) { f.render(now / 1000); any = true } })
  if (any || films.size) requestAnimationFrame(loop)
  else running = false
}
function start() { if (!running) { running = true; requestAnimationFrame(loop) } }

if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2
  }, { passive: true })
}

export const small = () => window.innerWidth < 860

export class Film {
  /**
   * @param {HTMLElement} host a .media element that already holds an <img>
   * @param {{sources:string[], styles?:number[], pulse?:number[], focus?:[number,number], eager?:boolean, zoom?:number}} o
   */
  constructor(host, o) {
    this.host = host
    this.o = o
    this.n = o.sources.length
    this._t = o.start ?? 0
    this.dim = 1
    this.visible = false
    this.ready = false
    this.mx = 0
    this.my = 0
    this.img = host.querySelector('img')
    this.shown = Math.round(this._t)
    if (o.static) return
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!gl) return
    this.canvas = canvas
    this.gl = gl
    this.img.after(canvas)
    if (!this._program()) { canvas.remove(); this.gl = null; return }
    this.tex = new Array(this.n).fill(null)
    this.size = new Array(this.n).fill([16, 9])
    new ResizeObserver(() => this._resize()).observe(host)
    this._resize()
    new IntersectionObserver((es) => {
      this.visible = es[0].isIntersecting
      if (this.visible) { this._load(); start() }
    }, { rootMargin: '300px 0px' }).observe(host)
    if (o.eager) this._load()
    if (o.video) this._video()
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ready = false; host.classList.remove('is-live') })
    films.add(this)
  }

  get t() { return this._t }
  set t(val) {
    this._t = Math.max(0, Math.min(this.n - 1, val))
    if (!this.gl) {
      // no WebGL: swap the still when the scene changes
      const s = Math.round(this._t)
      if (s !== this.shown) { this.shown = s; this.img.removeAttribute('srcset'); this.img.src = this._url(s) }
    }
  }

  _url(i) { return `${this.o.sources[i]}${small() ? '-m' : ''}.webp` }

  // A real clip behind the stills. It is never "played": the film's t is mapped
  // to a time in the clip and we seek there, so the same code scrubs, holds,
  // runs slow and runs backwards. Until a frame arrives the stills carry on.
  _video() {
    const conn = navigator.connection
    if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return
    const v = document.createElement('video')
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1
    v.style.cssText = 'position:absolute;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0'
    const fresh = () => { this.vdirty = true }
    v.addEventListener('seeked', fresh)
    v.addEventListener('loadeddata', () => {
      // some phones only decode after a play call
      const p = v.play()
      if (p && p.then) p.then(() => v.pause()).catch(() => {})
      v.currentTime = this._vtime()
      fresh()
    }, { once: true })
    v.addEventListener('error', () => { this.video = null; v.remove() })
    const begin = () => { v.src = `${this.o.video.src}${small() ? '-m' : ''}.mp4`; v.load() }
    // let the first still paint before the clip starts downloading
    if (document.readyState === 'complete') setTimeout(begin, 200)
    else window.addEventListener('load', () => setTimeout(begin, 200), { once: true })
    this.host.append(v)
    this.video = v
  }

  _vtime() {
    const m = this.o.video.marks
    const i = Math.min(Math.floor(this._t), m.length - 2)
    return m[i] + (m[i + 1] - m[i]) * (this._t - i)
  }

  _vframe() {
    const v = this.video
    if (!v || v.readyState < 2) return false
    const want = this._vtime()
    if (!v.seeking && Math.abs(v.currentTime - want) > 0.015) v.currentTime = want
    if (this.vdirty || !this.vtex) {
      const gl = this.gl
      if (!this.vtex) {
        this.vtex = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, this.vtex)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      } else gl.bindTexture(gl.TEXTURE_2D, this.vtex)
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); this.vok = true } catch (e) { this.video = null; this.vok = false }
      this.vdirty = false
    }
    return this.vok
  }

  _program() {
    const gl = this.gl
    const mk = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s)
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
    }
    const vs = mk(gl.VERTEX_SHADER, VERT)
    const fs = mk(gl.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) return false
    const pr = gl.createProgram()
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false
    gl.useProgram(pr)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    this.u = {}
    for (const n of ['uA', 'uB', 'uMix', 'uStyle', 'uTime', 'uPulse', 'uZoom', 'uDim', 'uGrain', 'uRes', 'uImgA', 'uImgB', 'uMouse', 'uFocus']) {
      this.u[n] = gl.getUniformLocation(pr, n)
    }
    gl.uniform1i(this.u.uA, 0)
    gl.uniform1i(this.u.uB, 1)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    return true
  }

  _load() {
    if (this.loading) return
    this.loading = true
    const first = Math.round(this._t)
    const order = [first, ...this.o.sources.map((_, i) => i).filter((i) => i !== first)]
    let chain = Promise.resolve()
    order.forEach((i) => {
      chain = chain.then(() => this._texture(i)).then(() => {
        if (i === first) { this.ready = true; start(); requestAnimationFrame(() => this.host.classList.add('is-live')) }
      })
    })
    chain.catch(() => {})
  }

  _texture(i) {
    return new Promise((resolve, reject) => {
      const im = new Image()
      im.decoding = 'async'
      im.onload = () => {
        const gl = this.gl
        const t = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, t)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        this.tex[i] = t
        this.size[i] = [im.naturalWidth, im.naturalHeight]
        resolve()
      }
      im.onerror = reject
      im.src = this._url(i)
    })
  }

  _resize() {
    if (!this.gl) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.max(2, Math.min(2200, Math.round(this.host.clientWidth * dpr)))
    const h = Math.max(2, Math.round(this.host.clientHeight * dpr * (w / Math.max(1, this.host.clientWidth * dpr))))
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h
      this.gl.viewport(0, 0, w, h)
    }
  }

  render(time) {
    const gl = this.gl
    const { u, o } = this
    let i = Math.min(Math.floor(this._t), Math.max(0, this.n - 2))
    let f = this.n > 1 ? this._t - i : 0
    let a = this.tex[i]
    let b = this.tex[Math.min(i + 1, this.n - 1)]
    // a frame that has not arrived yet falls back to the one we have
    const live = this.video ? this._vframe() : false
    if (!live && !a && !b) return
    if (!a) { a = b; f = 1 }
    if (!b) { b = a; f = 0 }
    this.mx += (mouseX - this.mx) * 0.04
    this.my += (mouseY - this.my) * 0.04
    const pulse = o.pulse || [0.6]
    const pa = pulse[i] ?? pulse[0]
    const pb = pulse[Math.min(i + 1, this.n - 1)] ?? pa
    const focus = typeof o.focus === 'function' ? o.focus() : (o.focus || [0.5, 0.5])
    const pulseNow = pa + (pb - pa) * (this.n > 1 ? this._t - i : 0)
    let sa = this.size[i]
    let sb = this.size[Math.min(i + 1, this.n - 1)]
    if (live) { a = b = this.vtex; f = 0; sa = sb = [this.video.videoWidth, this.video.videoHeight] }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b)
    gl.uniform1f(u.uMix, f)
    gl.uniform1f(u.uStyle, (o.styles && o.styles[i]) ?? 0)
    gl.uniform1f(u.uTime, time)
    gl.uniform1f(u.uPulse, pulseNow)
    gl.uniform1f(u.uZoom, (o.zoom ?? 1.05) + 0.025 * Math.sin(time * 0.17))
    gl.uniform1f(u.uDim, this.dim)
    gl.uniform1f(u.uGrain, o.grain ?? 0.055)
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height)
    gl.uniform2f(u.uImgA, sa[0], sa[1])
    gl.uniform2f(u.uImgB, sb[0], sb[1])
    gl.uniform2f(u.uMouse, -this.mx, this.my)
    gl.uniform2f(u.uFocus, focus[0], focus[1])
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
}

/** Build a Film from a .media element's data attributes. */
export function filmFrom(host, extra = {}) {
  const list = (s) => (s ? s.split(',').map(Number) : undefined)
  const fx = host.dataset.focus ? Number(host.dataset.focus) : 0.5
  const fy = host.dataset.focusY ? Number(host.dataset.focusY) : 0.5
  return new Film(host, {
    sources: host.dataset.film.split(','),
    styles: list(host.dataset.filmStyles),
    pulse: list(host.dataset.pulse),
    video: host.dataset.video ? { src: host.dataset.video, marks: list(host.dataset.videoMarks) } : undefined,
    focus: () => [small() ? Math.max(fx, extra.smallFocus ?? fx) : fx, fy],
    ...extra,
  })
}
