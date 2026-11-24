import AsyncStorage from "@react-native-async-storage/async-storage";

const KUNCI_PENYIMPANAN = "@caribook:riwayat_pencarian_buku";
const BATAS_RIWAYAT = 3;

export async function ambilRiwayatBuku(): Promise<string[]> {
  const json = await AsyncStorage.getItem(KUNCI_PENYIMPANAN);
  if (!json) return [];

  const data: unknown = JSON.parse(json);
  if (!Array.isArray(data)) return [];
  return data
    .filter(
      (kueri): kueri is string =>
        typeof kueri === "string" && Boolean(kueri.trim()),
    )
    .slice(0, BATAS_RIWAYAT);
}

export async function simpanKueriBuku(kueri: string): Promise<string[]> {
  const riwayat = await ambilRiwayatBuku();
  const kueriBersih = kueri.trim();
  const riwayatBaru = [
    kueriBersih,
    ...riwayat.filter(
      (item) => item.toLocaleLowerCase() !== kueriBersih.toLocaleLowerCase(),
    ),
  ].slice(0, BATAS_RIWAYAT);

  await AsyncStorage.setItem(KUNCI_PENYIMPANAN, JSON.stringify(riwayatBaru));
  return riwayatBaru;
}

export async function hapusKueriBuku(kueri: string): Promise<string[]> {
  const riwayatBaru = (await ambilRiwayatBuku()).filter(
    (item) => item !== kueri,
  );
  await AsyncStorage.setItem(KUNCI_PENYIMPANAN, JSON.stringify(riwayatBaru));
  return riwayatBaru;
}

export async function hapusSemuaRiwayatBuku(): Promise<void> {
  await AsyncStorage.removeItem(KUNCI_PENYIMPANAN);
}
