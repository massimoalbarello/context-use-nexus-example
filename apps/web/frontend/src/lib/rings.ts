// biome-ignore-all lint/style/noMagicNumbers: geometry and color stops are expressed in 640-unit dial coordinates.
// biome-ignore-all lint/complexity/useMaxParams: canvas primitives take coordinates and paint arguments.
import type { Photo } from '../queries/photos';

export function url(photo: Photo, thumb = false) {
  return photo.example || `/api/photos/${photo.id}${thumb ? '?thumb' : ''}`;
}

const months = 'GEN FEB MAR APR MAG GIU LUG AGO SET OTT NOV DIC'.split(' ');
const circle = Math.PI * 2;
function sequence(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function prepare(canvas: HTMLCanvasElement) {
  const scale = Math.min(2.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  return ctx;
}

export function drawSky(sky: HTMLCanvasElement) {
  const ctx = prepare(sky);
  const w = sky.clientWidth,
    h = sky.clientHeight;
  const random = sequence(534);
  for (let i = 0; i < (w * h) / 1530; i++) {
    const x = random() * w,
      y = random() * h;
    const power = random() ** 5;
    ctx.fillStyle = `rgba(161, 223, 231, ${0.12 + power * 0.44})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.32 + power * 0.63, 0, circle);
    ctx.fill();
  }
}

// Coordinates on a 640-unit dial. Midnight on 1 January is straight up.
function polar(radius: number, turn: number) {
  return { x: Math.sin(circle * turn) * radius, y: -Math.cos(circle * turn) * radius };
}
function timeOfYear(date: string) {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const days = new Date(year, month, 0).getDate();
  return (month - 1 + (day - 0.5) / days) / 12;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb = '103,255,233') {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 7);
  halo.addColorStop(0, `rgba(${rgb},.9)`);
  halo.addColorStop(0.15, `rgba(${rgb},.49)`);
  halo.addColorStop(0.36, `rgba(${rgb},.16)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
  ctx.fillStyle = '#eafffc';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.74, 0, circle);
  ctx.fill();
}

function drawSpecks(
  ctx: CanvasRenderingContext2D,
  r: number,
  example: boolean,
  rand: () => number,
) {
  // Faint specks mark the rings. Only the example contains simulated lights.
  for (let n = 0; n < r / 5; n++) {
    const { x, y } = polar(r, rand());
    if (x > 0 && x < 47 && y < 0) {
      continue;
    }
    ctx.globalAlpha = 0.22 + rand() * 0.76;
    const size = rand() ** 3;
    glow(
      ctx,
      x,
      y,
      example ? 0.55 + size * 2.9 : 0.4 + size * 0.58,
      rand() < 0.1 ? '164,135,255' : undefined,
    );
  }
  ctx.globalAlpha = 1;
}

function dial(ctx: CanvasRenderingContext2D, years: number[], example: boolean) {
  const rand = sequence(25168);
  const small = ctx.canvas.clientWidth < 450;
  const radius = (i: number) => 270 - (i * 202) / (years.length - 1);
  drawMonths(ctx, small);
  ctx.fillStyle = '#94b8b8';
  ctx.textAlign = 'left';
  ctx.font = `400 ${small ? 14 : 11}px Inter`;
  for (let i = 0; i < years.length; i++) {
    const r = radius(i);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, circle);
    ctx.lineWidth = i === 0 ? 1 : 0.9;
    ctx.strokeStyle = i === 0 ? '#7bead467' : '#78dcd23c';
    ctx.stroke();
    const labelEvery = Math.ceil((years.length - 1) / (small ? 11 : 15));
    if (i % labelEvery === 0) {
      ctx.fillText(String(years[i]), 7, -r - 8);
    }
    drawSpecks(ctx, r, example, rand);
  }
  const spine = ctx.createLinearGradient(0, -300, 0, -5);
  spine.addColorStop(0, '#8cf7df00');
  spine.addColorStop(0.14, '#8cf7df99');
  spine.addColorStop(1, '#8cf7df09');
  ctx.fillStyle = spine;
  ctx.fillRect(-0.6, -300, 1.2, 300);
  for (let i = 0; i < years.length; i++) {
    glow(ctx, 0, -radius(i), 1.6);
  }
  glow(ctx, 0, 0, 8);
  glow(ctx, 0, 0, 4);
  return radius;
}

function ringYears(timeline: Photo[]) {
  const years = [...new Set(timeline.map((p) => Number(p.date.slice(0, 4))))].sort((a, b) => b - a);
  const newest = years[0]!;
  for (let y = newest - 1; years.length < 8; y--) {
    if (!years.includes(y)) {
      years.push(y);
    }
  }
  years.sort((a, b) => b - a);
  return years;
}

export function drawRings({
  disc,
  points,
  photos,
  open,
  library,
}: {
  disc: HTMLCanvasElement;
  points: HTMLElement;
  photos: Photo[];
  open: (photo: Photo) => void;
  library: Photo[];
}) {
  const width = disc.clientWidth;
  if (!width || !photos.length) {
    return;
  }
  const timeline = library.length ? library : photos;
  const years = ringYears(timeline);
  const ctx = prepare(disc);
  ctx.scale(width / 640, width / 640);
  ctx.translate(320, 320);
  const radius = dial(ctx, years, !!photos[0]!.example);
  const placed: { x: number; y: number; size: number }[] = [];
  points.replaceChildren();
  for (const group of Object.values(Object.groupBy(photos, (photo) => photo.date))) {
    if (!group) {
      continue;
    }
    const photo = group[0]!;
    const { x, y } = polar(
      radius(years.indexOf(Number(photo.date.slice(0, 4)))),
      timeOfYear(photo.date),
    );
    const size = photo.example ? [72, 82, 65, 73][placed.length]! : 76;
    const tiny =
      placed.length >= 9 ||
      placed.some((p) => Math.hypot(p.x - x, p.y - y) < (size + p.size) / 2 + 8);
    const button = photoButton(group, { x, y, size, tiny });
    if (!tiny) {
      placed.push({ x, y, size });
    }
    button.onclick = () => open(photo);
    points.append(button);
  }
}

function photoButton(
  group: Photo[],
  { x, y, size, tiny }: { x: number; y: number; size: number; tiny: boolean },
) {
  const photo = group[0]!;
  const button = document.createElement('button');
  button.className = tiny ? 'point tiny' : 'point';
  button.style.left = `${50 + x / 6.4}%`;
  button.style.top = `${50 + y / 6.4}%`;
  button.style.setProperty('--size', `${size / 6.4}%`);
  const date = new Date(`${photo.date}T12:00`).toLocaleDateString('it-IT', { dateStyle: 'long' });
  const label = `${(photo.example ? 'Esempio · ' : '') + date} · ${group.length} foto`;
  button.setAttribute('aria-label', label);
  button.title = label;
  if (!tiny) {
    const img = new Image();
    img.src = url(photo, true);
    img.alt = '';
    button.append(img);
    if (group.length > 1) {
      const count = document.createElement('span');
      count.textContent = String(group.length);
      button.append(count);
    }
  }
  return button;
}

function drawMonths(ctx: CanvasRenderingContext2D, small: boolean) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#88aaae';
  ctx.font = `500 ${small ? 14 : 11}px Inter`;
  ctx.letterSpacing = '1.8px';
  months.forEach((month, i) => {
    const { x, y } = polar(298, (i + 0.5) / 12);
    ctx.fillText(month, x, y);
  });
  for (let i = 0; i < 120; i++) {
    const a = polar(274, i / 120),
      b = polar(i % 10 ? 277 : 282, i / 120);
    ctx.strokeStyle = i % 10 ? '#93e9de46' : '#93e9de99';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.letterSpacing = '0px';
}
