import { BukuOpenLibrary } from "../../types/buku";

const BASE_URL = "https://openlibrary.org/search.json";

interface ResponsPencarianOpenLibrary {
  docs?: unknown;
}

function parseBuku(data: ResponsPencarianOpenLibrary): BukuOpenLibrary[] {
  if (!Array.isArray(data.docs)) return [];

  return data.docs.flatMap((item): BukuOpenLibrary[] => {
    if (!item || typeof item !== "object") return [];

    const record = item as Record<string, unknown>;
    if (typeof record.title !== "string") return [];

    return [
      {
        key: typeof record.key === "string" ? record.key : undefined,
        title: record.title,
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
          typeof record.cover_i === "number" &&
          Number.isFinite(record.cover_i) &&
          record.cover_i > 0
            ? record.cover_i
            : undefined,
        edition_count:
          typeof record.edition_count === "number" &&
          Number.isFinite(record.edition_count)
            ? record.edition_count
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

export async function cariBuku(kueri: string): Promise<BukuOpenLibrary[]> {
  const params = new URLSearchParams({
    q: kueri,
    fields: "key,title,author_name,first_publish_year,cover_i,edition_count",
    limit: "20",
  });
  return ambilHasilPencarian(params);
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
