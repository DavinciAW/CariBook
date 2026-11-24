import Ionicons from "@expo/vector-icons/Ionicons";
import { Modal, Pressable, View } from "react-native";
import { useThemePreference } from "../contexts/theme-context";
import { ThemedText as Text } from "./themed-text";

interface KonfirmasiHapusFavoritProps {
  visible: boolean;
  judulBuku: string;
  sedangMengubahFavorit: boolean;
  onBatal: () => void;
  onKonfirmasi: () => void;
}

export default function KonfirmasiHapusFavorit({
  visible,
  judulBuku,
  sedangMengubahFavorit,
  onBatal,
  onKonfirmasi,
}: KonfirmasiHapusFavoritProps) {
  const { colors } = useThemePreference();

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onBatal}
    >
      <View
        accessibilityViewIsModal
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          backgroundColor: "rgba(0, 0, 0, 0.48)",
        }}
      >
        <View
          accessibilityRole="alert"
          style={{
            width: "100%",
            maxWidth: 380,
            gap: 14,
            padding: 20,
            borderRadius: 12,
            backgroundColor: colors.backgroundElement,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <Ionicons
              name="heart-dislike-outline"
              size={21}
              color={colors.danger}
            />
            <Text style={{ flex: 1, fontSize: 17, fontWeight: "700" }}>
              Hapus dari Favorit?
            </Text>
          </View>
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: 14,
              lineHeight: 21,
            }}
          >
            Apakah Anda ingin menghapus {judulBuku}?
          </Text>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              gap: 10,
            }}
          >
            <Pressable
              accessibilityRole="button"
              disabled={sedangMengubahFavorit}
              onPress={onBatal}
              style={({ pressed }) => ({
                minHeight: 42,
                justifyContent: "center",
                paddingHorizontal: 14,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                opacity: pressed || sedangMengubahFavorit ? 0.65 : 1,
              })}
            >
              <Text style={{ fontWeight: "600" }}>Batal</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={sedangMengubahFavorit}
              onPress={onKonfirmasi}
              style={({ pressed }) => ({
                minHeight: 42,
                justifyContent: "center",
                paddingHorizontal: 14,
                borderRadius: 8,
                backgroundColor: colors.danger,
                opacity: pressed || sedangMengubahFavorit ? 0.7 : 1,
              })}
            >
              <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>
                Konfirmasi
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}