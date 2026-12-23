import { money, serialFor, tierInfo, cursorLabels } from "./card.js";

const FONT_DISPLAY = '"Space Grotesk", "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", "Consolas", monospace';

const PALETTES = {
  link: { stops: ["#1A32D6", "#2242FF", "#3E5CFF"], fg: "#FFFFFF", muted: "rgba(255,255,255,0.78)", line: "rgba(255,255,255,0.24)", track: "rgba(255,255,255,0.22)", bar: "#9CF0FF", glow: "rgba(120,175,255,0.55)", pillBg: "#FFFFFF", pillFg: "#162BA8" },
  ink: { stops: ["#1D2547", "#0E1328", "#090C1A"], fg: "#F6F8FF", muted: "rgba(246,248,255,0.68)", line: "rgba(255,255,255,0.16)", track: "rgba(255,255,255,0.16)", bar: "#6B82FF", glow: "rgba(88,112,255,0.4)", pillBg: "#FFFFFF", pillFg: "#162040" },
  holo: { stops: ["#D7C6FF", "#FFBFA8", "#B4F2D2", "#AED8FF"], fg: "#141B38", muted: "rgba(20,27,56,0.72)", line: "rgba(20,27,56,0.18)", track: "rgba(20,27,56,0.14)", bar: "#2242FF", glow: "rgba(255,255,255,0.85)", pillBg: "#141B38", pillFg: "#FFFFFF", holo: true },
  paper: { stops: ["#FFFDF7", "#F7F1E3", "#F2EAD6"], fg: "#101830", muted: "rgba(16,24,48,0.66)", line: "rgba(16,24,48,0.16)", track: "rgba(16,24,48,0.12)", bar: "#2242FF", glow: "rgba(255,255,255,0.9)", pillBg: "#2242FF", pillFg: "#FFFFFF" },
};

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawMark(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 32;
  ctx.scale(s, s);
  rr(ctx, 0, 0, 32, 32, 9);
  ctx.fillStyle = "#2242FF";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10.2, 7.6);
  ctx.lineTo(23.6, 16.7);
  ctx.lineTo(17.7, 18.0);
  ctx.lineTo(21.1, 23.9);
  ctx.lineTo(18.4, 25.45);
  ctx.lineTo(15, 19.55);
  ctx.lineTo(10.1, 23.6);
  ctx.closePath();
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(23.4, 8.4, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = "#FFB020";
  ctx.fill();
  ctx.restore();
}

function drawChip(ctx, x, y, w, h) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, "#F7D882");
  g.addColorStop(0.5, "#E5B956");
  g.addColorStop(1, "#C99635");
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,45,5,0.32)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  const x1 = x + w * 0.34;
  const x2 = x + w * 0.66;
  ctx.moveTo(x1, y); ctx.lineTo(x1, y + h * 0.3);
  ctx.moveTo(x1, y + h * 0.7); ctx.lineTo(x1, y + h);
  ctx.moveTo(x2, y); ctx.lineTo(x2, y + h * 0.3);
  ctx.moveTo(x2, y + h * 0.7); ctx.lineTo(x2, y + h);
  ctx.moveTo(x, y + h * 0.35); ctx.lineTo(x1, y + h * 0.35);
  ctx.moveTo(x2, y + h * 0.35); ctx.lineTo(x + w, y + h * 0.35);
  ctx.moveTo(x, y + h * 0.65); ctx.lineTo(x1, y + h * 0.65);
  ctx.moveTo(x2, y + h * 0.65); ctx.lineTo(x + w, y + h * 0.65);
  ctx.moveTo(x1, y + h * 0.3); ctx.lineTo(x2, y + h * 0.3);
  ctx.moveTo(x1, y + h * 0.7); ctx.lineTo(x2, y + h * 0.7);
  ctx.stroke();
  ctx.restore();
}

