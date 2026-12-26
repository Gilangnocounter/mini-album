// Hati 3D dari partikel cahaya (WebGL). Kalau WebGL tidak ada, halaman tetap jalan tanpa hati.
function buatHati(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
  if (!gl) return null;
  const N = innerWidth < 760 ? 10000 : 20000;
  const data = new Float32Array(N * 7);
  for (let i = 0; i < N; i++) {
    const t = Math.random() * Math.PI * 2;
    const k = Math.pow(Math.random(), 0.42);
    const x = 16 * Math.sin(t) ** 3 / 16;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 16;
    const z = Math.sqrt(1 - k * k) * 0.55 * (Math.random() < 0.5 ? -1 : 1);
    data.set([x * k, y * k, z, Math.random(), Math.random(), Math.random(), Math.random()], i * 7);
  }
  const vs = `
    attribute vec3 p; attribute vec4 s;
    uniform vec2 res, pusat, arah; uniform float R, t, detak, dekat, ledak, dpr;
    varying vec4 w;
    void main(){
      vec3 q = p * (1. + detak * (.05 + .06 * s.x));
      q += .022 * sin(vec3(t*1.3, t*1.1, t*.9) + s.xyz * 40.);
      float debu = step(.88, s.w);
      vec3 d = vec3(s.x*5.-2.5, mod(s.y*4. + t*(.04+.08*s.z), 4.)-2., s.z*1.6-1.);
      q = mix(q, d, debu);
      float a = sin(t*.45)*.42 + arah.x*.5, b = arah.y*.3;
      q.xz = mat2(cos(a),-sin(a),sin(a),cos(a)) * q.xz;
      q.yz = mat2(cos(b),-sin(b),sin(b),cos(b)) * q.yz;
      q += normalize(q + (s.xyz-.5)*.8) * ledak * (1.5 + 4.*s.y);
      float jauh = max(.12, 3.2 - q.z - ledak*1.4) / 3.2;
      vec2 px = pusat + q.xy * R / jauh;
      gl_Position = vec4(px / res * 2. - 1., 0., 1.);
      float kilat = pow(.5 + .5*sin(t*(1.+3.*s.y) + s.x*60.), 6.);
      gl_PointSize = min(60., dpr * (1.9 + 3.4*s.z*s.z + (s.y>.985 ? 9. : 0.) + dekat) / jauh * (R/dpr/260. *.5 + .5));
      vec3 c = mix(vec3(1.,.16,.38), vec3(1.,.66,.52), s.x*s.x + .25*q.z);
      c = mix(c, vec3(1.,.95,.9), kilat*.7);
      w = vec4(c, (.5 + .5*kilat + .3*detak + .2*dekat) * mix(1., .45, debu) * (1. - ledak*.6));
    }`;
  const fs = `precision mediump float; varying vec4 w;
    void main(){ float r = length(gl_PointCoord-.5)*2.; float a = w.a*pow(max(0.,1.-r),1.4); gl_FragColor = vec4(w.rgb*a, a*.6); }`;
  const pr = gl.createProgram();
  for (const [jenis, kode] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(jenis);
    gl.shaderSource(sh, kode); gl.compileShader(sh); gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [["p", 3, 0], ["s", 4, 12]].forEach(([n, besar, geser]) => {
    const l = gl.getAttribLocation(pr, n);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, besar, gl.FLOAT, false, 28, geser);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const u = {};
  for (const n of ["res", "pusat", "arah", "R", "t", "detak", "dekat", "ledak", "dpr"]) u[n] = gl.getUniformLocation(pr, n);

  return k => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; gl.viewport(0, 0, W, H); }
    gl.uniform2f(u.res, W, H);
    gl.uniform2f(u.pusat, k.x * dpr, H - k.y * dpr);
    gl.uniform2f(u.arah, k.arahX, k.arahY);
    gl.uniform1f(u.R, k.R * dpr);
    for (const n of ["t", "detak", "dekat", "ledak"]) gl.uniform1f(u[n], k[n]);
    gl.uniform1f(u.dpr, dpr);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, N);
  };
}
