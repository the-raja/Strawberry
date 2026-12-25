const VS_SRC = `
  attribute vec2 p;
  varying vec2 v;
  void main() {
    v = vec2(p.x * .5 + .5, .5 - p.y * .5);
    gl_Position = vec4(p, 0., 1.);
  }
`;

const FS_SRC = `
  precision mediump float;
  uniform sampler2D A, B;
  uniform float m, ds;
  varying vec2 v;
  void main() {
    vec3 c = mix(texture2D(A,v).rgb, texture2D(B,v).rgb, m);
    float d = c.g - max(c.r, c.b);
    float a = 1. - smoothstep(.10, .38, d);
    a *= 1. - smoothstep(0., .05, c.g - c.r) * smoothstep(-.06, 0., c.b - c.r);
    if (a < .999) c = clamp((c - (1.-a)*vec3(.05,.97,.08)) / max(a,.25), 0., 1.);
    c.g = min(c.g, max(c.r, c.b) * .96);
    c.g = mix(c.g, min(c.g, (c.r + c.b) * .5 + .02), ds);
    float red = clamp((c.r - max(c.g, c.b)) * 2.2, 0., 1.);
    c = mix(c, c * vec3(1.08, 1.1, 1.0) + vec3(0., 0., .05) * c.r, red);
    gl_FragColor = vec4(c * a, a);
  }
`;

export class StageRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      premultipliedAlpha: true,
      alpha: true,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.texA = null;
    this.texB = null;
    this.keyA = '';
    this.keyB = '';
    this.lastSig = '';
    this.cw = 0;
    this.ch = 0;
    this.lost = false;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.keyA = '';
      this.keyB = '';
      this.lastSig = '';
      this._init();
      if (this.canvas.width && this.canvas.height) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
    });

    if (this.gl) this._init();
  }

  _init() {
    const gl = this.gl;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('StageRenderer shader error:', gl.getShaderInfoLog(s));
      }
      return s;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_SRC));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('StageRenderer program link error:', gl.getProgramInfoLog(prog));
    }
    gl.useProgram(prog);

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.uM = gl.getUniformLocation(prog, 'm');
    this.uDs = gl.getUniformLocation(prog, 'ds');

    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };

    this.texA = makeTex();
    this.texB = makeTex();
    gl.uniform1i(gl.getUniformLocation(prog, 'A'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'B'), 1);
  }

  resize(vw, vh) {
    this.cw = Math.max(vw, (vh * 16) / 9);
    this.ch = (this.cw * 9) / 16;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.min(Math.round(this.cw * dpr), 1920);
    const bh = Math.round((bw * 9) / 16);

    this.canvas.style.width = `${this.cw}px`;
    this.canvas.style.height = `${this.ch}px`;
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
      if (this.gl && !this.lost) this.gl.viewport(0, 0, bw, bh);
      this.invalidate();
    }
  }

  invalidate() {
    this.lastSig = '';
  }

  _upload(unit, tex, bmp) {
    const gl = this.gl;
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bmp);
  }

  draw(r0, r1, m, ds) {
    const gl = this.gl;
    if (!gl || this.lost || !r0) return;

    // Avoid ghost double-exposure when frames are identical or non-adjacent fallbacks
    let blend = Math.max(0, Math.min(1, m));
    const useSecond = r1 && r1.key !== r0.key;
    if (!useSecond || Math.abs((r1.idx ?? 0) - (r0.idx ?? 0)) > 1) {
      blend = 0;
    }

    const k0 = r0.key;
    const k1 = useSecond && blend > 0.0005 ? r1.key : r0.key;
    const sig = `${k0}|${k1}|${blend.toFixed(4)}|${ds.toFixed(3)}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;

    // Swap textures whenever incoming frames match the opposite slot (50% fewer uploads)
    if (k0 !== this.keyA && k1 !== this.keyB && (k0 === this.keyB || k1 === this.keyA)) {
      [this.texA, this.texB] = [this.texB, this.texA];
      [this.keyA, this.keyB] = [this.keyB, this.keyA];
    }

    if (k0 !== this.keyA) {
      this._upload(gl.TEXTURE0, this.texA, r0.bmp);
      this.keyA = k0;
    } else {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texA);
    }

    if (k1 === k0) {
      // Single-frame render: bind texA to unit 1 without redundant texImage2D upload
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texA);
      gl.uniform1f(this.uM, 0);
    } else {
      if (k1 !== this.keyB) {
        this._upload(gl.TEXTURE1, this.texB, r1.bmp);
        this.keyB = k1;
      } else {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.texB);
      }
      gl.uniform1f(this.uM, blend);
    }

    gl.uniform1f(this.uDs, ds);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (!this.canvas.classList.contains('ready')) {
      this.canvas.classList.add('ready');
    }
  }
}
