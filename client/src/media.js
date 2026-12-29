export const FORMATS = {
  square: { label: "Square post (1:1)", width: 1080, height: 1080, aspectRatio: "1:1" },
  portrait: { label: "Portrait post (4:5)", width: 1080, height: 1350, aspectRatio: "4:5" },
  story: { label: "Story / Reel (9:16)", width: 1080, height: 1920, aspectRatio: "9:16" },
  landscape: { label: "Landscape (16:9)", width: 1920, height: 1080, aspectRatio: "16:9" }
};

export const PALETTES = {
  sunset: { label: "Sunset", from: "#ff5f6d", to: "#ffc371", accent: "#2b1055", text: "#ffffff", ink: "#2b1055" },
  royal: { label: "Royal", from: "#4a2bc2", to: "#9b3bdb", accent: "#ffc145", text: "#ffffff", ink: "#1d1147" },
  ocean: { label: "Ocean", from: "#0b3d5c", to: "#1fa2a6", accent: "#ffd166", text: "#ffffff", ink: "#08283c" },
  citrus: { label: "Citrus", from: "#ffb703", to: "#fb5607", accent: "#1d3557", text: "#ffffff", ink: "#1d3557" },
  mint: { label: "Mint", from: "#c9f2d9", to: "#7bdcb5", accent: "#0d6e4f", text: "#0b3b2e", ink: "#0b3b2e" },
  blush: { label: "Blush", from: "#ffe3ec", to: "#ffc2d4", accent: "#d6336c", text: "#4a0d26", ink: "#4a0d26" },
  midnight: { label: "Midnight", from: "#0f1729", to: "#2a3a5e", accent: "#ff7eb6", text: "#ffffff", ink: "#0f1729" },
  forest: { label: "Forest", from: "#1b4332", to: "#40916c", accent: "#f4d35e", text: "#ffffff", ink: "#10291e" }
};

export const TEMPLATES = {
  bold: { label: "Bold", font: "Bebas Neue" },
  magazine: { label: "Magazine", font: "Playfair Display" },
  split: { label: "Split", font: "Poppins" },
  minimal: { label: "Minimal", font: "Poppins" },
  pop: { label: "Pop", font: "Poppins" }
};

export const MUSIC = { off: "No music", upbeat: "Upbeat", chill: "Chill", cinematic: "Cinematic" };

export function download(name, content, type = "text/plain") {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = value => String(value || "content").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "content";

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image couldn't be loaded."));
    image.src = url;
  });
}

// Canvas only draws a web font once it has loaded, so load the studio fonts first.
let fontsReady;
export function ensureFonts() {
  if (!fontsReady) {
    fontsReady = document.fonts
      ? Promise.all(["800 40px Poppins", "600 40px Poppins", "500 40px Poppins", "400 40px 'Bebas Neue'", "800 40px 'Playfair Display'"].map(font => document.fonts.load(font))).catch(() => {})
      : Promise.resolve();
  }
  return fontsReady;
}

/* ---------- drawing helpers ---------- */

const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp01 = t => Math.min(1, Math.max(0, t));

function hexToRgb(hex) {
  const value = parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}
const rgba = (hex, alpha) => `rgba(${hexToRgb(hex).join(",")},${alpha})`;

