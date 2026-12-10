import {
  DetailBukuOpenLibrary,
  FallbackDetailBuku,
  StatusBacaBuku,
} from "../../types/detailBuku";

const BASE_URL = "https://openlibrary.org";

interface RecordData {
  [key: string]: unknown;
}

interface SumberStatusBaca {
  idType: "olid" | "isbn";
  idValue: string;
}

export interface HasilDetailBuku {
  detail: DetailBukuOpenLibrary;
  sumberStatusBaca?: SumberStatusBaca;
}

const BATAS_WAKTU_STATUS_BACA_MS = 120000;

export class BukuTidakDitemukanError extends Error {
  constructor() {
    super("Buku tidak ditemukan di Open Library.");
    this.name = "BukuTidakDitemukanError";
  }
}

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
    : [];
}

function descriptionText(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (
    isRecord(value) &&
    typeof value.value === "string" &&
    value.value.trim()
  ) {
    return value.value.trim();
  }
  return undefined;
}

function positiveNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function yearFromDate(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const year = value.match(/\b\d{4}\b/)?.[0];
  return year ? Number(year) : undefined;
}

function statusBacaDariRespons(value: unknown): StatusBacaBuku {
  if (!isRecord(value) || !Array.isArray(value.items)) return "unknown";
  if (value.items.length === 0) return "unavailable";

  const exactItems = value.items.filter(
    (item): item is RecordData => isRecord(item) && item.match === "exact",
  );
  if (exactItems.length === 0) return "unavailable";

  const statuses = exactItems.map((item) =>
    typeof item.status === "string" ? item.status.toLowerCase() : "",
  );
  if (statuses.includes("full access")) return "fullAccess";
  if (statuses.includes("lendable")) return "lendable";
  if (statuses.includes("checked out")) return "checkedOut";
  if (statuses.includes("restricted")) return "unavailable";
  return "unknown";
}

export async function ambilStatusBaca(
  sumber?: SumberStatusBaca,
): Promise<StatusBacaBuku> {
  if (!sumber) return "unknown";

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    BATAS_WAKTU_STATUS_BACA_MS,
  );
  try {
    const response = await fetch(
      `${BASE_URL}/api/volumes/brief/${sumber.idType}/${encodeURIComponent(sumber.idValue)}.json`,
      { signal: controller.signal },
    );
    if (!response.ok) return "unknown";
    const data: unknown = await response.json();
    return statusBacaDariRespons(data);
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timeoutId);
  }
}

function sumberStatusBacaEdisi(
  edition?: RecordData,
): SumberStatusBaca | undefined {
  const editionId =
    typeof edition?.key === "string"
      ? edition.key.match(/^\/books\/([A-Za-z0-9_-]+)$/)?.[1]
      : undefined;
  const isbn = [
    ...stringList(edition?.isbn_13),
    ...stringList(edition?.isbn_10),
  ]
    .map((value) => value.replace(/[\s-]/g, ""))
    .find(Boolean);
  const idType = editionId ? "olid" : isbn ? "isbn" : undefined;
  const idValue = editionId ?? isbn;
  if (!idType || !idValue) return undefined;

  return { idType, idValue };
}

function languageNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const knownLanguages: Record<string, string> = {
    ara: "Arab",
    chi: "Mandarin",
    deu: "Jerman",
    eng: "Inggris",
    fas: "Persia",
    fra: "Prancis",
    fre: "Prancis",
    ind: "Indonesia",
    ita: "Italia",
    jpn: "Jepang",
    may: "Melayu",
    rus: "Rusia",
    spa: "Spanyol",
  };

  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.key !== "string") return [];
    const code = item.key.split("/").filter(Boolean).at(-1);
    if (!code) return [];
    return [knownLanguages[code] ?? code.toUpperCase()];
  });
}

async function ambilJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (response.status === 404) throw new BukuTidakDitemukanError();
  if (!response.ok) {
    throw new Error(`Open Library mengembalikan status ${response.status}`);
  }
  return response.json();
}

async function profilPenulisDariKunci(
  keys: string[],
  fallbackNames: string[] = [],
): Promise<{ id: string; name: string }[]> {
  const uniqueKeys = [...new Set(keys)].slice(0, 5);
  const results = await Promise.all(
    uniqueKeys.map(async (key, index) => {
      if (!/^\/authors\/[^/]+$/.test(key)) return undefined;
      try {
        const data = await ambilJson(`${BASE_URL}${key}.json`);
        const id = key.slice("/authors/".length);
        const name =
          isRecord(data) && typeof data.name === "string"
            ? data.name
            : fallbackNames[index];
        return name ? { id, name } : undefined;
      } catch {
        const id = key.slice("/authors/".length);
        const name = fallbackNames[index];
        return name ? { id, name } : undefined;
      }
    }),
  );
  return results.filter((author): author is { id: string; name: string } =>
    Boolean(author),
  );
}

export async function ambilDetailBuku(
  workId: string,
  fallback: FallbackDetailBuku = {},
): Promise<HasilDetailBuku> {
  if (!/^[A-Za-z0-9_-]+$/.test(workId)) throw new BukuTidakDitemukanError();

  const [workValue, editionsValue] = await Promise.all([
    ambilJson(`${BASE_URL}/works/${encodeURIComponent(workId)}.json`),
    ambilJson(
      `${BASE_URL}/works/${encodeURIComponent(workId)}/editions.json?limit=10`,
    ),
  ]);

  if (!isRecord(workValue)) throw new BukuTidakDitemukanError();
  const work = workValue;
  const editions =
    isRecord(editionsValue) && Array.isArray(editionsValue.entries)
      ? editionsValue.entries.filter(isRecord)
      : [];
  const edition = editions[0];

  const authorKeys = Array.isArray(work.authors)
    ? work.authors.flatMap((entry) => {
        if (!isRecord(entry) || !isRecord(entry.author)) return [];
        return typeof entry.author.key === "string" ? [entry.author.key] : [];
      })
    : [];
  const authorProfiles = await profilPenulisDariKunci(
    authorKeys,
    fallback.authorNames,
  );
  const authorNames = authorProfiles.map((author) => author.name);
  const coverIds = Array.isArray(work.covers)
    ? work.covers
        .map(positiveNumber)
        .filter((cover): cover is number => cover !== undefined)
    : [];
  const title = typeof work.title === "string" ? work.title : fallback.title;
  const description = descriptionText(work.description);

  if (!title) throw new BukuTidakDitemukanError();

  const editionLanguages = languageNames(edition?.languages);
  const editionIsbns = [
    ...stringList(edition?.isbn_13),
    ...stringList(edition?.isbn_10),
  ];
  const pageCount = positiveNumber(edition?.number_of_pages);

  return {
    detail: {
      title,
      authorNames:
        authorNames.length > 0 ? authorNames : (fallback.authorNames ?? []),
      authorProfiles,
      firstPublishYear:
        fallback.firstPublishYear ?? yearFromDate(work.first_publish_date),
      coverId: fallback.coverId ?? coverIds[0],
      description,
      publishers: stringList(edition?.publishers),
      pageCount,
      isbns: [...new Set(editionIsbns)],
      languages: editionLanguages,
      subjects: stringList(work.subjects),
    },
    sumberStatusBaca: sumberStatusBacaEdisi(edition),
  };
}
