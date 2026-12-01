"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import {
  BRIGHT_STARS,
  FAINT_STARS,
  moonPosition,
  sunPosition,
  toHorizontal,
} from "./astro";
import {
  CLEAR_WEATHER,
  describeWeather,
  type Weather,
  WEATHER_PRESETS,
} from "./weather";

/** Size of one sky pixel in CSS pixels. */
const PX = 3;
/** Visible azimuth window: east-north-east → south → west-north-west. */
const AZ_MIN = 60;
const AZ_MAX = 300;
/** Altitude shown at the top edge of the strip. */
const ALT_MAX = 80;

/** A small round sun, so it reads as a disc rather than a square. */
const SUN_SPRITE = [" ### ", "#####", "#####", "#####", " ### "];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const hash = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43_758.5453;
  return h - Math.floor(h);
};

/** Smooth 2D value noise in [0, 1], used for clouds. */
const noise = (x: number, y: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

type Colors = { dot: string; star: string; sun: string };

/** Reads the current time, or an IST override from `?t=HH:MM` (and optional `&d=YYYY-MM-DD`) for previews. */
function getNow(): { date: Date; fixed: boolean } {
  const params = new URLSearchParams(window.location.search);
  const t = params.get("t");
  if (!t || !/^\d{1,2}:\d{2}$/.test(t))
    return { date: new Date(), fixed: false };

  const d =
    params.get("d") ??
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
      new Date()
    );
  const date = new Date(`${d}T${t.padStart(5, "0")}:00+05:30`);
  return Number.isNaN(date.getTime())
    ? { date: new Date(), fixed: false }
    : { date, fixed: true };
}

/** Weather override from `?w=rain` (see WEATHER_PRESETS) for previews. */
function getWeatherPreset(): Weather | null {
  const w = new URLSearchParams(window.location.search).get("w");
  return (w && WEATHER_PRESETS[w]) || null;
}

function describe(date: Date, weather: Weather) {
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);

  const sun = sunPosition(date);
  const moon = moonPosition(date);

  const sky = describeWeather(weather);
  if (sky) return `${time} · ${sky}`;
  if (sun.alt > -0.8) return time;
  if (sun.alt > -12) {
    const morning =
      Number(
        new Intl.DateTimeFormat("en-US", {
          timeZone: "Asia/Kolkata",
          hour: "numeric",
          hour12: false,
        }).format(date)
      ) < 12;
    return `${time} · ${morning ? "dawn" : "dusk"}`;
  }
  return moon.alt > 0 ? `${time} · ${moon.phaseName}` : time;
}

