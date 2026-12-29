export const FORMATS = {
  square: { label: "Square post (1:1)", width: 1080, height: 1080, aspectRatio: "1:1" },
  portrait: { label: "Portrait post (4:5)", width: 1080, height: 1350, aspectRatio: "4:5" },
  story: { label: "Story / Reel (9:16)", width: 1080, height: 1920, aspectRatio: "9:16" },
  landscape: { label: "Landscape (16:9)", width: 1920, height: 1080, aspectRatio: "16:9" }
};

export function download(name, content, type = "text/plain") {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = value => String(value || "content").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "content";

function shade(hex, amount) {
  const value = parseInt(hex.slice(1), 16);
  const channel = shift => Math.max(0, Math.min(255, ((value >> shift) & 255) + amount));
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, limit) {
  const lines = [""];
  for (const word of String(text || "").split(/\s+/).filter(Boolean)) {
    const i = lines.length - 1;
    const candidate = lines[i] ? `${lines[i]} ${word}` : word;
    if (lines[i] && ctx.measureText(candidate).width > maxWidth) lines.push(word);
    else lines[i] = candidate;
  }
  const shown = lines.slice(0, limit);
  shown.forEach((line, i) => {
    ctx.fillText(line + (i === limit - 1 && lines.length > limit ? "…" : ""), x, y + i * lineHeight, maxWidth);
  });
  return y + shown.length * lineHeight;
}

function drawBackground(ctx, width, height, { photo, color, zoom = 1 }) {
  if (photo) {
    const scale = Math.max(width / photo.width, height / photo.height) * zoom;
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
    const fade = ctx.createLinearGradient(0, height * 0.3, 0, height);
    fade.addColorStop(0, "rgba(12,10,30,0)");
    fade.addColorStop(1, "rgba(12,10,30,0.85)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, width, height);
    return;
  }
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, shade(color, 40));
  gradient.addColorStop(1, shade(color, -60));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.beginPath();
  ctx.arc(width * 0.88, height * 0.14, width * 0.36, 0, 2 * Math.PI);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(width * 0.05, height * 0.95, width * 0.28, 0, 2 * Math.PI);
  ctx.fill();
}

function pill(ctx, x, y, w, h) {
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

// Draws a finished social graphic: AI image (or brand gradient), headline, call to action and brand name.
export function drawPost(canvas, { format = "square", photo, color = "#4931be", brand, headline, cta }) {
  const { width, height } = FORMATS[format] || FORMATS.square;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const unit = Math.min(width, height) / 1080;
  const pad = 80 * unit;
  drawBackground(ctx, width, height, { photo, color });
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${34 * unit}px system-ui, sans-serif`;
  ctx.fillText(String(brand || "").toUpperCase(), pad, pad + 20 * unit, width - pad * 2);
  const size = (format === "landscape" ? 80 : 92) * unit;
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const top = photo ? height - pad - 130 * unit - size * 2.3 : height * 0.38;
  const bottom = wrapText(ctx, headline, pad, top, width - pad * 2, size * 1.08, 3);
  if (cta) {
    ctx.font = `700 ${36 * unit}px system-ui, sans-serif`;
    const label = String(cta).slice(0, 40);
    const w = ctx.measureText(label).width + 64 * unit;
    const y = Math.min(bottom + 10 * unit, height - pad - 80 * unit);
    ctx.fillStyle = "#f5a623";
    pill(ctx, pad, y, w, 78 * unit);
    ctx.fillStyle = "#16112b";
    ctx.fillText(label, pad + 32 * unit, y + 51 * unit);
  }
}

function drawScene(canvas, scene, { photo, color, brand, progress, index, total, captions = true }) {
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  drawBackground(ctx, width, height, { photo, color, zoom: 1 + 0.08 * progress });
  const pad = 56;
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText(String(brand || "").toUpperCase(), pad, 90, width - pad * 2);
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.fillRect(pad, 118, width - pad * 2, 6);
  ctx.fillStyle = "#f5a623";
  ctx.fillRect(pad, 118, (width - pad * 2) * ((index + progress) / total), 6);
  ctx.fillStyle = "#fff";
  ctx.font = "800 62px system-ui, sans-serif";
  const bottom = wrapText(ctx, scene.onScreenText || scene.title, pad, height * 0.6, width - pad * 2, 70, 3);
  if (captions && scene.voiceover) {
    ctx.font = "500 32px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    wrapText(ctx, scene.voiceover, pad, bottom + 40, width - pad * 2, 42, 4);
  }
}

export function previewScene(canvas, scenes, index, options) {
  canvas.width = 720;
  canvas.height = 1280;
  drawScene(canvas, scenes[index], { ...options, progress: 0, index, total: scenes.length });
}

// Records a vertical captioned video in the browser from the script scenes and the post image.
export async function renderVideo(scenes, options) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;
  if (!window.MediaRecorder || !canvas.captureStream) throw new Error("Video export needs Chrome, Edge or Firefox on a computer.");
  const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error("This browser can't record WebM video. Try Chrome or Edge.");
  const duration = scenes.reduce((total, scene) => total + scene.seconds, 0);
  const frame = elapsed => {
    let start = 0;
    for (const [index, scene] of scenes.entries()) {
      if (elapsed < start + scene.seconds || index === scenes.length - 1) {
        const progress = Math.min(1, (elapsed - start) / scene.seconds);
        drawScene(canvas, scene, { ...options, progress, index, total: scenes.length });
        return;
      }
      start += scene.seconds;
    }
  };
  frame(0);
  const stream = canvas.captureStream(30);
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
    const chunks = [];
    const done = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      recorder.onerror = () => reject(new Error("Video recording failed. Try Chrome or Edge."));
    });
    recorder.start(250);
    const started = performance.now();
    await new Promise(resolve => {
      // A timer keeps drawing even if the tab is in the background, where animation frames pause.
      const timer = setInterval(() => {
        const elapsed = (performance.now() - started) / 1000;
        if (elapsed >= duration) { clearInterval(timer); recorder.stop(); resolve(); return; }
        frame(elapsed);
      }, 1000 / 30);
    });
    return await done;
  } finally {
    stream.getTracks().forEach(track => track.stop());
  }
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image couldn't be loaded."));
    image.src = url;
  });
}
