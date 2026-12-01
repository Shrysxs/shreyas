/**
 * Low-precision astronomy for the Pune sky header.
 * Accurate to well under a degree for the sun and ~1° for the moon,
 * which is far below one sky pixel.
 */

const RAD = Math.PI / 180;

export const PUNE = { lat: 18.5204, lon: 73.8567 };

export type Horizontal = { alt: number; az: number };

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Days since J2000.0 (2000-01-01T12:00Z). */
function daysSinceJ2000(date: Date) {
  return date.getTime() / 86_400_000 - 10_957.5;
}

function obliquity(d: number) {
  return 23.439 - 0.0000004 * d;
}

/** Converts equatorial coordinates (degrees) to altitude/azimuth (degrees, azimuth from north towards east). */
export function toHorizontal(
  raDeg: number,
  decDeg: number,
  date: Date,
  lat = PUNE.lat,
  lon = PUNE.lon
): Horizontal {
  const d = daysSinceJ2000(date);
  const gmst = mod(280.46061837 + 360.98564736629 * d, 360);
  const hourAngle = (gmst + lon - raDeg) * RAD;
  const phi = lat * RAD;
  const dec = decDeg * RAD;

  const sinAlt =
    Math.sin(phi) * Math.sin(dec) +
    Math.cos(phi) * Math.cos(dec) * Math.cos(hourAngle);
  const alt = Math.asin(sinAlt) / RAD;
  const az =
    Math.atan2(
      Math.sin(hourAngle),
      Math.cos(hourAngle) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)
    ) /
      RAD +
    180;

  return { alt, az: mod(az, 360) };
}

function sunEcliptic(d: number) {
  const L = mod(280.46 + 0.9856474 * d, 360);
  const g = mod(357.528 + 0.9856003 * d, 360) * RAD;
  return mod(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), 360);
}

export function sunPosition(date: Date): Horizontal {
  const d = daysSinceJ2000(date);
  const lambda = sunEcliptic(d) * RAD;
  const eps = obliquity(d) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  return toHorizontal(ra / RAD, dec / RAD, date);
}

export type Moon = Horizontal & {
  /** Sun–moon elongation in degrees: 0 new, 90 first quarter, 180 full, 270 last quarter. */
  elongation: number;
  phaseName: string;
};

export function moonPosition(date: Date): Moon {
  const d = daysSinceJ2000(date);
  const L = mod(218.316 + 13.176396 * d, 360);
  const M = mod(134.963 + 13.064993 * d, 360) * RAD;
  const F = mod(93.272 + 13.22935 * d, 360) * RAD;

  const lonDeg = mod(L + 6.289 * Math.sin(M), 360);
  const lambda = lonDeg * RAD;
  const beta = 5.128 * Math.sin(F) * RAD;
  const eps = obliquity(d) * RAD;

  const ra = Math.atan2(
    Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps),
    Math.cos(lambda)
  );
  const dec = Math.asin(
    Math.sin(beta) * Math.cos(eps) +
      Math.cos(beta) * Math.sin(eps) * Math.sin(lambda)
  );

  const elongation = mod(lonDeg - sunEcliptic(d), 360);

  return {
    ...toHorizontal(ra / RAD, dec / RAD, date),
    elongation,
    phaseName: phaseName(elongation),
  };
}

function phaseName(e: number) {
  if (e < 10 || e >= 350) return "new moon";
  if (e < 80) return "waxing crescent";
  if (e < 100) return "first quarter";
  if (e < 170) return "waxing gibbous";
  if (e < 190) return "full moon";
  if (e < 260) return "waning gibbous";
  if (e < 280) return "last quarter";
  return "waning crescent";
}

