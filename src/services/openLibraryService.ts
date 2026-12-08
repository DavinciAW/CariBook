import { BukuOpenLibrary } from "../../types/buku";

const BASE_URL = "https://openlibrary.org/search.json";
const FIELDS_PENCARIAN =
  "key,title,author_name,first_publish_year,cover_i,edition_count";

export const BATAS_BUKU_PER_HALAMAN = 20;
export const BATAS_HALAMAN_PENCARIAN = 5;
export const BATAS_BUKU_UNIK_PENCARIAN = 100;

export interface KriteriaPencarianLanjutan {
  judul?: string;
  penulis?: string;
  penerbit?: string;
  isbn?: string;
  bahasa?: "ind" | "eng" | "jpn" | "chi" | "lainnya";
}

interface ResponsPencarianOpenLibrary {
  docs?: unknown;
}

function parseBuku(data: ResponsPencarianOpenLibrary): BukuOpenLibrary[] {
  if (!Array.isArray(data.docs)) return [];

  return data.docs.flatMap((item): BukuOpenLibrary[] => {
    if (!item || typeof item !== "object") return [];

    const record = item as Record<string, unknown>;
    const edisiContainer = record.editions;
    const edisiPertama =
      edisiContainer && typeof edisiContainer === "object"
        ? (edisiContainer as { docs?: unknown }).docs
        : undefined;
    const edisiTerpilih =
      Array.isArray(edisiPertama) && edisiPertama[0]
        ? (edisiPertama[0] as Record<string, unknown>)
        : undefined;
    const judul =
      typeof edisiTerpilih?.title === "string"
        ? edisiTerpilih.title
        : record.title;
    const coverId = edisiTerpilih?.cover_i ?? record.cover_i;
    if (typeof judul !== "string") return [];

    return [
      {
        key: typeof record.key === "string" ? record.key : undefined,
        title: judul,
        author_name: Array.isArray(record.author_name)
          ? record.author_name.filter(
              (author): author is string => typeof author === "string",
            )
          : undefined,
        first_publish_year:
          typeof record.first_publish_year === "number" &&
          Number.isFinite(record.first_publish_year)
            ? record.first_publish_year
            : undefined,
        cover_i:
          typeof coverId === "number" && Number.isFinite(coverId) && coverId > 0
            ? coverId
            : undefined,
        edition_count:
          typeof record.edition_count === "number" &&
          Number.isFinite(record.edition_count)
            ? record.edition_count
            : undefined,
        language: Array.isArray(record.language)
          ? record.language.filter(
              (language): language is string => typeof language === "string",
            )
          : undefined,
      },
    ];
  });
}

async function ambilHasilPencarian(
  params: URLSearchParams,
): Promise<BukuOpenLibrary[]> {
  const response = await fetch(`${BASE_URL}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Open Library mengembalikan status ${response.status}`);
  }

  const data = (await response.json()) as ResponsPencarianOpenLibrary;
  return parseBuku(data);
}

async function ambilKumpulanTerbatas(
  buatParams: (halaman: number) => URLSearchParams,
): Promise<BukuOpenLibrary[]> {
  const hasilUnik = new Map<string, BukuOpenLibrary>();

  for (let halaman = 1; halaman <= BATAS_HALAMAN_PENCARIAN; halaman += 1) {
    const kandidat = await ambilHasilPencarian(buatParams(halaman));
    if (kandidat.length === 0) break;

    for (const buku of kandidat) {
      const workId = buku.key?.match(/^\/works\/([^/]+)$/)?.[1];
      if (!workId) continue;

      const workKey = `/works/${workId}`;
      if (!hasilUnik.has(workKey)) {
        hasilUnik.set(workKey, { ...buku, key: workKey });
      }
      if (hasilUnik.size >= BATAS_BUKU_UNIK_PENCARIAN) break;
    }

    if (hasilUnik.size >= BATAS_BUKU_UNIK_PENCARIAN) break;
  }

  return Array.from(hasilUnik.values());
}

export async function cariBuku(kueri: string): Promise<BukuOpenLibrary[]> {
  return ambilKumpulanTerbatas(
    (halaman) =>
      new URLSearchParams({
        q: kueri,
        fields: FIELDS_PENCARIAN,
        limit: String(BATAS_BUKU_PER_HALAMAN),
        page: String(halaman),
      }),
  );
}