function drawCursor(ctx, tipX, tipY, scale, fill, label, labelBg, labelFg, placement = "right") {
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.beginPath();
  const pts = [[4, 3], [20, 11.5], [12.6, 13.1], [16.8, 20.5], [13.4, 22.4], [9.2, 15], [4, 20]];
  pts.forEach(([px, py], i) => {
    const ox = (px - 4) * scale;
    const oy = (py - 3) * scale;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.shadowColor = "rgba(10,16,40,0.24)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1.8 * scale;
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.font = `600 14px ${FONT_MONO}`;
  const pillW = ctx.measureText(label).width + 22;
  const pillH = 28;
  let lx = tipX + 26 * scale;
  let ly = tipY - 2;
  if (placement === "top") {
    lx = tipX + 8;
    ly = tipY - pillH - 10;
  } else if (placement === "left") {
    lx = tipX - pillW - 20 * scale;
  } else if (placement === "bottom") {
    lx = tipX + 26 * scale;
    ly = tipY + 12;
  }
  lx = Math.max(28, Math.min(ctx.canvas.width - pillW - 28, lx));
  ly = Math.max(24, Math.min(ctx.canvas.height - pillH - 24, ly));

  rr(ctx, lx - tipX, ly - tipY, pillW, pillH, 9);
  ctx.fillStyle = labelBg;
  ctx.fill();
  ctx.fillStyle = labelFg;
  ctx.textBaseline = "middle";
  ctx.fillText(label, lx - tipX + 11, ly - tipY + 14.5);
  ctx.restore();
}

function drawBrowser(ctx, cx, cy, w, h, host, accent, labels) {
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.save();
  ctx.shadowColor = "rgba(5,10,35,0.32)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 22;
  rr(ctx, x, y, w, h, 20);
  ctx.fillStyle = "#F8FAFF";
  ctx.fill();
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, 20);
  ctx.clip();
  // Top chrome bar
  ctx.fillStyle = "#EEF2FC";
  ctx.fillRect(x, y, w, 44);
  ctx.strokeStyle = "rgba(16,24,48,0.09)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y + 44);
  ctx.lineTo(x + w, y + 44);
  ctx.stroke();

  const dots = ["#FF5F57", "#FEBC2E", "#28C840"];
  dots.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(x + 24 + i * 18, y + 22, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  });

  rr(ctx, x + 86, y + 10, w - 110, 24, 8);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillStyle = "#5B6380";
  ctx.textBaseline = "middle";
  ctx.fillText(String(host).slice(0, 26), x + 100, y + 23);

  // Mini portfolio layout
  // Avatar
  ctx.beginPath();
  ctx.arc(x + 48, y + 98, 20, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.18;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x + 48, y + 92, 8, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  rr(ctx, x + 36, y + 102, 24, 14, 8);
  ctx.fill();

  // Headline lines
  const lines = [
    [x + 82, y + 80, w * 0.52, 12, "#131A33"],
    [x + 82, y + 100, w * 0.42, 9, "#B9C2DC"],
    [x + 82, y + 118, w * 0.3, 8, "#CFD6EA"],
  ];
  for (const [lx, ly, lw, lh, col] of lines) {
    rr(ctx, lx, ly, lw, lh, lh / 2);
    ctx.fillStyle = col;
    ctx.fill();
  }

  // CTA button in mini site
  rr(ctx, x + 82, y + 136, 64, 20, 10);
  ctx.fillStyle = accent;
  ctx.fill();

  // 2x2 project tiles
  const tileW = (w - 76 - 14) / 2;
  const tileH = 62;
  const startY = y + 178;
  const tileCols = [accent, "#8B5CF6", "#0EA5E9", "#F59E0B"];
  for (let i = 0; i < 4; i += 1) {
    const tx = x + 30 + (i % 2) * (tileW + 14);
    const ty = startY + Math.floor(i / 2) * (tileH + 14);
    rr(ctx, tx, ty, tileW, tileH, 12);
    ctx.fillStyle = "#E9EEFF";
    ctx.fill();
    ctx.save();
    rr(ctx, tx, ty, tileW, tileH, 12);
    ctx.clip();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = tileCols[i];
    ctx.fillRect(tx, ty, tileW, tileH);
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(tx + tileW - 18, ty + 16, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    rr(ctx, tx + 12, ty + tileH - 20, tileW * 0.55, 6, 3);
    ctx.fillStyle = "rgba(19,26,51,0.42)";
    ctx.fill();
  }
  ctx.restore();

  // Outer border on browser
  rr(ctx, x, y, w, h, 20);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.stroke();

  // Multiplayer cursors (positioned clear of the window chrome and canvas edges)
  drawCursor(ctx, x + w * 0.2, y - 30, 1.35, "#2242FF", labels[0], "#E8EDFF", "#1B35D6", "top");
  drawCursor(ctx, x + w - 4, y + h * 0.38, 1.25, "#F43F5E", labels[1], "#FFE9ED", "#BE123C", "left");
  drawCursor(ctx, x + w * 0.14, y + h + 2, 1.2, "#0EA5E9", labels[2], "#E3F6FF", "#0369A1", "bottom");
}

function drawFoilNoise(ctx, w, h, alpha = 0.06) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 7919) % w;
    const y = (i * 6271) % h;
    ctx.fillStyle = i % 2 ? "#FFFFFF" : "#000000";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

export function renderCardCanvas(data, finish = "link") {
  const pal = PALETTES[finish] || PALETTES.link;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  pal.stops.forEach((c, i) => bg.addColorStop(i / (pal.stops.length - 1), c));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient glow
  const glow = ctx.createRadialGradient(920, 300, 40, 920, 300, 520);
  glow.addColorStop(0, pal.glow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Blueprint grid on right half
  ctx.save();
  ctx.strokeStyle = pal.line;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  for (let gx = 600; gx < W; gx += 34) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += 34) {
    ctx.beginPath();
    ctx.moveTo(600, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  ctx.restore();

  if (pal.holo) {
    const sheen = ctx.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, "rgba(255,255,255,0.45)");
    sheen.addColorStop(0.35, "rgba(255,255,255,0)");
    sheen.addColorStop(0.65, "rgba(255,255,255,0.35)");
    sheen.addColorStop(1, "rgba(255,255,255,0.1)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
  }

  // Inner hairline frame
  rr(ctx, 22, 22, W - 44, H - 44, 30);
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top serial + gold EMV chip at top-right
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`NO. ${serialFor(data.host)}`, 64, 84);
  drawChip(ctx, W - 128, 56, 64, 48);

  // Owner row: monogram + host
  const host = String(data.host || "");
  rr(ctx, 64, 118, 52, 52, 15);
  ctx.fillStyle = finish === "link" || finish === "ink" ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.85)";
  ctx.fill();
  ctx.font = `700 26px ${FONT_DISPLAY}`;
  ctx.fillStyle = "#2242FF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(host.charAt(0).toUpperCase(), 90, 146);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.font = `600 28px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.fg;
  ctx.fillText(host.length > 25 ? `${host.slice(0, 24)}…` : host, 132, 154);

  // Label + Worth
  ctx.font = `500 22px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.muted;
  ctx.fillText("Portfolio worth", 64, 228);

  ctx.font = `700 104px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.fg;
  ctx.fillText(money(data.worth), 60, 334);

  // Tier pill
  const tier = String(data.tier || "Sketch");
  ctx.font = `600 22px ${FONT_DISPLAY}`;
  const tw = ctx.measureText(tier).width;
  rr(ctx, 64, 362, tw + 44, 44, 22);
  ctx.fillStyle = pal.pillBg;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(88, 384, 6, 0, Math.PI * 2);
  ctx.fillStyle = tierInfo(tier).color;
  ctx.fill();
  ctx.fillStyle = pal.pillFg;
  ctx.fillText(tier, 102, 392);

  // Rank or grade badge next to tier pill
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = pal.muted;
  const rankText = data.rank != null ? `Rank #${data.rank}` : `${tierInfo(tier).tag}`;
  ctx.fillText(rankText, 64 + tw + 66, 392);

  // Benchmark bar + label
  const pct = Number(data.compare?.percent) || 0;
  rr(ctx, 64, 438, 420, 8, 4);
  ctx.fillStyle = pal.track;
  ctx.fill();
  rr(ctx, 64, 438, Math.min(420, Math.max(10, (pct / 100) * 420)), 8, 4);
  ctx.fillStyle = pal.bar;
  ctx.fill();
  ctx.font = `500 19px ${FONT_MONO}`;
  ctx.fillStyle = pal.fg;
  ctx.fillText(`${pct}% of ${data.compare?.name || "Brittany Chiang"}`, 64, 480);

  // Footer brand + URL
  drawMark(ctx, 64, 534, 34);
  ctx.font = `700 24px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.fg;
  ctx.fillText("FolioWorth", 110, 559);
  ctx.font = `500 17px ${FONT_MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textAlign = "right";
  ctx.fillText("folioworth.pages.dev", W - 60, 558);
  ctx.textAlign = "left";

  // Right artwork
  drawBrowser(ctx, 916, 308, 364, 290, host, tierInfo(tier).color, cursorLabels(host));

  drawFoilNoise(ctx, W, H, pal.holo ? 0.045 : 0.025);
  return canvas;
}

export function renderBattleCanvas(battle, finish = "link") {
  const pal = PALETTES[finish] || PALETTES.link;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;

  const bg = ctx.createLinearGradient(0, 0, W, 630);
  pal.stops.forEach((c, i) => bg.addColorStop(i / (pal.stops.length - 1), c));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, 630);

  const headline =
    battle.winner === "draw"
      ? "A dead heat."
      : `${battle.winner === "a" ? battle.a.host : battle.b.host} wins the battle`;
  ctx.font = `700 38px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.fg;
  ctx.textAlign = "center";
  ctx.fillText(headline.length > 38 ? `${headline.slice(0, 37)}…` : headline, W / 2, 92);
  ctx.font = `500 20px ${FONT_MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.fillText(
    battle.winner === "draw" ? "Identical worth on FolioWorth" : `Winning margin: ${money(battle.gap)}`,
    W / 2,
    130
  );
  ctx.textAlign = "left";

  const sides = [
    { d: battle.a, x: 90, win: battle.winner === "a" },
    { d: battle.b, x: 630, win: battle.winner === "b" },
  ];
  for (const { d, x, win } of sides) {
    rr(ctx, x, 168, 480, 360, 26);
    ctx.fillStyle = win ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.14)";
    ctx.fill();
    if (win) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.bar;
      ctx.stroke();
    }
    ctx.font = `700 28px ${FONT_DISPLAY}`;
    ctx.fillStyle = pal.fg;
    ctx.fillText(d.host.slice(0, 26), x + 32, 226);
    ctx.font = `700 62px ${FONT_DISPLAY}`;
    ctx.fillText(money(d.worth), x + 30, 312);
    rr(ctx, x + 32, 338, 150, 38, 19);
    ctx.fillStyle = pal.pillBg;
    ctx.fill();
    ctx.font = `600 18px ${FONT_DISPLAY}`;
    ctx.fillStyle = pal.pillFg;
    ctx.fillText(d.tier, x + 50, 363);
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.fillStyle = pal.muted;
    ctx.fillText(win ? "Winner" : battle.winner === "draw" ? "Tied" : `-${money(battle.gap)}`, x + 32, 424);
  }

  // VS badge
  ctx.beginPath();
  ctx.arc(W / 2, 348, 38, 0, Math.PI * 2);
  ctx.fillStyle = pal.pillBg;
  ctx.fill();
  ctx.font = `700 26px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.pillFg;
  ctx.textAlign = "center";
  ctx.fillText("VS", W / 2, 358);
  ctx.textAlign = "left";

  drawMark(ctx, 90, 560, 30);
  ctx.font = `700 22px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.fg;
  ctx.fillText("FolioWorth Battle", 130, 583);
  ctx.font = `500 17px ${FONT_MONO}`;
  ctx.fillStyle = pal.muted;
  ctx.textAlign = "right";
  ctx.fillText("folioworth.pages.dev", W - 90, 582);
  ctx.textAlign = "left";

  return canvas;
}

async function toPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not render image."))), "image/png");
  });
}

export async function downloadCanvas(canvas, filename) {
  const blob = await toPngBlob(canvas);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "folioworth-card.png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function copyCanvas(canvas) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Image clipboard is not supported in this browser.");
  }
  const item = new ClipboardItem({
    "image/png": new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not render image."))), "image/png");
    }),
  });
  await navigator.clipboard.write([item]);
}