/** Bright stars: [right ascension°, declination°, magnitude]. */
export const BRIGHT_STARS: ReadonlyArray<readonly [number, number, number]> = [
  [101.287, -16.716, -1.46], // Sirius
  [95.988, -52.696, -0.74], // Canopus
  [213.915, 19.182, -0.05], // Arcturus
  [279.234, 38.784, 0.03], // Vega
  [79.172, 45.998, 0.08], // Capella
  [78.634, -8.202, 0.13], // Rigel
  [114.825, 5.225, 0.34], // Procyon
  [24.429, -57.237, 0.46], // Achernar
  [88.793, 7.407, 0.5], // Betelgeuse
  [210.956, -60.373, 0.61], // Hadar
  [297.696, 8.868, 0.76], // Altair
  [186.65, -63.099, 0.77], // Acrux
  [68.98, 16.509, 0.85], // Aldebaran
  [247.352, -26.432, 0.96], // Antares
  [201.298, -11.161, 0.97], // Spica
  [116.329, 28.026, 1.14], // Pollux
  [344.413, -29.622, 1.16], // Fomalhaut
  [310.358, 45.28, 1.25], // Deneb
  [191.93, -59.689, 1.25], // Mimosa
  [152.093, 11.967, 1.35], // Regulus
  [104.656, -28.972, 1.5], // Adhara
  [113.65, 31.888, 1.58], // Castor
  [263.402, -37.104, 1.62], // Shaula
  [187.791, -57.113, 1.63], // Gacrux
  [81.283, 6.35, 1.64], // Bellatrix
  [81.573, 28.608, 1.65], // Elnath
  [84.053, -1.202, 1.69], // Alnilam
  [85.19, -1.943, 1.77], // Alnitak
  [83.002, -0.299, 2.23], // Mintaka
  [86.939, -9.67, 2.06], // Saiph
  [193.507, 55.96, 1.76], // Alioth
  [165.932, 61.751, 1.79], // Dubhe
  [206.885, 49.313, 1.86], // Alkaid
  [200.981, 54.925, 2.23], // Mizar
  [165.46, 56.383, 2.37], // Merak
  [178.457, 53.695, 2.44], // Phecda
  [183.857, 57.033, 3.31], // Megrez
  [51.081, 49.861, 1.79], // Mirfak
  [276.043, -34.385, 1.85], // Kaus Australis
  [283.816, -26.297, 2.05], // Nunki
  [107.098, -26.393, 1.83], // Wezen
  [264.33, -42.998, 1.86], // Sargas
  [89.882, 44.947, 1.9], // Menkalinan
  [99.428, 16.399, 1.92], // Alhena
  [306.412, -56.735, 1.94], // Peacock
  [37.955, 89.264, 1.98], // Polaris
  [95.675, -17.956, 1.98], // Mirzam
  [141.897, -8.659, 1.98], // Alphard
  [31.793, 23.462, 2.0], // Hamal
  [47.042, 40.956, 2.1], // Algol
  [177.265, 14.572, 2.11], // Denebola
  [263.734, 12.56, 2.07], // Rasalhague
  [154.993, 19.842, 2.08], // Algieba
  [305.557, 40.257, 2.23], // Sadr
  [240.083, -22.622, 2.29], // Dschubba
  [241.359, -19.806, 2.62], // Acrab
  [252.541, -34.293, 2.29], // Larawag
  [10.127, 56.537, 2.24], // Schedar
  [2.295, 59.15, 2.28], // Caph
  [14.177, 60.717, 2.47], // Navi
  [21.454, 60.235, 2.68], // Ruchbah
  [2.097, 29.091, 2.06], // Alpheratz
  [345.944, 28.083, 2.42], // Scheat
  [346.19, 15.205, 2.49], // Markab
  [3.309, 15.184, 2.83], // Algenib
  [56.871, 24.105, 2.87], // Alcyone (Pleiades)
];

/** Deterministic faint background stars spread evenly over the celestial sphere. */
export const FAINT_STARS: ReadonlyArray<readonly [number, number]> = (() => {
  let seed = 0x5eed;
  const rand = () => {
    seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  return Array.from({ length: 160 }, () => {
    const ra = rand() * 360;
    const dec = Math.asin(2 * rand() - 1) / RAD;
    return [ra, dec] as const;
  });
})();
