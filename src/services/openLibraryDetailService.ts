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

export interface HasilStatusBaca {
  status: StatusBacaBuku;
  editionId?: string;
  archiveIdentifier?: string;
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

function statusBacaDariRespons(
  value: unknown,
): Pick<HasilStatusBaca, "status" | "editionId" | "archiveIdentifier"> {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    return { status: "unknown" };
  }
  if (value.items.length === 0) return { status: "unavailable" };

  const matchedItems = value.items.filter(
    (item): item is RecordData =>
      isRecord(item) && (item.match === "exact" || item.match === "similar"),
  );
  if (matchedItems.length === 0) return { status: "unknown" };

  const prioritasStatus: [string, StatusBacaBuku][] = [
    ["full access", "fullAccess"],
    ["lendable", "lendable"],
    ["checked out", "checkedOut"],
    ["restricted", "unavailable"],
  ];
  const itemTerpilih = prioritasStatus.flatMap(([label, status]) => {
    const item = matchedItems.find(
      (candidate) =>
        typeof candidate.status === "string" &&
        candidate.status.toLowerCase() === label,
    );
    return item ? [{ item, status }] : [];
  })[0];
  if (!itemTerpilih) return { status: "unknown" };

  const editionId =
    typeof itemTerpilih.item["ol-edition-id"] === "string" &&
    /^OL[A-Za-z0-9]+M$/.test(itemTerpilih.item["ol-edition-id"])
      ? itemTerpilih.item["ol-edition-id"]
      : undefined;
  let archiveIdentifier: string | undefined;
  if (
    itemTerpilih.status === "fullAccess" &&
    typeof itemTerpilih.item.itemURL === "string"
  ) {
    try {
      const url = new URL(itemTerpilih.item.itemURL);
      if (
        url.hostname === "archive.org" ||
        url.hostname === "www.archive.org"
      ) {
        archiveIdentifier = url.pathname.match(
          /^\/stream\/([A-Za-z0-9._-]+)\/?$/,
        )?.[1];
      }
    } catch {
      archiveIdentifier = undefined;
    }
  }

  return {
    status: itemTerpilih.status,
    editionId,
    archiveIdentifier,
  };
}

export async function ambilStatusBaca(
  sumber?: SumberStatusBaca,
): Promise<HasilStatusBaca> {
  if (!sumber) return { status: "unknown" };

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
    if (!response.ok) return { status: "unknown" };
    const data: unknown = await response.json();
    return statusBacaDariRespons(data);
  } catch {
    return { status: "unknown" };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function ambilPreviewTeks(
  archiveIdentifier: string,
): Promise<string> {
  if (!/^[A-Za-z0-9._-]+$/.test(archiveIdentifier)) {
    throw new Error("Sumber teks tidak valid.");
  }

  const metadataResponse = await fetch(
    `https://archive.org/metadata/${encodeURIComponent(archiveIdentifier)}/files`,
  );
  if (!metadataResponse.ok)
    throw new Error("Daftar file bacaan tidak tersedia.");

  const metadata: unknown = await metadataResponse.json();
  const files = isRecord(metadata)
    ? Array.isArray(metadata.result)
      ? metadata.result.filter(isRecord)
      : Array.isArray(metadata.files)
        ? metadata.files.filter(isRecord)
        : []
    : [];
  const textFile =
    files.find(
      (file) =>
        typeof file.name === "string" &&
        (file.format === "DjVuTXT" || /_djvu\.txt$/i.test(file.name)),
    ) ??
    files.find(
      (file) =>
        typeof file.name === "string" &&
        /\.txt$/i.test(file.name) &&
        !/(?:searchtext|\.log|_meta)/i.test(file.name),
    );
  if (typeof textFile?.name !== "string") {
    throw new Error("Teks bacaan tidak tersedia untuk item ini.");
  }

  const textResponse = await fetch(
    `https://archive.org/download/${encodeURIComponent(archiveIdentifier)}/${encodeURIComponent(textFile.name)}`,
  );
  if (!textResponse.ok) throw new Error("Teks bacaan tidak dapat dimuat.");
  return (await textResponse.text()).replace(/\s+/g, " ").trim();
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
