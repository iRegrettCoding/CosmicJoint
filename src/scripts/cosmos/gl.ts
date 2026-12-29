/** Just enough WebGL2 for this site: shader programs, buffers and one low-resolution layer. */
export type GL = WebGL2RenderingContext;
export type V3 = [number, number, number];

export class Program {
  readonly handle: WebGLProgram;
  private places = new Map<string, WebGLUniformLocation | null>();
  private shaders: WebGLShader[];

  constructor(
    readonly gl: GL,
    vs: string,
    fs: string,
  ) {
    const make = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    this.shaders = [make(gl.VERTEX_SHADER, vs), make(gl.FRAGMENT_SHADER, fs)];
    this.handle = gl.createProgram()!;
    for (const s of this.shaders) gl.attachShader(this.handle, s);
    gl.linkProgram(this.handle);
  }

  /** Reading the result forces the browser to finish compiling, so it's asked for separately. */
  check() {
    const { gl } = this;
    if (gl.getProgramParameter(this.handle, gl.LINK_STATUS)) return;
    throw new Error(this.shaders.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'Shader failed');
  }

  use() {
    this.gl.useProgram(this.handle);
    return this;
  }
  private at(name: string) {
    let l = this.places.get(name);
    if (l === undefined) this.places.set(name, (l = this.gl.getUniformLocation(this.handle, name)));
    return l;
  }
  set(values: Record<string, number | readonly number[]>) {
    const { gl } = this;
    for (const name in values) {
      const v = values[name];
      const l = this.at(name);
      if (!l) continue;
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
    }
    return this;
  }
  unit(name: string, n: number) {
    this.gl.uniform1i(this.at(name), n);
    return this;
  }
}

/** Waits for shaders without freezing the page, where the browser can say how far it is. */
export async function compiled(gl: GL, programs: Program[]) {
  const pause = () => new Promise((r) => setTimeout(r, 16));
  // Any question about a shader makes the page wait until the graphics chip has caught up with
  // everything sent so far. A fence says when that is, without waiting.
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  for (let i = 0; fence && i < 200 && gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED; i++) await pause();
  gl.deleteSync(fence);
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) {
    const busy = () => programs.some((p) => !gl.getProgramParameter(p.handle, ext.COMPLETION_STATUS_KHR));
    for (let i = 0; i < 400 && busy(); i++) await pause();
  }
  for (const p of programs) p.check();
}

/** Interleaved floats; `layout` lists each attribute's size, in location order. */
export class Mesh {
  private vao: WebGLVertexArrayObject;
  private buffer: WebGLBuffer;
  readonly count: number;

  constructor(
    private gl: GL,
    data: Float32Array,
    layout: number[],
    usage: number = gl.STATIC_DRAW,
  ) {
    const stride = layout.reduce((a, b) => a + b, 0);
    this.count = data.length / stride;
    this.vao = gl.createVertexArray()!;
    this.buffer = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    let offset = 0;
    layout.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
      offset += size;
    });
    gl.bindVertexArray(null);
  }
  fill(data: Float32Array) {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, data);
  }
  draw(mode: number, count = this.count, first = 0) {
    this.gl.bindVertexArray(this.vao);
    this.gl.drawArrays(mode, first, count);
  }
}

/** A smaller picture for soft things (gas, the black hole), stretched over the screen afterwards. */
export class Layer {
  readonly texture: WebGLTexture;
  private frame: WebGLFramebuffer;
  w = 0;
  h = 0;
  constructor(private gl: GL) {
    this.texture = gl.createTexture()!;
    this.frame = gl.createFramebuffer()!;
  }
  size(w: number, h: number) {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
  }
  begin() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
}
