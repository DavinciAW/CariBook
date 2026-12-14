// src/app/(tabs)/index.tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BukuOpenLibrary } from "../../../types/buku";
import BookCard from "../../components/BookCard";
import { ThemedText as Text } from "../../components/themed-text";
import { useThemePreference } from "../../contexts/theme-context";
import {
    ambilRekomendasiBukuAcak,
    BATAS_BUKU_PER_HALAMAN,
    cariBuku,
    cariBukuLanjutan,
} from "../../services/openLibraryService";
import {
    ambilRiwayatBuku,
    hapusKueriBuku,
    hapusSemuaRiwayatBuku,
    simpanKueriBuku,
} from "../../services/riwayatBukuStorage";

type ModeUrutkan =
  | "relevansi"
  | "tahun-terbaru"
  | "tahun-terlama"
  | "judul-az"
  | "judul-za";

const PILIHAN_URUTKAN: { value: ModeUrutkan; label: string }[] = [
  { value: "relevansi", label: "Relevansi (Default)" },
  { value: "tahun-terbaru", label: "Tahun terbaru" },
  { value: "tahun-terlama", label: "Tahun terlama" },
  { value: "judul-az", label: "Judul A–Z" },
  { value: "judul-za", label: "Judul Z–A" },
];

const PILIHAN_BAHASA = [
  { value: "semua", label: "Semua bahasa" },
  { value: "ind", label: "Indonesia" },
  { value: "eng", label: "Inggris" },
  { value: "jpn", label: "Jepang" },
  { value: "chi", label: "Tiongkok" },
  { value: "lainnya", label: "Lainnya" },
] as const;

