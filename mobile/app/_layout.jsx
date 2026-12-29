import { SplashScreen, Stack, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import SafeScreen from "../components/SafeScreen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";

import { useAuthStore } from "../store/authStore";
import { useThemeStore } from "../store/themeStore";
import { useEffect } from "react";
import { Platform } from "react-native";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();

  const { checkAuth, user, token, isCheckingAuth } = useAuthStore();
  const { theme } = useThemeStore();

  const [fontsLoaded] = useFonts({
    "JetBrainsMono-Medium": require("../assets/fonts/JetBrainsMono-Medium.ttf"),
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  useEffect(() => {
    checkAuth();
  }, []);

  // Remove browser default focus outline and add professional web styling
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const style = document.createElement("style");
      style.textContent = `
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        body {
          background: linear-gradient(135deg, #e8f5e9 0%, #f1f8e9 50%, #e0f2f1 100%) !important;
          background-attachment: fixed !important;
          animation: fadeInUp 0.35s ease-out;
        }
        input:focus, textarea:focus, select:focus {
          outline: none !important;
          box-shadow: none !important;
        }
        [role="button"], button {
          cursor: pointer;
          transition: transform 0.15s ease, opacity 0.15s ease !important;
        }
        [role="button"]:hover, button:hover {
          opacity: 0.92;
          transform: translateY(-1px);
        }
        [role="button"]:active, button:active {
          transform: scale(0.98);
        }
        ::-webkit-scrollbar {
          width: 8px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(76, 175, 80, 0.35);
          border-radius: 4px;
        }
        .side-design {
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100vh;
          pointer-events: none;
          z-index: 0;
          background: transparent;
          overflow: hidden;
        }
        .left-design, .right-design {
          position: absolute;
          top: 0;
          height: 100%;
          width: clamp(120px, 22vw, 340px);
          background-image: url("/school-bg.jpg");
          background-repeat: no-repeat;
          background-size: cover;
          opacity: 0.85;
          transition: width 0.25s ease, opacity 0.25s ease;
        }
        .left-design {
          left: 0;
          background-position: left center;
          -webkit-mask-image: linear-gradient(to right, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%);
          mask-image: linear-gradient(to right, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%);
        }
        .right-design {
          right: 0;
          background-position: right center;
          -webkit-mask-image: linear-gradient(to left, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%);
          mask-image: linear-gradient(to left, rgba(0,0,0,1) 60%, rgba(0,0,0,0) 100%);
        }
        @media (max-width: 1024px) {
          .left-design, .right-design {
            width: clamp(60px, 16vw, 180px);
            opacity: 0.55;
          }
        }
        @media (max-width: 600px) {
          .left-design, .right-design {
            width: 14vw;
            opacity: 0.35;
          }
        }
      `;
      document.head.appendChild(style);
      return () => document.head.removeChild(style);
    }
  }, []);

  // handle navigation based on the auth state
  useEffect(() => {
    if (isCheckingAuth) return;

    const inAuthScreen = segments[0] === "(auth)" || segments[0] === "admin";
    const isSignedIn = user && token;

    if (!isSignedIn && !inAuthScreen) router.replace("/(auth)");
    else if (isSignedIn && segments[0] === "(auth)") router.replace("/(tabs)");
  }, [user, token, segments, isCheckingAuth]);

  return (
    <SafeAreaProvider>
      {Platform.OS === "web" && (
        <div className="side-design">
          <div className="left-design" />
          <div className="right-design" />
        </div>
      )}
      <SafeScreen>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" />
        </Stack>
      </SafeScreen>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
    </SafeAreaProvider>
  );
}
