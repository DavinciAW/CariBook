import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL = "https://openlibrary.org";
const KUNCI_CACHE = "@caribook:rating_work:";
const TTL_CACHE_MS = 7 * 24 * 60 * 60 * 1000;

export interface RatingWork {
  average: number;
  count: number;
}

interface CacheRatingWork {
  cachedAt: number;
  rating: RatingWork | null;
}

interface RecordData {
  [key: string]: unknown;
}

const requestAktif = new Map<string, Promise<RatingWork | null>>();

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRating(value: unknown): RatingWork | null {
  if (!isRecord(value) || !isRecord(value.summary)) return null;
  const { average, count } = value.summary;
  if (
    typeof average !== "number" ||
    !Number.isFinite(average) ||
    average < 0 ||
    average > 5 ||
    typeof count !== "number" ||
    !Number.isInteger(count) ||
    count <= 0
  ) {
    return null;
  }
  return { average, count };
}

function parseCache(value: unknown): CacheRatingWork | null {
  if (!isRecord(value) || typeof value.cachedAt !== "number") return null;
  if (value.rating === null) return { cachedAt: value.cachedAt, rating: null };
  const rating = parseRating({ summary: value.rating });
  return rating ? { cachedAt: value.cachedAt, rating } : null;
}

async function bacaCache(workId: string): Promise<CacheRatingWork | null> {
  try {
    const json = await AsyncStorage.getItem(`${KUNCI_CACHE}${workId}`);
    if (!json) return null;
    const cache = parseCache(JSON.parse(json) as unknown);
    if (!cache || Date.now() - cache.cachedAt > TTL_CACHE_MS) return null;
    return cache;
  } catch {
    return null;
  }
}

async function tulisCache(
  workId: string,
  rating: RatingWork | null,
): Promise<void> {
  try {
    const cache: CacheRatingWork = { cachedAt: Date.now(), rating };
    await AsyncStorage.setItem(
      `${KUNCI_CACHE}${workId}`,
      JSON.stringify(cache),
    );
  } catch {
    // Cache yang gagal ditulis tidak boleh menggagalkan tampilan detail buku.
  }
}

async function ambilRatingBaru(workId: string): Promise<RatingWork | null> {
  const response = await fetch(
    `${BASE_URL}/works/${encodeURIComponent(workId)}/ratings.json`,
  );
  if (!response.ok) {
    throw new Error(`Open Library mengembalikan status ${response.status}`);
  }
  const data: unknown = await response.json();
  const rating = parseRating(data);
  await tulisCache(workId, rating);
  return rating;
}

export async function ambilRatingWork(
  workId: string,
): Promise<RatingWork | null> {
  if (!/^[A-Za-z0-9_-]+$/.test(workId)) return null;

  const cache = await bacaCache(workId);
  if (cache) return cache.rating;

  const requestBerjalan = requestAktif.get(workId);
  if (requestBerjalan) return requestBerjalan;

  const request = ambilRatingBaru(workId).finally(() => {
    requestAktif.delete(workId);
  });
  requestAktif.set(workId, request);
  return request;
}