export default function HalamanUtama() {
  const { colors } = useThemePreference();
  const [kueri, setKueri] = useState("");
  const [hasil, setHasil] = useState<BukuOpenLibrary[]>([]);
  const [bukuAcak, setBukuAcak] = useState<BukuOpenLibrary[]>([]);
  const [modeRekomendasi, setModeRekomendasi] = useState(false);
  const [pencarianLanjutanAktif, setPencarianLanjutanAktif] = useState(false);
  const [pencarianLanjutanTerbuka, setPencarianLanjutanTerbuka] =
    useState(true);
  const [judulLanjutan, setJudulLanjutan] = useState("");
  const [penulisLanjutan, setPenulisLanjutan] = useState("");
  const [penerbitLanjutan, setPenerbitLanjutan] = useState("");
  const [isbnLanjutan, setIsbnLanjutan] = useState("");
  const [bahasaLanjutan, setBahasaLanjutan] =
    useState<(typeof PILIHAN_BAHASA)[number]["value"]>("semua");
  const [dropdownBahasaTerbuka, setDropdownBahasaTerbuka] = useState(false);
  const [pesanValidasiLanjutan, setPesanValidasiLanjutan] = useState("");
  const [sedangMemuat, setSedangMemuat] = useState(false);
  const [sudahMencari, setSudahMencari] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [riwayat, setRiwayat] = useState<string[]>([]);
  const [filterTerbuka, setFilterTerbuka] = useState(false);
  const [tahunMinimal, setTahunMinimal] = useState("0");
  const [tahunMaksimal, setTahunMaksimal] = useState("0");
  const [presetTahun, setPresetTahun] = useState<string | null>(null);
  const [tabFilter, setTabFilter] = useState<"tahun" | "urutkan">("tahun");
  const [modeUrutkan, setModeUrutkan] = useState<ModeUrutkan>("relevansi");
  const [halamanAktif, setHalamanAktif] = useState(1);
  const requestIdRef = useRef(0);
  const tahunMin = Number(tahunMinimal) || 0;
  const tahunMax = Number(tahunMaksimal) || 0;
  const filterTahunAktif = tahunMin > 0 || tahunMax > 0;
  const hasilTerfilter = filterTahunAktif
    ? hasil.filter((buku) => {
        const tahun = buku.first_publish_year;
        return (
          typeof tahun === "number" &&
          (tahunMin === 0 || tahun >= tahunMin) &&
          (tahunMax === 0 || tahun <= tahunMax)
        );
      })
    : hasil;
  const hasilTersortir =
    modeUrutkan === "relevansi"
      ? hasilTerfilter
      : [...hasilTerfilter].sort((bukuA, bukuB) => {
          if (
            modeUrutkan === "tahun-terbaru" ||
            modeUrutkan === "tahun-terlama"
          ) {
            const tahunA = bukuA.first_publish_year;
            const tahunB = bukuB.first_publish_year;
            if (typeof tahunA !== "number")
              return typeof tahunB !== "number" ? 0 : 1;
            if (typeof tahunB !== "number") return -1;
            return modeUrutkan === "tahun-terbaru"
              ? tahunB - tahunA
              : tahunA - tahunB;
          }

          const judulA = bukuA.title.trim();
          const judulB = bukuB.title.trim();
          if (!judulA) return judulB ? 1 : 0;
          if (!judulB) return -1;
          const perbandingan = judulA.localeCompare(judulB, undefined, {
            sensitivity: "base",
          });
          return modeUrutkan === "judul-az" ? perbandingan : -perbandingan;
        });
  const urutkanAktif = modeUrutkan !== "relevansi";
  const jumlahHalaman = Math.max(
    1,
    Math.ceil(hasilTersortir.length / BATAS_BUKU_PER_HALAMAN),
  );
  const halamanSaatIni = Math.min(halamanAktif, jumlahHalaman);
  const indeksAwal = (halamanSaatIni - 1) * BATAS_BUKU_PER_HALAMAN;
  const hasilHalaman = hasilTersortir.slice(
    indeksAwal,
    indeksAwal + BATAS_BUKU_PER_HALAMAN,
  );
  const hasilPencarianDitampilkan =
    !modeRekomendasi &&
    (hasil.length > 0 || (sudahMencari && !sedangMemuat && !pesanError));
  const jumlahFilterAktif = Number(filterTahunAktif) + Number(urutkanAktif);
  const labelRentangTahun =
    tahunMin > 0 && tahunMax > 0
      ? `${tahunMin}–${tahunMax}`
      : tahunMin > 0
        ? `>${tahunMin - 1}`
        : `<${tahunMax + 1}`;

  function ubahTahunMinimal(value: string) {
    setTahunMinimal(value.replace(/\D/g, ""));
    setPresetTahun(null);
    setHalamanAktif(1);
  }

  function ubahTahunMaksimal(value: string) {
    setTahunMaksimal(value.replace(/\D/g, ""));
    setPresetTahun(null);
    setHalamanAktif(1);
  }

  function ubahModePencarianLanjutan() {
    const aktifBerikutnya = !pencarianLanjutanAktif;
    setPencarianLanjutanAktif(aktifBerikutnya);
    setPencarianLanjutanTerbuka(!aktifBerikutnya || !hasilPencarianDitampilkan);
  }

  function pilihPresetTahun(preset: string) {
    setPresetTahun(preset);
    setHalamanAktif(1);
    if (preset === "<2000") {
      setTahunMinimal("0");
      setTahunMaksimal("1999");
    } else if (preset === "2000–2010") {
      setTahunMinimal("2000");
      setTahunMaksimal("2010");
    } else if (preset === "2011–2020") {
      setTahunMinimal("2011");
      setTahunMaksimal("2020");
    } else {
      setTahunMinimal("2021");
      setTahunMaksimal("0");
    }
  }

  function resetFilterTahun() {
    setTahunMinimal("0");
    setTahunMaksimal("0");
    setPresetTahun(null);
    setHalamanAktif(1);
  }

  useEffect(() => {
    let masihAktif = true;
    ambilRiwayatBuku()
      .then((daftar) => {
        if (masihAktif) setRiwayat(daftar);
      })
      .catch(() => undefined);

    return () => {
      masihAktif = false;
    };
  }, []);

  async function cariBukuOpenLibrary(teks = kueri) {
    const kueriBersih = teks.trim();
    setModeRekomendasi(false);
    setBukuAcak([]);
    if (!kueriBersih) {
      setHasil([]);
      setSudahMencari(true);
      setPesanError("Masukkan judul buku atau nama penulis.");
      return;
    }

    const requestId = ++requestIdRef.current;
    setHalamanAktif(1);
    setSedangMemuat(true);
    setSudahMencari(true);
    setPesanError(null);
    try {
      setRiwayat(await simpanKueriBuku(kueriBersih));
    } catch {
      // Tetap jalankan pencarian walau riwayat tidak bisa disimpan.
    }

    try {
      const buku = await cariBuku(kueriBersih);
      if (requestId === requestIdRef.current) setHasil(buku);
    } catch {
      if (requestId === requestIdRef.current) {
        setHasil([]);
        setPesanError(
          "Tidak dapat mengambil data dari Open Library. Periksa koneksi internet lalu coba lagi.",
        );
      }
    } finally {
      if (requestId === requestIdRef.current) setSedangMemuat(false);
    }
  }

  async function cariBukuDenganKriteriaLanjutan() {
    const judul = judulLanjutan.trim();
    const penulis = penulisLanjutan.trim();
    const penerbit = penerbitLanjutan.trim();
    const isbn = isbnLanjutan.replace(/[\s-]/g, "");
    const bahasa = bahasaLanjutan === "semua" ? undefined : bahasaLanjutan;

    if (!judul && !penulis && !penerbit && !isbn && !bahasa) {
      setPesanValidasiLanjutan("Isi setidaknya satu kolom pencarian.");
      return;
    }

    const requestId = ++requestIdRef.current;
    setHalamanAktif(1);
    setPesanValidasiLanjutan("");
    setModeRekomendasi(false);
    setBukuAcak([]);
    setSedangMemuat(true);
    setSudahMencari(true);
    setPesanError(null);

    try {
      const buku = await cariBukuLanjutan({
        judul,
        penulis,
        penerbit,
        isbn,
        bahasa,
      });
      if (requestId === requestIdRef.current) {
        setHasil(buku);
        setPencarianLanjutanTerbuka(false);
        setDropdownBahasaTerbuka(false);
      }
    } catch {
      if (requestId === requestIdRef.current) {
        setHasil([]);
        setPesanError(
          "Tidak dapat mengambil data dari Open Library. Periksa koneksi internet lalu coba lagi.",
        );
      }
    } finally {
      if (requestId === requestIdRef.current) setSedangMemuat(false);
    }
  }

  async function temukanBukuAcak() {
    const requestId = ++requestIdRef.current;
    setModeRekomendasi(true);
    setBukuAcak([]);
    setHasil([]);
    setSudahMencari(false);
    setSedangMemuat(true);
    setPesanError(null);

    try {
      const rekomendasi = await ambilRekomendasiBukuAcak();
      if (requestId === requestIdRef.current) setBukuAcak(rekomendasi);
    } catch {
      if (requestId === requestIdRef.current) {
        setBukuAcak([]);
        setPesanError(
          "Tidak dapat mengambil rekomendasi dari Open Library. Periksa koneksi internet lalu coba lagi.",
        );
      }
    } finally {
      if (requestId === requestIdRef.current) setSedangMemuat(false);
    }
  }

  function ubahKueri(nilai: string) {
    setKueri(nilai);
    if (nilai.trim()) {
      requestIdRef.current += 1;
      setSedangMemuat(false);
      setModeRekomendasi(false);
      setBukuAcak([]);
    }
  }

  async function hapusDariRiwayat(kueriDihapus: string) {
    const riwayatSebelumnya = riwayat;
    setRiwayat((daftar) => daftar.filter((item) => item !== kueriDihapus));
    try {
      setRiwayat(await hapusKueriBuku(kueriDihapus));
    } catch {
      setRiwayat(riwayatSebelumnya);
    }
  }

  async function hapusSemuaRiwayat() {
    const riwayatSebelumnya = riwayat;
    setRiwayat([]);
    try {
      await hapusSemuaRiwayatBuku();
    } catch {
      setRiwayat(riwayatSebelumnya);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 22,
          paddingBottom: 28,
          gap: 18,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 5 }}>
          <Text
            style={{
              color: colors.accentStrong,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            CARIBOOK
          </Text>
          <Text style={{ fontSize: 26, lineHeight: 32, fontWeight: "700" }}>
            Cari buku dan penulis
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
            Telusuri katalog Open Library.
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          {pencarianLanjutanAktif ? (
            <View
              style={{
                gap: 12,
                padding: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.accent,
                backgroundColor: colors.backgroundElement,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  pencarianLanjutanTerbuka
                    ? "Ciutkan formulir pencarian lanjutan"
                    : "Buka formulir pencarian lanjutan"
                }
                accessibilityState={{ expanded: pencarianLanjutanTerbuka }}
                onPress={() =>
                  setPencarianLanjutanTerbuka((terbuka) => !terbuka)
                }
                style={{
                  minHeight: 34,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 9,
                }}
              >
                <Ionicons
                  name="options-outline"
                  size={19}
                  color={colors.accent}
                />
                <Text
                  style={{ flex: 1, color: colors.accent, fontWeight: "700" }}
                >
                  Pencarian Lanjutan
                </Text>
                <Ionicons
                  name={
                    pencarianLanjutanTerbuka
                      ? "chevron-up-outline"
                      : "chevron-down-outline"
                  }
                  size={17}
                  color={colors.textSecondary}
                />
              </Pressable>
              {pencarianLanjutanTerbuka && (
                <>
                  {[
                    {
                      label: "Judul Buku",
                      placeholder: "cth: Laskar Pelangi",
                      value: judulLanjutan,
                      onChangeText: setJudulLanjutan,
                      accessibilityLabel: "Judul buku",
                    },
                    {
                      label: "Nama Penulis",
                      placeholder: "cth: Andrea Hirata",
                      value: penulisLanjutan,
                      onChangeText: setPenulisLanjutan,
                      accessibilityLabel: "Nama penulis",
                    },
                    {
                      label: "Penerbit",
                      placeholder: "cth: Gramedia",
                      value: penerbitLanjutan,
                      onChangeText: setPenerbitLanjutan,
                      accessibilityLabel: "Penerbit",
                    },
                    {
                      label: "ISBN",
                      placeholder: "cth: 9793062797",
                      value: isbnLanjutan,
                      onChangeText: setIsbnLanjutan,
                      accessibilityLabel: "ISBN",
                    },
                  ].map((field) => (
                    <View key={field.label} style={{ gap: 5 }}>
                      <Text
                        style={{
                          color: colors.textSecondary,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {field.label}
                      </Text>
                      <View
                        style={{
                          minHeight: 46,
                          flexDirection: "row",
                          alignItems: "center",
                          paddingLeft: 11,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.background,
                        }}
                      >
                        <TextInput
                          accessibilityLabel={field.accessibilityLabel}
                          autoCapitalize="none"
                          onChangeText={(value) => {
                            field.onChangeText(value);
                            setPesanValidasiLanjutan("");
                          }}
                          placeholder={field.placeholder}
                          placeholderTextColor={colors.textSecondary}
                          returnKeyType="next"
                          value={field.value}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            height: 44,
                            color: colors.text,
                            fontSize: 14,
                          }}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Kosongkan ${field.label}`}
                          disabled={field.value.length === 0}
                          hitSlop={8}
                          onPress={() => {
                            field.onChangeText("");
                            setPesanValidasiLanjutan("");
                          }}
                          style={{
                            width: 42,
                            height: 44,
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: field.value.length === 0 ? 0.35 : 1,
                          }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={18}
                            color={colors.textSecondary}
                          />
                        </Pressable>
                      </View>
                    </View>
                  ))}

                  <View style={{ gap: 5 }}>
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      Bahasa
                    </Text>
                    <View
                      style={{
                        minHeight: 46,
                        flexDirection: "row",
                        alignItems: "center",
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.background,
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Pilih bahasa"
                        accessibilityState={{ expanded: dropdownBahasaTerbuka }}
                        onPress={() =>
                          setDropdownBahasaTerbuka((terbuka) => !terbuka)
                        }
                        style={{
                          flex: 1,
                          minHeight: 44,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          paddingHorizontal: 11,
                        }}
                      >
                        <Text style={{ color: colors.text, fontSize: 14 }}>
                          {
                            PILIHAN_BAHASA.find(
                              (item) => item.value === bahasaLanjutan,
                            )?.label
                          }
                        </Text>
                        <Ionicons
                          name="chevron-down-outline"
                          size={17}
                          color={colors.textSecondary}
                        />
                      </Pressable>
                      {bahasaLanjutan !== "semua" && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Kosongkan bahasa"
                          hitSlop={8}
                          onPress={() => setBahasaLanjutan("semua")}
                          style={{
                            width: 42,
                            height: 44,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={18}
                            color={colors.textSecondary}
                          />
                        </Pressable>
                      )}
                    </View>
                    {dropdownBahasaTerbuka && (
                      <View
                        style={{
                          overflow: "hidden",
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.backgroundElement,
                        }}
                      >
                        {PILIHAN_BAHASA.map((option, index) => (
                          <Pressable
                            key={option.value}
                            accessibilityRole="button"
                            accessibilityState={{
                              selected: bahasaLanjutan === option.value,
                            }}
                            onPress={() => {
                              setBahasaLanjutan(option.value);
                              setDropdownBahasaTerbuka(false);
                            }}
                            style={({ pressed }) => ({
                              minHeight: 42,
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "space-between",
                              paddingHorizontal: 11,
                              borderBottomWidth:
                                index === PILIHAN_BAHASA.length - 1 ? 0 : 1,
                              borderBottomColor: colors.border,
                              backgroundColor:
                                bahasaLanjutan === option.value
                                  ? colors.backgroundSelected
                                  : colors.backgroundElement,
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <Text
                              style={{
                                color:
                                  bahasaLanjutan === option.value
                                    ? colors.accent
                                    : colors.text,
                                fontSize: 14,
                                fontWeight:
                                  bahasaLanjutan === option.value
                                    ? "700"
                                    : "500",
                              }}
                            >
                              {option.label}
                            </Text>
                            {bahasaLanjutan === option.value && (
                              <Ionicons
                                name="checkmark"
                                size={17}
                                color={colors.accent}
                              />
                            )}
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                  {pesanValidasiLanjutan ? (
                    <Text style={{ color: colors.danger, fontSize: 13 }}>
                      {pesanValidasiLanjutan}
                    </Text>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    disabled={sedangMemuat}
                    onPress={() => void cariBukuDenganKriteriaLanjutan()}
                    style={({ pressed }) => ({
                      minHeight: 46,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      borderRadius: 9,
                      backgroundColor: colors.accent,
                      opacity: pressed || sedangMemuat ? 0.72 : 1,
                    })}
                  >
                    {sedangMemuat ? (
                      <ActivityIndicator color={colors.backgroundElement} />
                    ) : (
                      <Ionicons
                        name="search-outline"
                        size={17}
                        color={colors.backgroundElement}
                      />
                    )}
                    <Text
                      style={{
                        color: colors.backgroundElement,
                        fontSize: 14,
                        fontWeight: "700",
                      }}
                    >
                      Cari
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : (
            <View
              style={{
                minHeight: 54,
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.backgroundElement,
              }}
            >
              <Ionicons
                name="search-outline"
                size={19}
                color={colors.textSecondary}
              />
              <TextInput
                value={kueri}
                onChangeText={ubahKueri}
                onSubmitEditing={() => void cariBukuOpenLibrary()}
                placeholder="Judul buku atau nama penulis"
                accessibilityLabel="Cari judul buku atau nama penulis"
                placeholderTextColor={colors.textSecondary}
                selectionColor={colors.accent}
                returnKeyType="search"
                style={{
                  flex: 1,
                  minWidth: 0,
                  height: 52,
                  paddingHorizontal: 11,
                  color: colors.text,
                  fontSize: 15,
                }}
              />
              {kueri.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Hapus teks pencarian"
                  hitSlop={8}
                  onPress={() => {
                    requestIdRef.current += 1;
                    setSedangMemuat(false);
                    setKueri("");
                  }}
                  style={{
                    width: 36,
                    height: 36,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.textSecondary}
                  />
                </Pressable>
              )}
            </View>
          )}
          {!pencarianLanjutanAktif &&
            kueri.length === 0 &&
            riwayat.length > 0 && (
              <View
                style={{
                  overflow: "hidden",
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundElement,
                }}
              >
                <View
                  style={{
                    minHeight: 44,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingHorizontal: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700" }}>
                    Pencarian terakhir
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Hapus semua riwayat pencarian"
                    hitSlop={8}
                    onPress={() => void hapusSemuaRiwayat()}
                  >
                    <Text style={{ color: colors.danger, fontSize: 12 }}>
                      Hapus Riwayat
                    </Text>
                  </Pressable>
                </View>
                {riwayat.map((item, index) => (
                  <View
                    key={item}
                    style={{
                      minHeight: 46,
                      flexDirection: "row",
                      alignItems: "center",
                      borderBottomWidth: index === riwayat.length - 1 ? 0 : 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Cari lagi ${item}`}
                      onPress={() => {
                        setKueri(item);
                        void cariBukuOpenLibrary(item);
                      }}
                      style={({ pressed }) => ({
                        flex: 1,
                        minWidth: 0,
                        minHeight: 46,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        paddingHorizontal: 12,
                        opacity: pressed ? 0.65 : 1,
                      })}
                    >
                      <Ionicons
                        name="time-outline"
                        size={16}
                        color={colors.textSecondary}
                      />
                      <Text numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
                        {item}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Hapus ${item} dari riwayat`}
                      hitSlop={8}
                      onPress={() => void hapusDariRiwayat(item)}
                      style={({ pressed }) => ({
                        width: 42,
                        height: 44,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.6 : 1,
                      })}
                    >
                      <Ionicons
                        name="close"
                        size={18}
                        color={colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          {!pencarianLanjutanAktif && (
            <Pressable
              accessibilityRole="button"
              disabled={sedangMemuat}
              onPress={() => void cariBukuOpenLibrary()}
              style={({ pressed }) => ({
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                borderRadius: 10,
                backgroundColor: colors.accent,
                opacity: pressed || sedangMemuat ? 0.72 : 1,
              })}
            >
              {sedangMemuat ? (
                <ActivityIndicator color={colors.backgroundElement} />
              ) : (
                <Ionicons
                  name="search-outline"
                  size={17}
                  color={colors.backgroundElement}
                />
              )}
              <Text
                style={{
                  color: colors.backgroundElement,
                  fontSize: 14,
                  fontWeight: "700",
                }}
              >
                {sedangMemuat ? "Mencari..." : "Cari"}
              </Text>
            </Pressable>
          )}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: pencarianLanjutanAktif }}
              onPress={ubahModePencarianLanjutan}
              style={({ pressed }) => ({
                minHeight: 46,
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                paddingHorizontal: 8,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: pencarianLanjutanAktif
                  ? colors.accent
                  : colors.border,
                backgroundColor: pencarianLanjutanAktif
                  ? colors.backgroundSelected
                  : colors.backgroundElement,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Ionicons
                name="options-outline"
                size={17}
                color={pencarianLanjutanAktif ? colors.accent : colors.text}
              />
              <Text
                numberOfLines={1}
                style={{
                  color: pencarianLanjutanAktif ? colors.accent : colors.text,
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                {pencarianLanjutanAktif
                  ? "Tutup Lanjutan"
                  : "Pencarian Lanjutan"}
              </Text>
            </Pressable>
            {kueri.trim().length === 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  modeRekomendasi
                    ? "Acak lagi rekomendasi buku"
                    : "Temukan buku acak"
                }
                disabled={sedangMemuat}
                onPress={() => void temukanBukuAcak()}
                style={({ pressed }) => ({
                  minHeight: 46,
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  paddingHorizontal: 8,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.accent,
                  backgroundColor: colors.backgroundElement,
                  opacity: pressed || sedangMemuat ? 0.65 : 1,
                })}
              >
                <Ionicons
                  name="shuffle-outline"
                  size={18}
                  color={colors.accent}
                />
                <Text
                  style={{
                    color: colors.accent,
                    fontSize: 12,
                    fontWeight: "700",
                  }}
                >
                  {sedangMemuat
                    ? "Mengacak buku..."
                    : modeRekomendasi
                      ? "Acak Lagi"
                      : "Temukan Buku Acak"}
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {pesanError && (
          <Text style={{ color: colors.danger, fontSize: 14 }}>
            {pesanError}
          </Text>
        )}

        {modeRekomendasi && (
          <View style={{ gap: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: "700" }}>
              Rekomendasi Acak ({bukuAcak.length})
            </Text>
            {sedangMemuat ? (
              <View
                accessibilityRole="progressbar"
                style={{
                  minHeight: 90,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                <ActivityIndicator color={colors.accent} />
                <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                  Memuat rekomendasi buku...
                </Text>
              </View>
            ) : bukuAcak.length > 0 ? (
              <View
                style={{
                  overflow: "hidden",
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.backgroundElement,
                }}
              >
                {bukuAcak.map((buku, index) => (
                  <View
                    key={buku.key}
                    style={{
                      minHeight: 134,
                      borderBottomWidth: index === bukuAcak.length - 1 ? 0 : 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <BookCard book={buku} />
                  </View>
                ))}
              </View>
            ) : !pesanError ? (
              <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                Belum ada rekomendasi buku yang dapat ditampilkan.
              </Text>
            ) : null}
          </View>
        )}

        {!modeRekomendasi &&
          (hasil.length > 0 ||
            (sudahMencari && !sedangMemuat && !pesanError)) && (
            <View style={{ gap: 10 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <Text style={{ flex: 1, fontSize: 15, fontWeight: "700" }}>
                  Hasil Pencarian ({hasilTersortir.length})
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: filterTerbuka }}
                  accessibilityLabel={
                    jumlahFilterAktif > 0
                      ? `Filter, ${jumlahFilterAktif} aktif`
                      : "Filter"
                  }
                  onPress={() => setFilterTerbuka((terbuka) => !terbuka)}
                  style={({ pressed }) => ({
                    minHeight: 38,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor:
                      jumlahFilterAktif > 0 ? colors.accent : colors.border,
                    backgroundColor:
                      jumlahFilterAktif > 0
                        ? colors.backgroundSelected
                        : colors.backgroundElement,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Ionicons
                    name="filter-outline"
                    size={16}
                    color={
                      jumlahFilterAktif > 0
                        ? colors.accent
                        : colors.textSecondary
                    }
                  />
                  <Text
                    style={{
                      color:
                        jumlahFilterAktif > 0 ? colors.accent : colors.text,
                      fontSize: 13,
                      fontWeight: "700",
                    }}
                  >
                    {jumlahFilterAktif > 0
                      ? `Filter (${jumlahFilterAktif})`
                      : "Filter"}
                  </Text>
                </Pressable>
              </View>

              {filterTahunAktif && (
                <View
                  style={{
                    minHeight: 34,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <Text
                    style={{
                      color: colors.accent,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  >
                    Tahun: {labelRentangTahun}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Hapus filter tahun"
                    hitSlop={6}
                    onPress={resetFilterTahun}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 3,
                    }}
                  >
                    <Ionicons
                      name="close"
                      size={17}
                      color={colors.textSecondary}
                    />
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      Hapus
                    </Text>
                  </Pressable>
                </View>
              )}

              {urutkanAktif && (
                <View
                  style={{
                    minHeight: 34,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <Text
                    style={{
                      color: colors.accent,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  >
                    Urutkan:{" "}
                    {
                      PILIHAN_URUTKAN.find((item) => item.value === modeUrutkan)
                        ?.label
                    }
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Reset urutan ke relevansi"
                    hitSlop={6}
                    onPress={() => {
                      setModeUrutkan("relevansi");
                      setHalamanAktif(1);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 3,
                    }}
                  >
                    <Ionicons
                      name="close"
                      size={17}
                      color={colors.textSecondary}
                    />
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      Hapus
                    </Text>
                  </Pressable>
                </View>
              )}

              {filterTerbuka && (
                <View
                  style={{
                    gap: 12,
                    padding: 12,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.backgroundElement,
                  }}
                >
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {(
                      [
                        {
                          id: "tahun",
                          label: "Tahun",
                          aktif: filterTahunAktif,
                        },
                        {
                          id: "urutkan",
                          label: "Urutkan",
                          aktif: urutkanAktif,
                        },
                      ] as const
                    ).map((tab) => {
                      const terpilih = tabFilter === tab.id;
                      return (
                        <Pressable
                          key={tab.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: terpilih }}
                          onPress={() => setTabFilter(tab.id)}
                          style={({ pressed }) => ({
                            minHeight: 38,
                            flex: 1,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor:
                              tab.aktif || terpilih
                                ? colors.accent
                                : colors.border,
                            backgroundColor:
                              tab.aktif || terpilih
                                ? colors.backgroundSelected
                                : colors.background,
                            opacity: pressed ? 0.7 : 1,
                          })}
                        >
                          {tab.id === "urutkan" && (
                            <Ionicons
                              name="swap-vertical-outline"
                              size={16}
                              color={
                                tab.aktif || terpilih
                                  ? colors.accent
                                  : colors.textSecondary
                              }
                            />
                          )}
                          <Text
                            style={{
                              color:
                                tab.aktif || terpilih
                                  ? colors.accent
                                  : colors.text,
                              fontSize: 13,
                              fontWeight: tab.aktif || terpilih ? "700" : "500",
                            }}
                          >
                            {tab.label}
                            {tab.aktif ? " (1)" : ""}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {tabFilter === "tahun" ? (
                    <>
                      <View
                        style={{
                          flexDirection: "row",
                          flexWrap: "wrap",
                          gap: 7,
                        }}
                      >
                        {["<2000", "2000–2010", "2011–2020", ">2020"].map(
                          (preset) => {
                            const terpilih = presetTahun === preset;
                            return (
                              <Pressable
                                key={preset}
                                accessibilityRole="button"
                                accessibilityState={{ selected: terpilih }}
                                onPress={() => pilihPresetTahun(preset)}
                                style={({ pressed }) => ({
                                  minHeight: 36,
                                  justifyContent: "center",
                                  paddingHorizontal: 10,
                                  borderRadius: 7,
                                  borderWidth: 1,
                                  borderColor: terpilih
                                    ? colors.accent
                                    : colors.border,
                                  backgroundColor: terpilih
                                    ? colors.backgroundSelected
                                    : colors.background,
                                  opacity: pressed ? 0.7 : 1,
                                })}
                              >
                                <Text
                                  style={{
                                    color: terpilih
                                      ? colors.accent
                                      : colors.text,
                                    fontSize: 12,
                                    fontWeight: terpilih ? "700" : "500",
                                  }}
                                >
                                  {preset}
                                </Text>
                              </Pressable>
                            );
                          },
                        )}
                      </View>

                      <View style={{ flexDirection: "row", gap: 10 }}>
                        <View style={{ flex: 1, gap: 5 }}>
                          <Text
                            style={{
                              color: colors.textSecondary,
                              fontSize: 12,
                            }}
                          >
                            Tahun minimal
                          </Text>
                          <TextInput
                            accessibilityLabel="Tahun minimal"
                            keyboardType="number-pad"
                            onChangeText={ubahTahunMinimal}
                            placeholder="0"
                            placeholderTextColor={colors.textSecondary}
                            value={tahunMinimal}
                            style={{
                              height: 40,
                              paddingHorizontal: 10,
                              borderWidth: 1,
                              borderColor: colors.border,
                              borderRadius: 7,
                              color: colors.text,
                            }}
                          />
                        </View>
                        <View style={{ flex: 1, gap: 5 }}>
                          <Text
                            style={{
                              color: colors.textSecondary,
                              fontSize: 12,
                            }}
                          >
                            Tahun maksimal
                          </Text>
                          <TextInput
                            accessibilityLabel="Tahun maksimal"
                            keyboardType="number-pad"
                            onChangeText={ubahTahunMaksimal}
                            placeholder="0"
                            placeholderTextColor={colors.textSecondary}
                            value={tahunMaksimal}
                            style={{
                              height: 40,
                              paddingHorizontal: 10,
                              borderWidth: 1,
                              borderColor: colors.border,
                              borderRadius: 7,
                              color: colors.text,
                            }}
                          />
                        </View>
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        disabled={!filterTahunAktif}
                        onPress={resetFilterTahun}
                        style={({ pressed }) => ({
                          alignSelf: "flex-end",
                          minHeight: 32,
                          justifyContent: "center",
                          opacity: !filterTahunAktif || pressed ? 0.55 : 1,
                        })}
                      >
                        <Text
                          style={{
                            color: filterTahunAktif
                              ? colors.accent
                              : colors.textSecondary,
                            fontSize: 12,
                            fontWeight: "600",
                          }}
                        >
                          Reset filter
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <View style={{ gap: 4 }}>
                      {PILIHAN_URUTKAN.map((pilihan) => {
                        const terpilih = modeUrutkan === pilihan.value;
                        return (
                          <Pressable
                            key={pilihan.value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: terpilih }}
                            onPress={() => {
                              setModeUrutkan(pilihan.value);
                              setHalamanAktif(1);
                            }}
                            style={({ pressed }) => ({
                              minHeight: 42,
                              flexDirection: "row",
                              alignItems: "center",
                              justifyContent: "space-between",
                              paddingHorizontal: 10,
                              borderRadius: 7,
                              backgroundColor: terpilih
                                ? colors.backgroundSelected
                                : "transparent",
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <Text
                              style={{
                                color: terpilih ? colors.accent : colors.text,
                                fontSize: 13,
                                fontWeight: terpilih ? "700" : "500",
                              }}
                            >
                              {pilihan.label}
                            </Text>
                            {terpilih && (
                              <Ionicons
                                name="checkmark"
                                size={18}
                                color={colors.accent}
                              />
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {hasilHalaman.length > 0 ? (
                <View
                  style={{
                    overflow: "hidden",
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.backgroundElement,
                  }}
                >
                  {hasilHalaman.map((buku, index) => (
                    <View
                      key={buku.key || `${buku.title}-${index}`}
                      style={{
                        minHeight: 134,
                        borderBottomWidth:
                          index === hasilHalaman.length - 1 ? 0 : 1,
                        borderBottomColor: colors.border,
                      }}
                    >
                      <BookCard book={buku} />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                  {filterTahunAktif
                    ? "Tidak ada buku yang cocok dengan rentang tahun ini."
                    : "Tidak ada buku yang cocok dengan pencarian ini."}
                </Text>
              )}
            </View>
          )}
        {hasilTersortir.length > BATAS_BUKU_PER_HALAMAN && (
          <View
            style={{
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Halaman sebelumnya"
              disabled={halamanSaatIni <= 1}
              onPress={() =>
                setHalamanAktif((halaman) => Math.max(1, halaman - 1))
              }
              style={({ pressed }) => ({
                minWidth: 112,
                minHeight: 42,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.backgroundElement,
                opacity: halamanSaatIni <= 1 || pressed ? 0.45 : 1,
              })}
            >
              <Ionicons name="chevron-back" size={17} color={colors.text} />
              <Text style={{ fontSize: 13, fontWeight: "700" }}>
                Sebelumnya
              </Text>
            </Pressable>

            <Text
              accessibilityLiveRegion="polite"
              style={{
                color: colors.accent,
                fontSize: 13,
                fontWeight: "700",
              }}
            >
              {halamanSaatIni} / {jumlahHalaman}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Halaman selanjutnya"
              disabled={halamanSaatIni >= jumlahHalaman}
              onPress={() =>
                setHalamanAktif((halaman) =>
                  Math.min(jumlahHalaman, halaman + 1),
                )
              }
              style={({ pressed }) => ({
                minWidth: 112,
                minHeight: 42,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.backgroundElement,
                opacity: halamanSaatIni >= jumlahHalaman || pressed ? 0.45 : 1,
              })}
            >
              <Text style={{ fontSize: 13, fontWeight: "700" }}>
                Selanjutnya
              </Text>
              <Ionicons name="chevron-forward" size={17} color={colors.text} />
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
