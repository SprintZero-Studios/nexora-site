// The sky behind the night sections: a gradient that follows the page clock,
// with stars that twinkle and thin out towards dawn.
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const FRAG = `precision highp float;
uniform vec3 uTop,uBot;uniform float uStars,uTime,uScroll;uniform vec2 uRes;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 col=mix(uBot,uTop,smoothstep(0.,1.,uv.y));
  float cellPx=uRes.y/70.;
  vec2 g=(gl_FragCoord.xy+vec2(0.,uScroll))/cellPx;
  vec2 id=floor(g);vec2 f=fract(g)-.5;
  float h=hash(id);
  vec2 o=(vec2(hash(id+7.1),hash(id+3.7))-.5)*.7;
  float star=step(.955,h)*smoothstep(.16,0.,length(f-o));
  float tw=.5+.5*sin(uTime*(.5+h*2.4)+h*60.);
  col+=star*(.35+.65*tw)*uStars*vec3(.82,.88,1.)*(.3+.7*uv.y);
  col+=(hash(gl_FragCoord.xy+.5)-.5)*.014;
  gl_FragColor=vec4(col,1.);
}`

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
// hour, top, bottom, stars
const KEYS = [
  [18, '#05070D', '#0A0C16', 0],
  [18.6, '#04060B', '#080A14', 0.35],
  [20, '#04060B', '#090C18', 1],
  [28.5, '#04060B', '#090C18', 1],
  [30, '#04060B', '#0A0F1E', 0.75],
  [31, '#04060B', '#0A0F1E', 0.5],
  [33, '#04060B', '#0A0F1E', 0],
].map(([h, t, b, s]) => [h, hex(t), hex(b), s])

function at(hour) {
  let i = 0
  while (i < KEYS.length - 2 && hour > KEYS[i + 1][0]) i++
  const a = KEYS[i]; const b = KEYS[i + 1]
  const f = Math.max(0, Math.min(1, (hour - a[0]) / (b[0] - a[0])))
  const mix = (x, y) => x.map((v, k) => v + (y[k] - v) * f)
  return { top: mix(a[1], b[1]), bot: mix(a[2], b[2]), stars: a[3] + (b[3] - a[3]) * f }
}

export function initSky(getHour, reduce) {
  const canvas = document.getElementById('sky')
  if (!canvas) return
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false })
  if (!gl) { canvas.remove(); return }
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
  const pr = gl.createProgram()
  gl.attachShader(pr, mk(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { canvas.remove(); return }
  gl.useProgram(pr)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(pr, 'p')
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const u = {}
  for (const n of ['uTop', 'uBot', 'uStars', 'uTime', 'uScroll', 'uRes']) u[n] = gl.getUniformLocation(pr, n)

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(window.innerWidth * dpr); canvas.height = Math.round(window.innerHeight * dpr)
    gl.viewport(0, 0, canvas.width, canvas.height)
  }
  size(); window.addEventListener('resize', size)

  let last = 0
  const draw = (now) => {
    requestAnimationFrame(draw)
    if (document.hidden || now - last < 33) return
    last = now
    const hour = getHour()
    if (hour > 32.4) return // daylight sections cover the sky
    const k = at(hour)
    gl.uniform3fv(u.uTop, k.top); gl.uniform3fv(u.uBot, k.bot)
    gl.uniform1f(u.uStars, k.stars)
    gl.uniform1f(u.uTime, reduce ? 0 : now / 1000)
    gl.uniform1f(u.uScroll, window.scrollY * 0.12 * (canvas.height / window.innerHeight))
    gl.uniform2f(u.uRes, canvas.width, canvas.height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  requestAnimationFrame(draw)
}