function draw(
  ctx: CanvasRenderingContext2D,
  cols: number,
  rows: number,
  date: Date,
  colors: Colors,
  twinkle: number,
  weather: Weather,
  frame: number,
  drift: number
) {
  ctx.clearRect(0, 0, cols, rows);

  const project = (alt: number, az: number) => ({
    x: ((az - AZ_MIN) / (AZ_MAX - AZ_MIN)) * cols,
    y: (1 - alt / ALT_MAX) * rows,
  });
  const inView = (alt: number, az: number) =>
    alt > -1 && alt < ALT_MAX && az > AZ_MIN && az < AZ_MAX;

  const sun = sunPosition(date);
  const moon = moonPosition(date);
  const sunXY = project(sun.alt, sun.az);
  // When the sun sits outside the window, glow from the nearest edge.
  const glowX = Math.min(cols, Math.max(0, sunXY.x));

  const day = smoothstep(-8, 6, sun.alt);
  const twilight = Math.exp(-(((sun.alt + 4) / 7) ** 2));
  const warm = Math.exp(-(((sun.alt + 1) / 6) ** 2));
  const night = 1 - smoothstep(-15, -6, sun.alt);
  const overcast = weather.cloud;

  // 1. Sky dither: haze by day, a band at the horizon around sunrise/sunset,
  //    and a faint city glow over Pune at night.
  ctx.fillStyle = colors.dot;
  ctx.globalAlpha = 1;
  const amberCells: Array<[number, number]> = [];

  for (let y = 0; y < rows; y++) {
    const v = (y + 0.5) / rows;
    for (let x = 0; x < cols; x++) {
      const toSun = (x - glowX) / cols;
      const nearSun = Math.exp(-((toSun / 0.3) ** 2));

      let density =
        day * (0.015 + 0.16 * v ** 4) +
        twilight * v ** 4 * (0.05 + 0.28 * nearSun) +
        night * 0.05 * v ** 8;

      // Clouds: dithered blobs drifting slowly across the strip.
      if (overcast > 0.2) {
        const n =
          0.65 * noise((x + drift) / 14, y / 5) +
          0.35 * noise((x + drift * 1.6) / 6, y / 3);
        density +=
          overcast *
          (1 - 0.4 * night) *
          (0.02 + 0.22 * smoothstep(0.55, 0.85, n));
      }
      if (weather.fog) density += 0.14 * v ** 2;

      if (sun.alt > 0 && overcast < 0.85) {
        const dx = (x - sunXY.x) / 14;
        const dy = (y - sunXY.y) / 9;
        density += 0.12 * Math.exp(-(dx * dx + dy * dy));
      }

      const threshold = BAYER[(y % 4) * 4 + (x % 4)];
      const amber =
        warm *
        (1 - 0.7 * overcast) *
        v ** 5 *
        Math.exp(-((toSun / 0.14) ** 2)) *
        0.45;

      if (amber > threshold) amberCells.push([x, y]);
      else if (density > threshold) ctx.fillRect(x, y, 1, 1);
    }
  }

  if (amberCells.length) {
    ctx.fillStyle = colors.sun;
    ctx.globalAlpha = 0.6;
    for (const [x, y] of amberCells) ctx.fillRect(x, y, 1, 1);
  }

  // 2. Stars, fading in as the sky darkens.
  const starVis =
    (1 - smoothstep(-14, -5, sun.alt)) *
    (1 - 0.9 * smoothstep(0.3, 0.8, overcast));
  ctx.fillStyle = colors.star;

  if (starVis > 0.6) {
    ctx.globalAlpha = 0.18 * starVis;
    for (const [ra, dec] of FAINT_STARS) {
      const h = toHorizontal(ra, dec, date);
      if (!inView(h.alt, h.az) || h.alt < 6) continue;
      const p = project(h.alt, h.az);
      ctx.fillRect(Math.floor(p.x), Math.floor(p.y), 1, 1);
    }
  }

  const magLimit = -1.5 + starVis * 5;
  BRIGHT_STARS.forEach(([ra, dec, mag], i) => {
    if (mag > magLimit) return;
    const h = toHorizontal(ra, dec, date);
    if (!inView(h.alt, h.az) || h.alt < 2) return;

    const x = Math.floor(project(h.alt, h.az).x);
    const y = Math.floor(project(h.alt, h.az).y);
    const base = mag < 0.5 ? 1 : mag < 1.5 ? 0.75 : 0.5;
    const dim = i === twinkle ? 0.35 : 1;

    ctx.globalAlpha = base * dim * starVis;
    ctx.fillRect(x, y, 1, 1);

    if (mag < 0 && starVis > 0.8) {
      ctx.globalAlpha = 0.3 * dim;
      ctx.fillRect(x - 1, y, 1, 1);
      ctx.fillRect(x + 1, y, 1, 1);
      ctx.fillRect(x, y - 1, 1, 1);
      ctx.fillRect(x, y + 1, 1, 1);
    }
  });

  // 3. Moon, drawn with its real phase. The dark limb keeps a faint earthshine.
  if (inView(moon.alt, moon.az)) {
    const c = project(moon.alt, moon.az);
    const R = 3.5;
    const k = Math.cos(moon.elongation * (Math.PI / 180));
    const waxing = moon.elongation < 180;
    const strength = (0.25 + 0.75 * (1 - day)) * (1 - 0.8 * overcast);

    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const nx = (dx + 0.5) / R;
        const ny = (dy + 0.5) / R;
        if (nx * nx + ny * ny > 1) continue;

        const limb = Math.sqrt(1 - ny * ny);
        const lit = waxing ? nx > k * limb : nx < -k * limb;
        const x = Math.floor(c.x) + dx;
        const y = Math.floor(c.y) + dy;

        if (lit) {
          ctx.globalAlpha = 0.85 * strength;
          ctx.fillRect(x, y, 1, 1);
        } else if ((x + y) % 2 === 0) {
          ctx.globalAlpha = 0.12 * strength;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  // 4. Sun: the only amber object in the sky.
  if (inView(sun.alt, sun.az) && overcast < 0.85) {
    ctx.fillStyle = colors.sun;
    ctx.globalAlpha = 0.85;
    const cx = Math.floor(sunXY.x);
    const cy = Math.floor(sunXY.y);
    SUN_SPRITE.forEach((row, dy) => {
      [...row].forEach((cell, dx) => {
        const y = cy + dy - 2;
        if (cell === "#" && y < rows) ctx.fillRect(cx + dx - 2, y, 1, 1);
      });
    });
  }

  // 5. Rain: short streaks falling along the same slant as the site's hatch pattern.
  if (weather.rain) {
    const heavy = weather.rain === 2;
    const count = Math.round(cols * (heavy ? 0.3 : 0.12));
    const len = heavy ? 4 : 3;
    const span = rows + len;

    ctx.fillStyle = colors.star;
    ctx.globalAlpha = heavy ? 0.45 : 0.35;

    for (let i = 0; i < count; i++) {
      const speed = (heavy ? 2 : 1) + Math.floor(hash(i, 3) * 2);
      const head = Math.floor((hash(i, 2) * span + frame * speed) % span);
      const start = Math.floor(hash(i, 1) * (cols + rows));
      for (let k = 0; k < len; k++) {
        const y = head - k;
        if (y >= 0 && y < rows) ctx.fillRect(start - y, y, 1, 1);
      }
    }
  }

  ctx.globalAlpha = 1;
}

export function PuneSky({ className }: { className?: string }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const starRef = useRef<HTMLSpanElement>(null);
  const sunRef = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrapper || !canvas || !ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let cols = 0;
    let rows = 0;
    let twinkle = -1;
    let visible = true;
    let weather = getWeatherPreset() ?? CLEAR_WEATHER;
    let frame = 0;
    let drift = 0;
    let loop: number | undefined;
    const now = getNow();
    const fixed = now.fixed;
    let date = now.date;

    const readColors = (): Colors => ({
      dot: getComputedStyle(dotRef.current!).color,
      star: getComputedStyle(starRef.current!).color,
      sun: getComputedStyle(sunRef.current!).color,
    });

    const render = () => {
      if (!cols || !rows) return;
      draw(ctx, cols, rows, date, readColors(), twinkle, weather, frame, drift);
    };

    const resize = () => {
      const { width, height } = wrapper.getBoundingClientRect();
      cols = Math.ceil(width / PX);
      rows = Math.ceil(height / PX);
      canvas.width = cols;
      canvas.height = rows;
      canvas.style.width = `${cols * PX}px`;
      canvas.style.height = `${rows * PX}px`;
      render();
    };

    const tickClock = () => {
      if (!fixed) date = new Date();
      setLabel(describe(date, weather));
      render();
    };

    resize();
    tickClock();
    setReady(true);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrapper);

    // Re-draw when the theme flips so the dots pick up the new palette.
    const themeObserver = new MutationObserver(render);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    intersection.observe(wrapper);

    const clock = window.setInterval(tickClock, 30_000);

    // Rain falls at ~9fps; otherwise only a star blinks now and then and
    // clouds creep along a pixel every few seconds.
    const startLoop = () => {
      window.clearInterval(loop);
      if (reducedMotion) return;
      const raining = weather.rain > 0;
      const interval = raining ? 110 : 450;

      loop = window.setInterval(() => {
        if (!visible || document.hidden) return;
        if (raining) frame++;
        else
          twinkle =
            twinkle === -1
              ? Math.floor(Math.random() * BRIGHT_STARS.length)
              : -1;
        drift += interval / 4000;
        render();
      }, interval);
    };

    startLoop();

    const controller = new AbortController();
    if (!getWeatherPreset()) {
      fetch("/api/pune-weather", { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<Weather>) : null))
        .then((live) => {
          if (!live) return;
          weather = { ...CLEAR_WEATHER, ...live };
          tickClock();
          startLoop();
        })
        .catch(() => {});
    }

    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      intersection.disconnect();
      window.clearInterval(clock);
      window.clearInterval(loop);
      controller.abort();
    };
  }, []);

  return (
    <>
      <div
        ref={wrapperRef}
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 overflow-hidden bg-background transition-opacity duration-700",
          ready ? "opacity-100" : "opacity-0",
          className
        )}
      >
        <canvas ref={canvasRef} className="block [image-rendering:pixelated]" />
        <span
          ref={dotRef}
          className="hidden text-zinc-300 dark:text-zinc-700"
        />
        <span
          ref={starRef}
          className="hidden text-zinc-500 dark:text-zinc-300"
        />
        <span ref={sunRef} className="hidden text-brand" />
      </div>

      {label && <span className="sr-only">Pune local time {label}</span>}
      <SkyLabel label={label} />
    </>
  );
}

function SkyLabel({ label }: { label: string | null }) {
  return (
    <div
      aria-hidden
      className="relative line-clamp-1 bg-background pr-1.5 font-mono text-xs text-zinc-400 select-none max-sm:hidden dark:text-zinc-600"
    >
      ~/shreyas · Pune, IN{label ? ` · ${label}` : ""}
    </div>
  );
}