export async function cariBukuPerHalaman(
  kueri: string,
  halaman = 1,
): Promise<BukuOpenLibrary[]> {
  const halamanValid = Math.min(
    BATAS_HALAMAN_PENCARIAN,
    Math.max(1, Math.floor(halaman)),
  );
  const params = new URLSearchParams({
    q: kueri,
    fields: FIELDS_PENCARIAN,
    limit: String(BATAS_BUKU_PER_HALAMAN),
    page: String(halamanValid),
  });
  const kandidat = await ambilHasilPencarian(params);
  const hasilUnik = new Map<string, BukuOpenLibrary>();

  for (const buku of kandidat) {
    const workId = buku.key?.match(/^\/works\/([^/]+)$/)?.[1];
    if (!workId) continue;

    const workKey = `/works/${workId}`;
    if (!hasilUnik.has(workKey)) {
      hasilUnik.set(workKey, { ...buku, key: workKey });
    }
  }

  return Array.from(hasilUnik.values()).slice(0, BATAS_BUKU_PER_HALAMAN);
}

function escapeKueriSolr(value: string): string {
  return value.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, "\\$&");
}

export async function cariBukuLanjutan(
  kriteria: KriteriaPencarianLanjutan,
): Promise<BukuOpenLibrary[]> {
  const klausa: string[] = [];
  const judul = kriteria.judul?.trim();
  const penulis = kriteria.penulis?.trim();
  const penerbit = kriteria.penerbit?.trim();
  const isbn = kriteria.isbn?.replace(/[\s-]/g, "");

  if (judul) klausa.push(`title:"${escapeKueriSolr(judul)}"`);
  if (penulis) klausa.push(`author:"${escapeKueriSolr(penulis)}"`);
  if (penerbit) klausa.push(`publisher:"${escapeKueriSolr(penerbit)}"`);
  if (isbn) klausa.push(`isbn:${escapeKueriSolr(isbn)}`);

  if (kriteria.bahasa && kriteria.bahasa !== "lainnya") {
    klausa.push(`language:${kriteria.bahasa}`);
  } else if (kriteria.bahasa === "lainnya") {
    const filterBahasaLain =
      "-language:ind AND -language:eng AND -language:jpn AND -language:chi";
    if (klausa.length > 0) klausa.push(filterBahasaLain);

    if (klausa.length === 0) {
      const kandidat = await ambilKumpulanTerbatas(
        (halaman) =>
          new URLSearchParams({
            q: "*:*",
            sort: "random",
            fields: `${FIELDS_PENCARIAN},language`,
            limit: String(BATAS_BUKU_PER_HALAMAN),
            page: String(halaman),
          }),
      );
      const bahasaUtama = new Set(["ind", "eng", "jpn", "chi"]);
      return kandidat.filter(
        (buku) =>
          buku.language?.some((language) => !bahasaUtama.has(language)) ??
          false,
      );
    }
  }

  const query = klausa.join(" AND ");
  const hasil = await ambilKumpulanTerbatas((halaman) => {
    const params = new URLSearchParams({
      q: query,
      fields: kriteria.bahasa
        ? `${FIELDS_PENCARIAN},editions`
        : FIELDS_PENCARIAN,
      limit: String(BATAS_BUKU_PER_HALAMAN),
      page: String(halaman),
    });
    if (
      kriteria.bahasa &&
      klausa.length === 1 &&
      klausa[0].startsWith("language:")
    ) {
      params.set("sort", "random");
    }
    return params;
  });

  return hasil;
}

export async function ambilRekomendasiBukuAcak(): Promise<BukuOpenLibrary[]> {
  const params = new URLSearchParams({
    q: "*:*",
    sort: "random",
    fields: "key,title,author_name,first_publish_year,cover_i",
    limit: "40",
  });
  const kandidat = await ambilHasilPencarian(params);
  const bukuValid = kandidat.filter((buku) =>
    /^\/works\/[A-Za-z0-9_-]+$/.test(buku.key ?? ""),
  );

  for (let index = bukuValid.length - 1; index > 0; index -= 1) {
    const indexAcak = Math.floor(Math.random() * (index + 1));
    [bukuValid[index], bukuValid[indexAcak]] = [
      bukuValid[indexAcak],
      bukuValid[index],
    ];
  }

  return bukuValid.slice(0, 20);
}
