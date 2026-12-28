export function paintFrame(canvas, { label, headline, body, color = "#4931be", portrait = false, photo }) {
  const targetWidth = portrait ? 540 : 720;
  const targetHeight = portrait ? 960 : 720;
  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  if (photo) {
    const scale = Math.max(width / photo.width, height / photo.height);
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
    ctx.fillStyle = "#15102eb8";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = "#ffffff22";
  ctx.beginPath();
  ctx.arc(width * .93, height * .18, width * .34, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 24px system-ui";
  wrap(label, 52, 83, width - 104, 30, 2);
  ctx.font = `bold ${portrait ? 44 : 52}px system-ui`;
  const next = wrap(headline, 52, height * .38, width - 104, portrait ? 52 : 61, 5);
  ctx.font = "24px system-ui";
  wrap(body, 52, next + 37, width - 104, 32, 4);
  ctx.fillStyle = "#ffffff65";
  ctx.fillRect(52, height - 82, width - 104, 2);

  function wrap(text, x, y, maxWidth, lineHeight, limit) {
    const lines = [""];
    for (const word of text.split(/\s+/)) {
      const i = lines.length - 1;
      const candidate = lines[i] ? lines[i] + " " + word : word;
      if (lines[i] && ctx.measureText(candidate).width > maxWidth) lines.push(word);
      else lines[i] = candidate;
    }
    lines.slice(0, limit).forEach((line, i) => {
      ctx.fillText(line + (i === limit - 1 && lines.length > limit ? "…" : ""), x, y, maxWidth);
      y += lineHeight;
    });
    return y;
  }
}

export async function renderAnimatic(canvas, scenes, brief, options) {
  if (!window.MediaRecorder || !canvas.captureStream) throw new Error("WebM export requires a browser with canvas recording support.");
  const duration = scenes.reduce((total, scene) => total + scene.seconds, 0);
  function draw(elapsed) {
    let end = 0;
    const scene = scenes.find(item => elapsed < (end += item.seconds)) || scenes.at(-1);
    paintFrame(canvas, { label: brief.name, headline: scene.title,
      body: options.captions ? scene.line : "", color: options.color, portrait: true });
  }
  draw(0);
  const stream = canvas.captureStream(24);
  try {
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks = [];
    const blob = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      recorder.onerror = () => reject(new Error("Video recording failed. Try Chrome or Edge."));
    });
    recorder.start();
    const started = performance.now();
    const timer = setInterval(() => {
      const elapsed = (performance.now() - started) / 1000;
      if (elapsed >= duration) {
        clearInterval(timer);
        if (recorder.state !== "inactive") recorder.stop();
      } else draw(elapsed);
    }, 100);
    try { return await blob; } finally { clearInterval(timer); }
  } finally { stream.getTracks().forEach(track => track.stop()); }
}
