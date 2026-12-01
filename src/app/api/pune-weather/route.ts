import { PUNE } from "@/features/profile/components/pune-sky/astro";
import {
  CLEAR_WEATHER,
  fromWeatherCode,
} from "@/features/profile/components/pune-sky/weather";

// Served from cache and refreshed at most every 30 minutes,
// so Open-Meteo sees one request per half hour however many people visit.
export const revalidate = 1800;

const URL = `https://api.open-meteo.com/v1/forecast?latitude=${PUNE.lat}&longitude=${PUNE.lon}&current=weather_code,cloud_cover&timezone=Asia%2FKolkata`;

export async function GET() {
  try {
    const res = await fetch(URL, { next: { revalidate } });
    if (!res.ok) throw new Error(`Open-Meteo responded ${res.status}`);

    const data = (await res.json()) as {
      current?: { weather_code?: number; cloud_cover?: number };
    };
    const code = data.current?.weather_code ?? 0;
    const cloud = (data.current?.cloud_cover ?? 0) / 100;

    return Response.json(fromWeatherCode(code, cloud));
  } catch {
    return Response.json(CLEAR_WEATHER, {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  }
}
