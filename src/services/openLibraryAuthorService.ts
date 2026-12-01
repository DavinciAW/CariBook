import {
  HalamanKaryaAuthor,
  ProfilAuthorOpenLibrary,
} from "../../types/author";
import { BukuOpenLibrary } from "../../types/buku";

const BASE_URL = "https://openlibrary.org";
export const JUMLAH_KARYA_PER_HALAMAN = 10;

interface RecordData {
  [key: string]: unknown;
}

export class AuthorTidakDitemukanError extends Error {
  constructor() {
    super("Data author tidak tersedia.");
    this.name = "AuthorTidakDitemukanError";
  }
}

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalText(value: unknown): string | undefined {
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

function positivePhotoId(value: unknown): number | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.find(
    (photo): photo is number =>
      typeof photo === "number" && Number.isInteger(photo) && photo > 0,
  );
}

function authorId(value: string): string {
  const normalized = value.replace(/^\/authors\//, "");
  if (!/^[A-Za-z0-9_-]+$/.test(normalized)) {
    throw new AuthorTidakDitemukanError();
  }
  return normalized;
}

async function ambilJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (response.status === 404) throw new AuthorTidakDitemukanError();
  if (!response.ok) {
    throw new Error(`Open Library mengembalikan status ${response.status}`);
  }
  return response.json();
}

export async function ambilProfilAuthor(
  id: string,
): Promise<ProfilAuthorOpenLibrary> {
  const validId = authorId(id);
  const data = await ambilJson(`${BASE_URL}/authors/${validId}.json`);
  if (!isRecord(data)) throw new AuthorTidakDitemukanError();

  const name =
    optionalText(data.name) ??
    optionalText(data.personal_name) ??
    optionalText(data.fuller_name);
  const birthDate = optionalText(data.birth_date);
  const deathDate = optionalText(data.death_date);
  const biography = optionalText(data.bio);
  const photoId = positivePhotoId(data.photos);
  if (!name && !birthDate && !deathDate && !biography && !photoId) {
    throw new AuthorTidakDitemukanError();
  }

  return {
    id: validId,
    name,
    birthDate,
    deathDate,
    biography,
    photoId,
  };
}

export async function ambilKaryaAuthor(
  id: string,
  page: number,
  authorName?: string,
): Promise<HalamanKaryaAuthor> {
  const validId = authorId(id);
  const offset = Math.max(0, page - 1) * JUMLAH_KARYA_PER_HALAMAN;
  const params = new URLSearchParams({
    limit: String(JUMLAH_KARYA_PER_HALAMAN),
    offset: String(offset),
  });
  const data = await ambilJson(
    `${BASE_URL}/authors/${validId}/works.json?${params.toString()}`,
  );
  if (!isRecord(data)) return { books: [], total: 0 };

  const entries = Array.isArray(data.entries) ? data.entries : [];
  const books = entries.flatMap((entry): BukuOpenLibrary[] => {
    if (!isRecord(entry) || typeof entry.title !== "string") return [];
    const key =
      typeof entry.key === "string" &&
      /^\/works\/[A-Za-z0-9_-]+$/.test(entry.key)
        ? entry.key
        : undefined;
    const covers = Array.isArray(entry.covers) ? entry.covers : [];
    const coverId = covers.find(
      (cover): cover is number =>
        typeof cover === "number" && Number.isInteger(cover) && cover > 0,
    );

    return [
      {
        key,
        title: entry.title,
        author_name: authorName ? [authorName] : undefined,
        cover_i: coverId,
      },
    ];
  });

  return {
    books,
    total:
      typeof data.size === "number" && Number.isFinite(data.size)
        ? Math.max(0, data.size)
        : books.length,
  };
}
