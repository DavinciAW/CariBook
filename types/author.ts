import { BukuOpenLibrary } from "./buku";

export interface ProfilAuthorOpenLibrary {
  id: string;
  name?: string;
  birthDate?: string;
  deathDate?: string;
  biography?: string;
  photoId?: number;
}

export interface HalamanKaryaAuthor {
  books: BukuOpenLibrary[];
  total: number;
}
