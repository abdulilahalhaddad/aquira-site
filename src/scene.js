// A picture that answers the pointer. It draws the picture with WebGL so that
// parts of it (the water) brighten near the pointer, and so that near things
// can shift a little more than far ones, as if it turned.
//
// Everything here is an extra. The box already holds the picture as an <img>;
// if WebGL is missing or a file fails to load, that simply stays. With reduced
// motion nothing shifts or drifts, but the light still follows the pointer,
// since that is the visitor's own doing.
//
//   aquiraScene(box, {
//     base: "a.webp",                    the picture, cut out
//     aux: "m.webp",                     red = what may glow, green = nearness
//     size: [2048, 1152],                its size in pixels
//     parallax: 0.012,                   largest shift, as a fraction (optional)
//     glow: [r, g, b],
//     lens: { radius: 0.2, soft: 0.6 },  the circle of light; radius as a
//                                        fraction of the box's shorter side
//     rest: [0.5, 0.8],                  where it waits before the pointer moves
//     drift: [[x, y], ...],              its path on touch screens (optional)
//   })
(function () {
  "use strict";

  var VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  var FRAG = [
    "precision highp float;",
    "uniform sampler2D uBase, uAux;",
    "uniform vec2 uRes, uImg, uPointer, uShift;",
    "uniform float uPar, uLensR, uLensSoft;",
    "uniform vec3 uGlow, uGround;",
    "void main(){",
    "  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);",
    // cover the box: which part of the picture this pixel shows
    "  vec2 shown = uRes / (uImg * max(uRes.x / uImg.x, uRes.y / uImg.y));",
    "  vec2 uv = (1.0 - shown) * 0.5 + (px / uRes) * shown;",
    // a slight zoom leaves room to shift without running off the picture
    "  vec2 q = (uv - 0.5) * (1.0 - 2.4 * uPar) + 0.5 + uShift * uPar * texture2D(uAux, uv).g;",
    "  vec4 pic = texture2D(uBase, q);",
    "  vec3 col = pic.rgb + uGround * (1.0 - pic.a);",
    "  float d = distance(px, uPointer) / max(uLensR * min(uRes.x, uRes.y), 1.0);",
    "  float light = texture2D(uAux, q).r * (1.0 - smoothstep(1.0 - uLensSoft, 1.0, d));",
    "  gl_FragColor = vec4(col + uGlow * light * (1.0 - col * 0.5), 1.0);",
    "}",
  ].join("\n");

  function load(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("could not load " + src)); };
      img.src = src;
    });
  }

  window.aquiraScene = function (box, o) {
    var canvas = box.querySelector("canvas");
    var gl = null;
    try {
      gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    } catch (e) {}
    if (!gl) return;

    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var touch = window.matchMedia("(hover: none)").matches;
    var now = { x: 0, y: 0, sx: 0, sy: 0 };     // on screen: the light, and the shift
    var target = { x: 0, y: 0, sx: 0, sy: 0 };  // what they are eased toward
    var moved = false; // has the visitor pointed at anything yet
    var lastTouch = -1e9;
    var rect, ground = [1, 1, 1], dpr = 1, raf = 0, U = {};

    function kick() { if (!raf) raf = requestAnimationFrame(frame); }

    function shader(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }

    function texture(unit, img, format) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, format === gl.RGBA);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    // A point in the picture (fractions) to a point in the box (CSS pixels).
    function toBox(pt) {
      var s = Math.max(rect.width / o.size[0], rect.height / o.size[1]);
      return [rect.width / 2 + (pt[0] - 0.5) * o.size[0] * s, rect.height / 2 + (pt[1] - 0.5) * o.size[1] * s];
    }

    function measure() {
      rect = box.getBoundingClientRect();
      ground = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(function (n) { return n / 255; });
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (!moved) {
        var p = toBox(o.rest);
        target.x = now.x = p[0];
        target.y = now.y = p[1];
      }
      kick();
    }

    function point(e) {
      if (e.pointerType === "touch") lastTouch = performance.now();
      moved = true;
      target.x = e.clientX - rect.left;
      target.y = e.clientY - rect.top;
      target.sx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      target.sy = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
      kick();
    }

    function frame() {
      raf = 0;
      // On another page there is nothing to draw; measure() starts this again.
      if (rect.width < 2 || rect.height < 2) return;
      var still = reduce.matches;
      // Touch screens have no pointer to follow, so the light wanders along
      // its path until a finger takes over, and again a while after it lifts.
      var drifting = touch && o.drift && !still && performance.now() - lastTouch > 3500;
      if (drifting) {
        var n = o.drift.length, f = (performance.now() * 0.00011) % n, i = Math.floor(f), k = f - i;
        k = k * k * (3 - 2 * k);
        var a = o.drift[i], b = o.drift[(i + 1) % n];
        var p = toBox([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
        target.x = p[0];
        target.y = p[1];
      }
      now.x += (target.x - now.x) * (still ? 1 : 0.14);
      now.y += (target.y - now.y) * (still ? 1 : 0.14);
      now.sx += ((still ? 0 : target.sx) - now.sx) * (still ? 1 : 0.07);
      now.sy += ((still ? 0 : target.sy) - now.sy) * (still ? 1 : 0.07);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform2f(U.uPointer, now.x * dpr, now.y * dpr);
      gl.uniform2f(U.uShift, now.sx, now.sy * 0.6);
      gl.uniform3f(U.uGround, ground[0], ground[1], ground[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      var settling =
        Math.abs(target.x - now.x) > 0.3 || Math.abs(target.y - now.y) > 0.3 ||
        Math.abs(target.sx - now.sx) > 0.002 || Math.abs(target.sy - now.sy) > 0.002;
      if (!still && (settling || drifting) && !document.hidden) kick();
    }

    Promise.all([load(o.base), load(o.aux)])
      .then(function (imgs) {
        var prog = gl.createProgram();
        gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
        gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(prog, "p");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        ["uBase", "uAux", "uRes", "uImg", "uPointer", "uShift", "uPar", "uLensR", "uLensSoft", "uGlow", "uGround"].forEach(function (n) {
          U[n] = gl.getUniformLocation(prog, n);
        });
        texture(0, imgs[0], gl.RGBA);
        texture(1, imgs[1], gl.RGB);
        gl.uniform1i(U.uBase, 0);
        gl.uniform1i(U.uAux, 1);
        gl.uniform2f(U.uImg, o.size[0], o.size[1]);
        gl.uniform1f(U.uPar, o.parallax || 0);
        gl.uniform1f(U.uLensR, o.lens.radius);
        gl.uniform1f(U.uLensSoft, o.lens.soft);
        gl.uniform3f(U.uGlow, o.glow[0], o.glow[1], o.glow[2]);

        measure();
        box.classList.add("scene-live"); // the canvas takes over from the <img>
        if (window.ResizeObserver) new ResizeObserver(measure).observe(box);
        window.addEventListener("resize", measure);
        window.addEventListener("scroll", function () { rect = box.getBoundingClientRect(); }, { passive: true });
        window.addEventListener("pointermove", point, { passive: true });
        window.addEventListener("pointerdown", point, { passive: true });
        document.addEventListener("visibilitychange", kick);
        reduce.addEventListener("change", kick);
        document.addEventListener("aquira:view", function () { requestAnimationFrame(measure); });
      })
      .catch(function () {
        /* the <img> stays */
      });
  };
})();
