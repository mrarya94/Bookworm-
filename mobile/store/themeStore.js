import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const LIGHT_COLORS = {
  primary: "#4CAF50",
  textPrimary: "#2e5a2e",
  textSecondary: "#688f68",
  textDark: "#1b361b",
  placeholderText: "#767676",
  background: "#e8f5e9",
  cardBackground: "#f1f8f2",
  inputBackground: "#f4faf5",
  border: "#c8e6c9",
  white: "#ffffff",
  black: "#000000",
};

export const DARK_COLORS = {
  primary: "#66BB6A",
  textPrimary: "#FFFFFF",
  textSecondary: "#C8E6C9",
  textDark: "#F1F8E9",
  placeholderText: "#BDBDBD",
  background: "#0F1711",
  cardBackground: "#1A241D",
  inputBackground: "#222E25",
  border: "#2E3D32",
  white: "#ffffff",
  black: "#000000",
};

export const useThemeStore = create((set, get) => ({
  theme: "light",
  colors: LIGHT_COLORS,

  loadTheme: async () => {
    try {
      const saved = await AsyncStorage.getItem("app_theme");
      if (saved === "dark" || saved === "light") {
        set({
          theme: saved,
          colors: saved === "dark" ? DARK_COLORS : LIGHT_COLORS,
        });
      }
    } catch (e) {
      console.log("Error loading theme", e);
    }
  },

  toggleTheme: async () => {
    const next = get().theme === "light" ? "dark" : "light";
    set({
      theme: next,
      colors: next === "dark" ? DARK_COLORS : LIGHT_COLORS,
    });
    try {
      await AsyncStorage.setItem("app_theme", next);
    } catch (e) {
      console.log("Error saving theme", e);
    }
  },
}));
