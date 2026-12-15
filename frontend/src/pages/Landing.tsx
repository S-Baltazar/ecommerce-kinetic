import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import GlassSurface from "../components/GlassSurface";

const TECH_IMAGES = [
  // Row 1
  "https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=700&q=80",
  // Row 2
  "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80",
  // Row 3
  "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=700&q=80",
  // Row 4
  "https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1563770660941-20978e870e26?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=700&q=80",
  // Row 5
  "https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1600861194942-f883de0dfe96?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=700&q=80",
  "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=700&q=80",
];

const VERTEX_SHADER_SRC = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SRC = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTexture;
  uniform vec2 uResolution;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);

    // Outer rounded-rectangle bezel mask (flush to edges, large rounded corners)
    vec2 centered = (uv - 0.5) * aspect;
    vec2 halfSize = vec2(0.5, 0.5) * aspect - vec2(0.005);
    float cornerRadius = 0.085;
    float d = sdRoundedBox(centered, halfSize, cornerRadius);
    float bezelMask = 1.0 - smoothstep(0.0, 0.004, d);

    // Distance inside the outer glass lens perimeter (0 in center, 1 at all 4 edges)
    float edgeX = smoothstep(0.35, 0.495, abs(uv.x - 0.5));
    float edgeY = smoothstep(0.32, 0.495, abs(uv.y - 0.5));
    float edgeFactor = clamp(max(edgeX, edgeY), 0.0, 1.0);

    // Glass magnification + cylindrical/barrel warp along all 4 edges (top, bottom, left, right)
    vec2 dir = uv - 0.5;
    float zoomAmount = pow(edgeFactor, 1.85) * 0.16;
    float fluteWaveX = sin(edgeFactor * 20.0) * 0.004 * edgeX;
    float fluteWaveY = sin(edgeFactor * 20.0) * 0.004 * edgeY;
    vec2 warpedUv = uv - dir * zoomAmount + vec2(fluteWaveX, fluteWaveY);

    // Chromatic aberration (RGB split) stronger near all 4 glass edges
    float chroma = pow(edgeFactor, 1.75) * 0.012;
    vec2 chromaDir = normalize(dir + vec2(0.0001));

    float r = texture2D(uTexture, clamp(warpedUv + chromaDir * chroma, 0.001, 0.999)).r;
    float g = texture2D(uTexture, clamp(warpedUv, 0.001, 0.999)).g;
    float b = texture2D(uTexture, clamp(warpedUv - chromaDir * chroma, 0.001, 0.999)).b;

    vec3 color = vec3(r, g, b);

    // Subtle specular rim highlight on the glass bezel
    float rim = smoothstep(-0.018, 0.0, d) * (1.0 - smoothstep(0.0, 0.004, d));
    color += vec3(0.14, 0.16, 0.20) * rim;

    // Slight center radial darkening so center glass typography pops
    float centerDist = length((uv - 0.5) * vec2(1.0, 1.35));
    float centerScrim = 1.0 - 0.42 * (1.0 - smoothstep(0.0, 0.34, centerDist));
    color *= centerScrim;

    gl_FragColor = vec4(color * bezelMask, 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface LetterSpec {
  char: string;
  w: number;
  shape: string;
  borderWidth: number;
}

const LETTER_HEIGHT = 220;

function makeLetterShape(char: string, w: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${LETTER_HEIGHT}" viewBox="0 0 ${w} ${LETTER_HEIGHT}"><text x="50%" y="52%" fill="white" stroke="white" stroke-width="14" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill" font-size="188" font-weight="900" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, -apple-system, BlinkMacSystemFont, sans-serif">${char}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const KINETIC_LETTERS: LetterSpec[] = [
  { char: "K", w: 166 },
  { char: "I", w: 94 },
  { char: "N", w: 172 },
  { char: "E", w: 150 },
  { char: "T", w: 154 },
  { char: "I", w: 94 },
  { char: "C", w: 164 },
  { char: ".", w: 74 },
].map((item) => ({
  ...item,
  shape: makeLetterShape(item.char, item.w),
  // Uniform physical glass bevel width across narrow and wide letters
  borderWidth: Number((7.8 / item.w).toFixed(4)),
}));

const TOTAL_UNITS = KINETIC_LETTERS.reduce((acc, l) => acc + l.w, 0);

export function Landing() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const navigate = useNavigate();
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setIsExiting(true);
    }, 3100);

    const navTimer = window.setTimeout(() => {
      navigate("/shop", { replace: true });
    }, 4000);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(navTimer);
    };
  }, [navigate]);

  useEffect(() => {
    const vid = videoRef.current;
    if (vid) {
      vid.playbackRate = 0.65;
      vid.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPosition = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, "uResolution");

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const offscreen = document.createElement("canvas");
    const ctx = offscreen.getContext("2d");

    const loadedImages: (HTMLImageElement | null)[] = new Array(TECH_IMAGES.length).fill(null);
    TECH_IMAGES.forEach((url, i) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        loadedImages[i] = img;
      };
      img.src = url;
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      canvas.width = w;
      canvas.height = h;
      offscreen.width = w;
      offscreen.height = h;
      gl.viewport(0, 0, w, h);
    };

    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    const startTime = performance.now();

    const drawGrid = (elapsedSec: number) => {
      if (!ctx) return;
      const w = offscreen.width;
      const h = offscreen.height;

      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);

      const gap = Math.max(10, Math.round(h * 0.014));
      const rowCount = 5;
      const rowHeight = Math.round(h / 4.9);
      const cardWidth = Math.round(rowHeight * 1.68);
      const stepX = cardWidth + gap;
      const cardsPerRow = 5;
      const cycleWidth = stepX * cardsPerRow;
      const scrollPx = (elapsedSec * Math.max(61, w * 0.0473)) % cycleWidth;

      const rowStaggers = [0, 0.36, 0.14, 0.54, 0.26];
      const topOffset = Math.round(h * 0.5 - 2.5 * rowHeight - 2 * gap);
      const cardRadius = Math.max(4, Math.round(h * 0.008));

      for (let r = 0; r < rowCount; r++) {
        const y = topOffset + r * (rowHeight + gap);
        const staggerPx = rowStaggers[r] * stepX;
        const minCol = Math.floor((scrollPx + staggerPx - stepX) / stepX);
        const maxCol = Math.ceil((w + scrollPx + staggerPx + stepX) / stepX);

        for (let c = minCol; c <= maxCol; c++) {
          const idx = ((c % cardsPerRow) + cardsPerRow) % cardsPerRow;
          const img = loadedImages[r * cardsPerRow + idx];
          const x = c * stepX - scrollPx - staggerPx;

          if (x + cardWidth < -20 || x > w + 20) continue;

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(x, y, cardWidth, rowHeight, cardRadius);
          ctx.clip();

          if (img && img.complete && img.naturalWidth > 0) {
            const imgAspect = img.naturalWidth / img.naturalHeight;
            const boxAspect = cardWidth / rowHeight;
            let drawW = cardWidth;
            let drawH = rowHeight;
            let drawX = x;
            let drawY = y;

            if (imgAspect > boxAspect) {
              drawW = rowHeight * imgAspect;
              drawX = x - (drawW - cardWidth) * 0.5;
            } else {
              drawH = cardWidth / imgAspect;
              drawY = y - (drawH - rowHeight) * 0.5;
            }

            ctx.filter = "brightness(0.76) contrast(1.06)";
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
            ctx.filter = "none";
          } else {
            ctx.fillStyle = "#111216";
            ctx.fillRect(x, y, cardWidth, rowHeight);
          }
          ctx.restore();
        }
      }
    };

    const render = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      drawGrid(elapsedSec);

      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offscreen);
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black select-none">
      <div
        className={`relative h-full w-full transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isExiting ? "scale-[1.22]" : "scale-100"
        }`}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

        <div className="relative z-10 flex h-full w-full items-center justify-center px-4 text-center">
          {/* Per-letter React Bits <GlassSurface /> refracting the live video inside each letter */}
          <div
            className="pointer-events-none relative flex w-[min(95vw,1160px)] items-center justify-between gap-1 sm:gap-2"
            style={{
              aspectRatio: `${TOTAL_UNITS + 56} / ${LETTER_HEIGHT}`,
              filter: "drop-shadow(0 16px 38px rgba(0, 0, 0, 0.92))",
            }}
          >
            {/* Shared continuous video backdrop sampled exclusively inside each letter's GlassSurface */}
            <video
              ref={videoRef}
              src="/kinetic-circuit.mp4"
              autoPlay
              muted
              loop
              playsInline
              disablePictureInPicture
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = 0.65;
              }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0"
            />

            {KINETIC_LETTERS.map((letter, idx) => (
              <div
                key={`${letter.char}-${idx}`}
                className="pointer-events-none relative h-full"
                style={{ flex: `${letter.w} 1 0%` }}
              >
                <GlassSurface
                  shape={letter.shape}
                  backdrop={videoRef}
                  renderer="webgl"
                  width="100%"
                  height="100%"
                  borderWidth={letter.borderWidth}
                  blur={4.5}
                  distortionScale={-95}
                  displace={0.4}
                  backgroundOpacity={0.1}
                  saturation={1.15}
                  redOffset={0}
                  greenOffset={7}
                  blueOffset={14}
                  style={{ colorScheme: "dark" }}
                  className="pointer-events-none"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Deep black gradient fade overlay */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.92)_0%,#000000_72%)] bg-black transition-opacity duration-[900ms] ease-in-out ${
          isExiting ? "opacity-100" : "opacity-0"
        }`}
      />
    </main>
  );
}
