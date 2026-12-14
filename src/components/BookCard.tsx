import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { BukuOpenLibrary } from "../../types/buku";
import { useFavoritBuku } from "../contexts/favorit-buku-context";
import { useThemePreference } from "../contexts/theme-context";
import {
    ambilRatingWork,
    RatingWork,
} from "../services/openLibraryRatingService";
import KonfirmasiHapusFavorit from "./KonfirmasiHapusFavorit";
import { ThemedText as Text } from "./themed-text";

interface BookCardProps {
  book: BukuOpenLibrary;
}

export default function BookCard({ book }: BookCardProps) {
  const { colors } = useThemePreference();
  const { bukuFavorit, siap, toggleFavorit } = useFavoritBuku();
  const [coverFailed, setCoverFailed] = useState(false);
  const [dialogHapusTerbuka, setDialogHapusTerbuka] = useState(false);
  const [sedangMengubahFavorit, setSedangMengubahFavorit] = useState(false);
  const [hasilRating, setHasilRating] = useState<{
    workId: string;
    rating: RatingWork | null;
  } | null>(null);
  const coverUri = book.cover_i
    ? `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`
    : null;
  const workId = book.key?.match(/^\/works\/([^/]+)$/)?.[1];
  const isFavorit = bukuFavorit.some((item) => item.key === `/works/${workId}`);

  useEffect(() => {
    let masihAktif = true;
    if (!workId) return;

    ambilRatingWork(workId)
      .then((rating) => {
        if (masihAktif) setHasilRating({ workId, rating });
      })
      .catch(() => undefined);

    return () => {
      masihAktif = false;
    };
  }, [workId]);

  const rating =
    hasilRating && hasilRating.workId === workId ? hasilRating.rating : null;

  function bukaDetail() {
    if (!workId) return;
    router.push({
      pathname: "/detail/buku/[id]",
      params: {
        id: workId,
        title: book.title,
        author: JSON.stringify(book.author_name ?? []),
        year: book.first_publish_year?.toString() ?? "",
        cover: book.cover_i?.toString() ?? "",
      },
    });
  }

  async function hapusDariFavorit() {
    if (sedangMengubahFavorit) return;
    setSedangMengubahFavorit(true);
    try {
      await toggleFavorit(book);
      setDialogHapusTerbuka(false);
    } finally {
      setSedangMengubahFavorit(false);
    }
  }

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 12,
      }}
    >
      {coverUri && !coverFailed ? (
        <Image
          source={{ uri: coverUri }}
          accessibilityLabel={`Sampul ${book.title}`}
          contentFit="cover"
          onError={() => setCoverFailed(true)}
          style={{ width: 76, height: 110, borderRadius: 4 }}
        />
      ) : (
        <View
          accessibilityLabel="Sampul tidak tersedia"
          style={{
            width: 76,
            height: 110,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 4,
            backgroundColor: colors.backgroundSelected,
          }}
        >
          <Ionicons name="book-outline" size={28} color={colors.accent} />
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Buka detail ${book.title}`}
        disabled={!workId}
        onPress={bukaDetail}
        style={{ flex: 1, minWidth: 0, gap: 6, opacity: workId ? 1 : 0.6 }}
      >
        <Text style={{ fontSize: 15, lineHeight: 21, fontWeight: "700" }}>
          {book.title}
        </Text>
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: 13,
            lineHeight: 18,
          }}
        >
          {book.author_name?.join(", ") || "Penulis tidak diketahui"}
        </Text>
        {rating && (
          <View
            accessibilityLabel={`Rating ${rating.average.toFixed(1).replace(".", ",")} dari 5 dari ${rating.count} rating`}
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
          >
            <Ionicons name="star" size={13} color="#B8860B" />
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: 12,
                lineHeight: 17,
              }}
            >
              {rating.average.toFixed(1).replace(".", ",")}/5 ({rating.count}{" "}
              rating)
            </Text>
          </View>
        )}
        {typeof book.first_publish_year === "number" && (
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: 12,
              lineHeight: 17,
            }}
          >
            Terbit pertama: {book.first_publish_year}
          </Text>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${isFavorit ? "Hapus" : "Tambahkan"} ${book.title} ${isFavorit ? "dari" : "ke"} favorit`}
        accessibilityState={{ checked: isFavorit, disabled: !siap || !workId }}
        disabled={!siap || !workId}
        hitSlop={6}
        onPress={() => {
          if (isFavorit) {
            setDialogHapusTerbuka(true);
          } else {
            void toggleFavorit(book);
          }
        }}
        style={({ pressed }) => ({
          width: 40,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed || !siap || !workId ? 0.55 : 1,
        })}
      >
        <Ionicons
          name={isFavorit ? "heart" : "heart-outline"}
          size={22}
          color="#E44879"
        />
      </Pressable>
      <KonfirmasiHapusFavorit
        visible={dialogHapusTerbuka}
        judulBuku={book.title}
        sedangMengubahFavorit={sedangMengubahFavorit}
        onBatal={() => setDialogHapusTerbuka(false)}
        onKonfirmasi={() => void hapusDariFavorit()}
      />
    </View>
  );
}