export function customPalette(color) {
  const [r, g, b] = hexToRgb(color);
  const light = (r * 299 + g * 587 + b * 114) / 1000 > 165;
  const mix = (amount) => "#" + [r, g, b].map(c => Math.max(0, Math.min(255, Math.round(c + amount))).toString(16).padStart(2, "0")).join("");
  return { label: "Brand", from: mix(35), to: mix(-70), accent: light ? "#1d1147" : "#ffc145", text: light ? "#1d1147" : "#ffffff", ink: light ? "#1d1147" : mix(-110) };
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function splitLines(ctx, text, maxWidth, limit) {
  const lines = [""];
  for (const word of String(text || "").split(/\s+/).filter(Boolean)) {
    const i = lines.length - 1;
    const candidate = lines[i] ? `${lines[i]} ${word}` : word;
    if (lines[i] && ctx.measureText(candidate).width > maxWidth) lines.push(word);
    else lines[i] = candidate;
  }
  if (lines.length > limit) {
    const kept = lines.slice(0, limit);
    kept[limit - 1] = `${kept[limit - 1]}…`;
    return kept;
  }
  return lines;
}

// Shrinks the font until the text fits in the given number of lines.
function fitText(ctx, text, { family, weight, maxSize, minSize, maxWidth, maxLines, upper = false }) {
  const value = upper ? String(text || "").toUpperCase() : String(text || "");
  let size = maxSize;
  let lines;
  for (; size >= minSize; size -= 4) {
    ctx.font = `${weight} ${size}px ${family}`;
    lines = splitLines(ctx, value, maxWidth, 99);
    if (lines.length <= maxLines && lines.every(line => ctx.measureText(line).width <= maxWidth)) break;
  }
  size = Math.max(size, minSize);
  ctx.font = `${weight} ${size}px ${family}`;
  return { size, lines: splitLines(ctx, value, maxWidth, maxLines) };
}

// Like fitText, but also keeps the whole block within a given height.
function fitBlock(ctx, text, options, maxHeight, lineFactor) {
  let fit = fitText(ctx, text, options);
  let maxSize = options.maxSize;
  while (fit.lines.length * fit.size * lineFactor > maxHeight && maxSize > options.minSize) {
    maxSize -= 4;
    fit = fitText(ctx, text, { ...options, maxSize, maxLines: options.maxLines + (maxSize < options.maxSize * 0.75 ? 1 : 0) });
  }
  return fit;
}

function fontFamily(name) {
  if (name === "Bebas Neue") return "'Bebas Neue', Impact, 'Arial Narrow', sans-serif";
  if (name === "Playfair Display") return "'Playfair Display', Georgia, serif";
  return "Poppins, system-ui, sans-serif";
}

function gradient(ctx, x0, y0, x1, y1, palette) {
  const fill = ctx.createLinearGradient(x0, y0, x1, y1);
  fill.addColorStop(0, palette.from);
  fill.addColorStop(1, palette.to);
  return fill;
}

function coverImage(ctx, photo, x, y, w, h, zoom = 1, drift = 0) {
  const scale = Math.max(w / photo.width, h / photo.height) * zoom;
  const dw = photo.width * scale;
  const dh = photo.height * scale;
  ctx.drawImage(photo, x + (w - dw) / 2 + drift * w * 0.04, y + (h - dh) / 2, dw, dh);
}

// Soft decorative shapes so graphics without a photo still look designed.
function motifs(ctx, w, h, palette, t = 0, intensity = 1) {
  ctx.save();
  const unit = Math.min(w, h);
  const blobs = [
    [0.86, 0.12, 0.38, 0.16], [0.08, 0.9, 0.32, 0.12], [0.7, 0.78, 0.16, 0.1], [0.2, 0.22, 0.09, 0.14]
  ];
  blobs.forEach(([bx, by, r, a], i) => {
    const wobble = Math.sin(t * 1.4 + i * 1.7) * 0.02;
    ctx.fillStyle = rgba("#ffffff", a * intensity);
    ctx.beginPath();
    ctx.arc((bx + wobble) * w, (by - wobble) * h, r * unit * (1 + wobble), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = rgba(palette.accent, 0.55 * intensity);
  ctx.lineWidth = unit * 0.012;
  ctx.lineCap = "round";
  ctx.beginPath();
  const y0 = h * 0.16;
  for (let i = 0; i <= 40; i++) {
    const x = w * 0.06 + (i / 40) * unit * 0.32;
    const y = y0 + Math.sin(i / 3 + t * 3) * unit * 0.018;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = rgba("#ffffff", 0.25 * intensity);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.beginPath();
      ctx.arc(w * 0.66 + col * unit * 0.035, h * 0.42 + row * unit * 0.035, unit * 0.006, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function sparkle(ctx, x, y, r, color, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const radius = i % 2 === 0 ? r : r * 0.28;
    const a = (Math.PI / 4) * i;
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function ctaPill(ctx, x, y, label, { size, palette, alignRight = false }) {
  ctx.font = `700 ${size}px Poppins, system-ui, sans-serif`;
  const text = String(label || "").slice(0, 34);
  const w = ctx.measureText(text).width + size * 1.8;
  const h = size * 2.1;
  const left = alignRight ? x - w : x;
  ctx.fillStyle = palette.accent;
  roundRect(ctx, left, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = palette.accent === "#ffffff" ? palette.ink : contrastOn(palette.accent);
  ctx.textBaseline = "middle";
  ctx.fillText(text, left + size * 0.9, y + h / 2 + size * 0.04);
  ctx.textBaseline = "alphabetic";
  return { w, h };
}

function contrastOn(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#16112b" : "#ffffff";
}

function brandChip(ctx, x, y, brand, { size, color, background }) {
  ctx.font = `700 ${size}px Poppins, system-ui, sans-serif`;
  const text = String(brand || "").toUpperCase().slice(0, 28);
  const w = ctx.measureText(text).width + size * 1.6;
  const h = size * 2;
  ctx.fillStyle = background;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + size * 0.8, y + h / 2);
  ctx.textBaseline = "alphabetic";
}

/* ---------- image templates ---------- */

function drawBold(ctx, w, h, d) {
  const { palette, photo, unit } = d;
  if (photo) {
    coverImage(ctx, photo, 0, 0, w, h);
    const shade = ctx.createLinearGradient(0, h * 0.25, 0, h);
    shade.addColorStop(0, rgba(palette.ink, 0));
    shade.addColorStop(1, rgba(palette.ink, 0.92));
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = gradient(ctx, 0, 0, w, h, palette);
    ctx.fillRect(0, 0, w, h);
    motifs(ctx, w, h, palette);
  }
  const pad = 80 * unit;
  brandChip(ctx, pad, pad, d.brand, { size: 26 * unit, color: palette.ink, background: rgba("#ffffff", 0.92) });
  const family = fontFamily("Bebas Neue");
  const { size, lines } = fitText(ctx, d.headline, { family, weight: 400, maxSize: 190 * unit, minSize: 90 * unit, maxWidth: w - pad * 2, maxLines: 3, upper: true });
  const lineHeight = size * 0.95;
  const blockBottom = h - pad - 150 * unit;
  let y = blockBottom - lineHeight * (lines.length - 1);
  lines.forEach((line, i) => {
    if (i === lines.length - 1) {
      const lw = ctx.measureText(line).width;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(pad - 10 * unit, y - size * 0.36, lw + 20 * unit, size * 0.42);
    }
    ctx.fillStyle = photo ? "#ffffff" : palette.text;
    ctx.fillText(line, pad, y);
    y += lineHeight;
  });
  if (d.cta) ctaPill(ctx, pad, h - pad - 90 * unit, d.cta, { size: 34 * unit, palette });
  sparkle(ctx, w - pad - 30 * unit, h - pad - 45 * unit, 34 * unit, palette.accent, 0.3);
}

function drawMagazine(ctx, w, h, d) {
  const { palette, photo, unit } = d;
  ctx.fillStyle = "#fbf8f3";
  ctx.fillRect(0, 0, w, h);
  const pad = 56 * unit;
  const landscape = w > h;
  const frame = landscape ? { x: pad, y: pad, w: w * 0.5, h: h - pad * 2 } : { x: pad, y: pad, w: w - pad * 2, h: h * 0.56 };
  ctx.save();
  roundRect(ctx, frame.x, frame.y, frame.w, frame.h, 36 * unit);
  ctx.clip();
  if (photo) coverImage(ctx, photo, frame.x, frame.y, frame.w, frame.h);
  else {
    ctx.fillStyle = gradient(ctx, frame.x, frame.y, frame.x + frame.w, frame.y + frame.h, palette);
    ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
    ctx.save();
    ctx.translate(frame.x, frame.y);
    motifs(ctx, frame.w, frame.h, palette);
    ctx.restore();
  }
  ctx.restore();
  brandChip(ctx, frame.x + 30 * unit, frame.y + 30 * unit, d.brand, { size: 24 * unit, color: palette.ink, background: rgba("#ffffff", 0.9) });
  const textX = landscape ? frame.x + frame.w + pad : pad;
  const textW = landscape ? w - textX - pad : w - pad * 2;
  const top = landscape ? pad + 40 * unit : frame.y + frame.h + 70 * unit;
  ctx.fillStyle = palette.accent === "#ffffff" ? palette.to : palette.from;
  ctx.fillRect(textX, top - 30 * unit, 90 * unit, 8 * unit);
  const family = fontFamily("Playfair Display");
  const room = h - top - pad - (d.cta ? 90 : 20) * unit;
  const { size, lines } = fitBlock(ctx, d.headline, { family, weight: 800, maxSize: 96 * unit, minSize: 40 * unit, maxWidth: textW, maxLines: Math.max(2, Math.floor(room / (64 * unit))) }, room, 1.12);
  ctx.fillStyle = "#1c1a24";
  lines.forEach((line, i) => ctx.fillText(line, textX, top + size * 0.85 + i * size * 1.12));
  if (d.cta) {
    ctx.font = `600 ${32 * unit}px Poppins, system-ui, sans-serif`;
    ctx.fillStyle = palette.from;
    ctx.fillText(`${String(d.cta).slice(0, 40)}  →`, textX, h - pad - 20 * unit);
  }
}

function drawSplit(ctx, w, h, d) {
  const { palette, photo, unit } = d;
  const stacked = h >= w * 0.95;
  ctx.fillStyle = gradient(ctx, 0, 0, w, h, palette);
  ctx.fillRect(0, 0, w, h);
  const pad = 70 * unit;
  const family = fontFamily("Poppins");
  const ctaSize = 32 * unit;
  const ctaRoom = d.cta ? ctaSize * 2.1 + 34 * unit : 0;
  let circle;
  let textX = pad;
  let textW;
  let fit;
  let textTop;
  if (stacked) {
    // Text sits at the bottom; the picture circle fills the space above it.
    textW = w - pad * 2;
    fit = fitText(ctx, d.headline, { family, weight: 800, maxSize: (h > w * 1.3 ? 104 : 84) * unit, minSize: 48 * unit, maxWidth: textW, maxLines: 3 });
    const blockH = fit.lines.length * fit.size * 1.1 + ctaRoom;
    textTop = h - pad - blockH;
    const areaTop = pad + 60 * unit;
    const areaBottom = textTop - 30 * unit;
    const r = Math.max(80 * unit, Math.min(w * 0.36, (areaBottom - areaTop) / 2 / 1.12));
    circle = { x: w / 2, y: (areaTop + areaBottom) / 2, r };
  } else {
    const r = Math.min(w * 0.24, h * 0.38);
    circle = { x: w - pad - r * 1.12, y: h * 0.5, r };
    textW = circle.x - r * 1.12 - pad - 50 * unit;
    fit = fitText(ctx, d.headline, { family, weight: 800, maxSize: 104 * unit, minSize: 50 * unit, maxWidth: textW, maxLines: 4 });
    const blockH = fit.lines.length * fit.size * 1.1 + ctaRoom;
    textTop = Math.max(pad + 80 * unit, (h - blockH) / 2);
  }
  ctx.fillStyle = rgba("#ffffff", 0.18);
  ctx.beginPath();
  ctx.arc(circle.x, circle.y, circle.r * 1.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
  ctx.clip();
  if (photo) coverImage(ctx, photo, circle.x - circle.r, circle.y - circle.r, circle.r * 2, circle.r * 2);
  else {
    ctx.fillStyle = palette.accent;
    ctx.fillRect(circle.x - circle.r, circle.y - circle.r, circle.r * 2, circle.r * 2);
    ctx.fillStyle = rgba("#ffffff", 0.35);
    for (let i = -6; i < 8; i++) {
      ctx.fillRect(circle.x - circle.r + i * circle.r * 0.3, circle.y - circle.r, circle.r * 0.1, circle.r * 2);
    }
  }
  ctx.restore();
  sparkle(ctx, circle.x + circle.r * 0.85, circle.y - circle.r * 0.75, 40 * unit, "#ffffff", 0.2);
  sparkle(ctx, circle.x - circle.r * 0.9, circle.y + circle.r * 0.7, 24 * unit, palette.accent, 0.5);
  ctx.fillStyle = palette.text;
  ctx.font = `700 ${26 * unit}px Poppins, system-ui, sans-serif`;
  ctx.fillText(String(d.brand || "").toUpperCase(), pad, pad + 20 * unit);
  const { size, lines } = fit;
  ctx.font = `800 ${size}px ${family}`;
  ctx.fillStyle = palette.text;
  lines.forEach((line, i) => ctx.fillText(line, textX, textTop + size * 0.9 + i * size * 1.1));
  if (d.cta) ctaPill(ctx, textX, textTop + lines.length * size * 1.1 + 34 * unit, d.cta, { size: ctaSize, palette });
}

function drawMinimal(ctx, w, h, d) {
  const { palette, photo, unit } = d;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  const pad = 60 * unit;
  ctx.strokeStyle = palette.from;
  ctx.lineWidth = 6 * unit;
  roundRect(ctx, pad / 2, pad / 2, w - pad, h - pad, 28 * unit);
  ctx.stroke();
  if (photo) {
    const size = Math.min(w, h) * 0.34;
    ctx.save();
    roundRect(ctx, w / 2 - size / 2, pad * 1.6, size, size, size / 2);
    ctx.clip();
    coverImage(ctx, photo, w / 2 - size / 2, pad * 1.6, size, size);
    ctx.restore();
  } else {
    sparkle(ctx, w / 2, pad * 2.6, 46 * unit, palette.from, 0);
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#8a8f9c";
  ctx.font = `600 ${24 * unit}px Poppins, system-ui, sans-serif`;
  const brandY = photo ? pad * 1.6 + Math.min(w, h) * 0.34 + 60 * unit : pad * 4;
  ctx.fillText(String(d.brand || "").toUpperCase(), w / 2, brandY);
  const family = fontFamily("Poppins");
  const { size, lines } = fitText(ctx, d.headline, { family, weight: 800, maxSize: 92 * unit, minSize: 46 * unit, maxWidth: w - pad * 3, maxLines: 4 });
  const blockH = lines.length * size * 1.15;
  let y = Math.max(brandY + size * 1.4, (h - blockH) / 2 + size * 0.6);
  ctx.fillStyle = "#17151f";
  lines.forEach(line => { ctx.fillText(line, w / 2, y); y += size * 1.15; });
  ctx.fillStyle = palette.from;
  ctx.fillRect(w / 2 - 50 * unit, y - size * 0.4, 100 * unit, 6 * unit);
  if (d.cta) {
    ctx.font = `700 ${30 * unit}px Poppins, system-ui, sans-serif`;
    ctx.fillStyle = palette.from;
    ctx.fillText(String(d.cta).slice(0, 40).toUpperCase(), w / 2, h - pad * 1.8);
  }
  ctx.textAlign = "left";
}

function drawPop(ctx, w, h, d) {
  const { palette, photo, unit } = d;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = rgba(contrastOn(palette.accent) === "#ffffff" ? "#ffffff" : "#000000", 0.08);
  for (let y = 0; y < h; y += 36 * unit) for (let x = (y / (36 * unit)) % 2 ? 18 * unit : 0; x < w; x += 36 * unit) {
    ctx.beginPath(); ctx.arc(x, y, 5 * unit, 0, Math.PI * 2); ctx.fill();
  }
  const pad = 70 * unit;
  const card = { x: pad, y: pad * 1.4, w: w - pad * 2, h: h * (h > w * 1.2 ? 0.52 : 0.42) };
  ctx.save();
  ctx.translate(card.x + card.w / 2, card.y + card.h / 2);
  ctx.rotate(-0.035);
  ctx.fillStyle = "#16112b";
  roundRect(ctx, -card.w / 2 + 16 * unit, -card.h / 2 + 16 * unit, card.w, card.h, 30 * unit);
  ctx.fill();
  roundRect(ctx, -card.w / 2, -card.h / 2, card.w, card.h, 30 * unit);
  ctx.save();
  ctx.clip();
  if (photo) coverImage(ctx, photo, -card.w / 2, -card.h / 2, card.w, card.h);
  else {
    ctx.fillStyle = gradient(ctx, -card.w / 2, -card.h / 2, card.w / 2, card.h / 2, palette);
    ctx.fillRect(-card.w / 2, -card.h / 2, card.w, card.h);
    ctx.save(); ctx.translate(-card.w / 2, -card.h / 2); motifs(ctx, card.w, card.h, palette); ctx.restore();
  }
  ctx.restore();
  ctx.lineWidth = 8 * unit;
  ctx.strokeStyle = "#16112b";
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(card.x + card.w - 40 * unit, card.y + 10 * unit);
  ctx.rotate(0.18);
  ctx.fillStyle = palette.from;
  ctx.strokeStyle = "#16112b";
  ctx.lineWidth = 6 * unit;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 70 * unit : 95 * unit;
    const a = (Math.PI / 12) * i;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = `800 ${30 * unit}px Poppins, system-ui, sans-serif`;
  ctx.fillText("NEW", 0, 11 * unit);
  ctx.restore();
  ctx.textAlign = "left";
  const ink = contrastOn(palette.accent);
  ctx.fillStyle = ink;
  ctx.font = `800 ${26 * unit}px Poppins, system-ui, sans-serif`;
  ctx.fillText(String(d.brand || "").toUpperCase(), pad, pad * 0.95);
  const top = card.y + card.h + 70 * unit;
  const family = fontFamily("Poppins");
  const room = h - pad - top - (d.cta ? 100 : 10) * unit;
  const { size, lines } = fitBlock(ctx, d.headline, { family, weight: 800, maxSize: 100 * unit, minSize: 40 * unit, maxWidth: w - pad * 2, maxLines: 3 }, room, 1.08);
  lines.forEach((line, i) => {
    const y = top + size * 0.9 + i * size * 1.08;
    ctx.lineWidth = 10 * unit;
    ctx.strokeStyle = ink === "#ffffff" ? "#16112b" : "#ffffff";
    ctx.lineJoin = "round";
    ctx.strokeText(line, pad, y);
    ctx.fillStyle = ink;
    ctx.fillText(line, pad, y);
  });
  if (d.cta) ctaPill(ctx, w - pad, h - pad - 76 * unit, d.cta, { size: 32 * unit, palette: { ...palette, accent: "#16112b" }, alignRight: true });
}

const TEMPLATE_DRAW = { bold: drawBold, magazine: drawMagazine, split: drawSplit, minimal: drawMinimal, pop: drawPop };

// Draws a finished social graphic in the chosen template and palette.
export function drawPost(canvas, { format = "square", template = "bold", palette = PALETTES.royal, photo, brand, headline, cta }) {
  const { width, height } = FORMATS[format] || FORMATS.square;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  (TEMPLATE_DRAW[template] || drawBold)(ctx, width, height, { palette, photo, brand, headline, cta, unit: Math.min(width, height) / 1080 });
}

/* ---------- video ---------- */

const VIDEO_W = 720;
const VIDEO_H = 1280;
const TRANSITION = 0.45;

function videoBackground(ctx, w, h, { photo, palette, style }, t, sceneIndex) {
  if (photo) {
    coverImage(ctx, photo, 0, 0, w, h, 1.08 + 0.06 * Math.sin(t * 0.25 + sceneIndex), Math.sin(t * 0.3 + sceneIndex));
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, rgba(palette.ink, 0.35));
    shade.addColorStop(0.45, rgba(palette.ink, 0.1));
    shade.addColorStop(1, rgba(palette.ink, 0.88));
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (style === "minimal" || style === "magazine") {
    ctx.fillStyle = style === "minimal" ? "#ffffff" : "#fbf8f3";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = rgba(palette.from, 0.14);
    ctx.beginPath();
    ctx.arc(w * (0.8 + 0.05 * Math.sin(t)), h * 0.2, w * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(palette.to, 0.14);
    ctx.beginPath();
    ctx.arc(w * 0.1, h * (0.85 + 0.03 * Math.cos(t)), w * 0.45, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const angle = t * 0.35 + sceneIndex;
  const cx = w / 2 + Math.cos(angle) * w;
  const cy = h / 2 + Math.sin(angle) * h;
  ctx.fillStyle = gradient(ctx, cx, cy, w - cx, h - cy, palette);
  ctx.fillRect(0, 0, w, h);
  motifs(ctx, w, h, palette, t, 1);
}

function textColorFor(options) {
  if (options.photo) return "#ffffff";
  if (options.style === "minimal" || options.style === "magazine") return "#17151f";
  return options.palette.text;
}

// Words appear one after another with a small pop.
function animatedWords(ctx, lines, x, y, lineHeight, progressSeconds, { color, highlight, size }) {
  let index = 0;
  lines.forEach((line, row) => {
    let cursor = x;
    const words = line.split(" ");
    words.forEach(word => {
      const start = index * 0.09;
      const p = ease((progressSeconds - start) / 0.35);
      const width = ctx.measureText(word).width;
      if (p > 0) {
        ctx.save();
        ctx.globalAlpha = p;
        const cy = y + row * lineHeight - size * 0.35;
        ctx.translate(cursor + width / 2, cy + (1 - p) * size * 0.5);
        ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
        if (highlight && row === lines.length - 1) {
          ctx.fillStyle = highlight;
          ctx.fillRect(-width / 2 - 6, size * 0.16, width + 12, size * 0.26);
        }
        ctx.fillStyle = color;
        ctx.fillText(word, -width / 2, size * 0.35);
        ctx.restore();
      }
      cursor += width + ctx.measureText(" ").width;
      index += 1;
    });
  });
}

function drawVideoScene(ctx, scene, options, local, t, index, total) {
  const w = VIDEO_W;
  const h = VIDEO_H;
  const pad = 54;
  const { palette, style } = options;
  videoBackground(ctx, w, h, options, t, index);
  const color = textColorFor(options);
  // Story-style progress bars, one per scene.
  const gap = 8;
  const barW = (w - pad * 2 - gap * (total - 1)) / total;
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = color === "#ffffff" ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.12)";
    roundRect(ctx, pad + i * (barW + gap), 42, barW, 6, 3);
    ctx.fill();
    const fill = i < index ? 1 : i === index ? clamp01(local / scene.seconds) : 0;
    if (fill > 0) {
      ctx.fillStyle = palette.accent;
      roundRect(ctx, pad + i * (barW + gap), 42, barW * fill, 6, 3);
      ctx.fill();
    }
  }
  brandChip(ctx, pad, 72, options.brand, { size: 20, color: palette.ink, background: rgba("#ffffff", 0.9) });
  const hook = index === 0;
  const family = fontFamily(style === "bold" ? "Bebas Neue" : style === "magazine" ? "Playfair Display" : "Poppins");
  const weight = style === "bold" ? 400 : 800;
  const text = scene.onScreenText || scene.title;
  const { size, lines } = fitText(ctx, text, { family, weight, maxSize: hook ? (style === "bold" ? 150 : 96) : (style === "bold" ? 120 : 78), minSize: 46, maxWidth: w - pad * 2, maxLines: 4, upper: style === "bold" });
  const lineHeight = size * (style === "bold" ? 0.98 : 1.12);
  const blockTop = hook ? h * 0.42 : h * 0.5;
  if (hook) {
    const pulse = 1 + 0.04 * Math.sin(local * 6) * (1 - clamp01(local / 1.5));
    ctx.save();
    ctx.translate(w / 2, blockTop);
    ctx.scale(pulse, pulse);
    ctx.translate(-w / 2, -blockTop);
  }
  animatedWords(ctx, lines, pad, blockTop, lineHeight, local, { color, highlight: style === "bold" || style === "pop" ? palette.accent : null, size });
  if (hook) {
    ctx.restore();
    const p = ease(local / 0.6);
    sparkle(ctx, w - pad - 20, blockTop - size * 1.2, 30 * p, palette.accent, local * 2);
  }
  if (options.captions && scene.voiceover) {
    const appear = ease((local - 0.35) / 0.4);
    if (appear > 0) {
      ctx.font = "600 30px Poppins, system-ui, sans-serif";
      const captionLines = splitLines(ctx, scene.voiceover, w - pad * 2 - 40, 3);
      const boxH = captionLines.length * 40 + 30;
      const boxY = h - 150 - boxH + (1 - appear) * 40;
      ctx.globalAlpha = appear;
      ctx.fillStyle = "rgba(10,8,25,0.72)";
      roundRect(ctx, pad, boxY, w - pad * 2, boxH, 22);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      captionLines.forEach((line, i) => ctx.fillText(line, pad + 20, boxY + 48 + i * 40));
      ctx.globalAlpha = 1;
    }
  }
}

function drawEndCard(ctx, options, local, t) {
  const w = VIDEO_W;
  const h = VIDEO_H;
  const { palette } = options;
  ctx.fillStyle = gradient(ctx, 0, 0, w, h, palette);
  ctx.fillRect(0, 0, w, h);
  motifs(ctx, w, h, palette, t, 1);
  const p = ease(local / 0.6);
  ctx.save();
  ctx.translate(w / 2, h * 0.38);
  ctx.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p);
  ctx.globalAlpha = p;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.from;
  ctx.textAlign = "center";
  ctx.font = "800 96px Poppins, system-ui, sans-serif";
  ctx.fillText(String(options.brand || "?").slice(0, 1).toUpperCase(), 0, 34);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.globalAlpha = ease((local - 0.2) / 0.5);
  ctx.fillStyle = palette.text;
  const { size, lines } = fitText(ctx, options.brand, { family: fontFamily("Poppins"), weight: 800, maxSize: 70, minSize: 40, maxWidth: w - 120, maxLines: 2 });
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.56 + i * size * 1.1));
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  if (options.cta) {
    const appear = ease((local - 0.45) / 0.5);
    if (appear > 0) {
      ctx.globalAlpha = appear;
      ctx.font = "700 34px Poppins, system-ui, sans-serif";
      const width = ctx.measureText(String(options.cta).slice(0, 34)).width + 61;
      ctaPill(ctx, (w - width) / 2, h * 0.68 + (1 - appear) * 30, options.cta, { size: 34, palette });
      ctx.globalAlpha = 1;
    }
  }
}

function timeline(scenes, endCard) {
  const items = scenes.map(scene => ({ type: "scene", scene, seconds: scene.seconds }));
  if (endCard) items.push({ type: "end", seconds: 2.5 });
  return items;
}

function renderFrame(canvas, items, scenes, options, t) {
  const ctx = canvas.getContext("2d");
  let start = 0;
  let index = items.length - 1;
  for (let i = 0; i < items.length; i++) {
    if (t < start + items[i].seconds) { index = i; break; }
    start += items[i].seconds;
  }
  if (index === items.length - 1 && t >= start + items[index].seconds) start = items.slice(0, -1).reduce((sum, item) => sum + item.seconds, 0);
  const local = t - start;
  const draw = (i, localTime) => {
    const item = items[i];
    if (item.type === "end") drawEndCard(ctx, options, localTime, t);
    else drawVideoScene(ctx, item.scene, options, localTime, t, i, scenes.length);
  };
  draw(index, local);
  // Transition into the next item during the last moments of this one.
  const remaining = items[index].seconds - local;
  if (index < items.length - 1 && remaining < TRANSITION) {
    const p = ease(1 - remaining / TRANSITION);
    const kind = options.transition || "slide";
    ctx.save();
    if (kind === "zoom") {
      ctx.globalAlpha = p;
      ctx.translate(VIDEO_W / 2, VIDEO_H / 2);
      ctx.scale(1.25 - 0.25 * p, 1.25 - 0.25 * p);
      ctx.translate(-VIDEO_W / 2, -VIDEO_H / 2);
    } else if (kind === "fade") {
      ctx.globalAlpha = p;
    } else {
      ctx.beginPath();
      ctx.rect(VIDEO_W * (1 - p), 0, VIDEO_W * p, VIDEO_H);
      ctx.clip();
      ctx.translate(VIDEO_W * (1 - p) * 0.3, 0);
    }
    draw(index + 1, 0);
    ctx.restore();
  }
}

export function videoDuration(scenes, endCard) {
  return timeline(scenes, endCard).reduce((sum, item) => sum + item.seconds, 0);
}

// Draws one moment of the video for the preview: the middle of the chosen scene.
export function previewScene(canvas, scenes, index, options) {
  canvas.width = VIDEO_W;
  canvas.height = VIDEO_H;
  const items = timeline(scenes, false);
  const start = items.slice(0, index).reduce((sum, item) => sum + item.seconds, 0);
  renderFrame(canvas, items, scenes, options, start + Math.min(1.6, scenes[index].seconds * 0.6));
}

/* ---------- music (made in the browser, no files or licences needed) ---------- */

const SONGS = {
  upbeat: { bpm: 118, chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]], wave: "sawtooth", kick: true, hat: true, bassOctave: 36 },
  chill: { bpm: 84, chords: [[62, 65, 69, 72], [57, 60, 64, 67], [58, 62, 65, 69], [60, 64, 67, 71]], wave: "triangle", kick: true, hat: false, bassOctave: 38 },
  cinematic: { bpm: 70, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], wave: "sawtooth", kick: false, hat: false, bassOctave: 33 }
};
const freq = note => 440 * Math.pow(2, (note - 69) / 12);

function scheduleMusic(audio, destination, style, duration) {
  const song = SONGS[style];
  if (!song) return;
  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, audio.currentTime);
  master.gain.exponentialRampToValueAtTime(0.55, audio.currentTime + 0.8);
  master.gain.setValueAtTime(0.55, audio.currentTime + Math.max(1, duration - 1.5));
  master.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
  master.connect(destination);
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = song.wave === "sawtooth" ? 1400 : 2400;
  filter.connect(master);
  const beat = 60 / song.bpm;
  const bar = beat * 4;
  const begin = audio.currentTime + 0.05;
  const noise = audio.createBuffer(1, audio.sampleRate * 0.2, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (let barStart = 0, n = 0; barStart < duration; barStart += bar, n++) {
    const chord = song.chords[n % song.chords.length];
    const at = begin + barStart;
    chord.forEach(note => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = song.wave;
      osc.frequency.value = freq(note);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.05, at + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + bar);
      osc.connect(gain).connect(filter);
      osc.start(at);
      osc.stop(at + bar + 0.05);
    });
    for (let b = 0; b < 4; b++) {
      const t = at + b * beat;
      if (t > begin + duration) break;
      const bass = audio.createOscillator();
      const bassGain = audio.createGain();
      bass.type = "sine";
      bass.frequency.value = freq(song.bassOctave + (chord[0] % 12));
      bassGain.gain.setValueAtTime(0.18, t);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.9);
      bass.connect(bassGain).connect(master);
      bass.start(t);
      bass.stop(t + beat);
      if (song.kick) {
        const kick = audio.createOscillator();
        const kickGain = audio.createGain();
        kick.frequency.setValueAtTime(140, t);
        kick.frequency.exponentialRampToValueAtTime(40, t + 0.15);
        kickGain.gain.setValueAtTime(0.5, t);
        kickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        kick.connect(kickGain).connect(master);
        kick.start(t);
        kick.stop(t + 0.22);
      }
      if (song.hat) {
        const hat = audio.createBufferSource();
        const hatFilter = audio.createBiquadFilter();
        const hatGain = audio.createGain();
        hat.buffer = noise;
        hatFilter.type = "highpass";
        hatFilter.frequency.value = 7000;
        const off = t + beat / 2;
        hatGain.gain.setValueAtTime(0.08, off);
        hatGain.gain.exponentialRampToValueAtTime(0.0001, off + 0.05);
        hat.connect(hatFilter).connect(hatGain).connect(master);
        hat.start(off);
        hat.stop(off + 0.06);
      }
    }
  }
}

// Records the video in real time from the canvas, with optional music, and returns a WebM file.
export async function renderVideo(scenes, options) {
  await ensureFonts();
  const canvas = document.createElement("canvas");
  canvas.width = VIDEO_W;
  canvas.height = VIDEO_H;
  if (!window.MediaRecorder || !canvas.captureStream) throw new Error("Video export needs Chrome, Edge or Firefox on a computer.");
  const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error("This browser can't record WebM video. Try Chrome or Edge.");
  const items = timeline(scenes, options.endCard);
  const duration = items.reduce((sum, item) => sum + item.seconds, 0);
  renderFrame(canvas, items, scenes, options, 0);
  const stream = canvas.captureStream(30);
  let audio;
  if (options.music && options.music !== "off" && window.AudioContext) {
    audio = new AudioContext();
    await audio.resume().catch(() => {});
    const destination = audio.createMediaStreamDestination();
    scheduleMusic(audio, destination, options.music, duration);
    destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
  }
  try {
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 });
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
        renderFrame(canvas, items, scenes, options, elapsed);
      }, 1000 / 30);
    });
    return await done;
  } finally {
    stream.getTracks().forEach(track => track.stop());
    if (audio) audio.close().catch(() => {});
  }
}

// Draws a single frame at a given time, for previews and tests.
export function drawVideoFrame(canvas, scenes, options, t) {
  canvas.width = VIDEO_W;
  canvas.height = VIDEO_H;
  renderFrame(canvas, timeline(scenes, options.endCard), scenes, options, t);
}
