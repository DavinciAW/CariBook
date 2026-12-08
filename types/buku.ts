export interface BukuOpenLibrary {
  key?: string;
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  edition_count?: number;
  language?: string[];
}

export interface BukuFavorit extends BukuOpenLibrary {
  key: string;
}
