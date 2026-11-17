import AsyncStorage from "@react-native-async-storage/async-storage";
import { BukuFavorit } from "../../types/buku";

const KUNCI_PENYIMPANAN = "@caribook:buku_favorit";

export async function ambilFavoritBuku(): Promise<BukuFavorit[]> {
  const json = await AsyncStorage.getItem(KUNCI_PENYIMPANAN);
  if (!json) return [];

  const data: unknown = JSON.parse(json);
  if (!Array.isArray(data)) return [];
  return data.filter(
    (buku): buku is BukuFavorit =>
      typeof buku?.key === "string" && typeof buku?.title === "string",
  );
}

export async function simpanFavoritBuku(buku: BukuFavorit[]): Promise<void> {
  await AsyncStorage.setItem(KUNCI_PENYIMPANAN, JSON.stringify(buku));
}
