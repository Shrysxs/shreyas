export type Weather = {
  /** 0 = dry, 1 = light rain or drizzle, 2 = heavy rain. */
  rain: 0 | 1 | 2;
  /** Cloud cover from 0 to 1. */
  cloud: number;
  fog: boolean;
  storm: boolean;
};

export const CLEAR_WEATHER: Weather = {
  rain: 0,
  cloud: 0,
  fog: false,
  storm: false,
};

/** Maps a WMO weather code (as used by Open-Meteo) to what the sky draws. */
export function fromWeatherCode(code: number, cloud: number): Weather {
  const weather: Weather = { ...CLEAR_WEATHER, cloud };

  if (code === 45 || code === 48) weather.fog = true;
  if ((code >= 51 && code <= 61) || code === 80) weather.rain = 1;
  if ((code >= 63 && code <= 67) || code === 81 || code === 82)
    weather.rain = 2;
  if (code >= 95) {
    weather.rain = 2;
    weather.storm = true;
  }
  if (weather.rain) weather.cloud = Math.max(weather.cloud, 0.85);

  return weather;
}

/** Preview overrides via `?w=`, e.g. `?w=rain`. */
export const WEATHER_PRESETS: Record<string, Weather> = {
  clear: CLEAR_WEATHER,
  cloudy: { ...CLEAR_WEATHER, cloud: 0.9 },
  fog: { ...CLEAR_WEATHER, cloud: 0.6, fog: true },
  drizzle: { ...CLEAR_WEATHER, cloud: 0.85, rain: 1 },
  rain: { ...CLEAR_WEATHER, cloud: 0.95, rain: 2 },
  storm: { ...CLEAR_WEATHER, cloud: 1, rain: 2, storm: true },
};

export function describeWeather(weather: Weather) {
  if (weather.storm) return "thunderstorm";
  if (weather.rain === 2) return "rain";
  if (weather.rain === 1) return "drizzle";
  if (weather.fog) return "fog";
  if (weather.cloud > 0.85) return "overcast";
  return null;
}
