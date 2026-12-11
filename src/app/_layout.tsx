// app/_layout.tsx (root layout)
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FavoritBukuProvider } from "../contexts/favorit-buku-context";
import { ThemeProvider, useThemePreference } from "../contexts/theme-context";

function AppNavigator() {
  const { colors, resolvedTheme } = useThemePreference();

  return (
    <>
      <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.backgroundElement },
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="reader" options={{ title: "Reader" }} />
        <Stack.Screen
          name="detail/[kota]"
          options={{ title: "Detail Cuaca" }}
        />
        <Stack.Screen
          name="detail/author/[id]"
          options={{ title: "Profil Author" }}
        />
        <Stack.Screen
          name="tambah-favorit"
          options={{ presentation: "modal", title: "Tambah Favorit" }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <FavoritBukuProvider>
        <AppNavigator />
      </FavoritBukuProvider>
    </ThemeProvider>
  );
}
