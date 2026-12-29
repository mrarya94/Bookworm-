import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  Modal,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import COLORS from "../constants/colors";
import { API_URL } from "../constants/api";
import { useAuthStore } from "../store/authStore";

export default function SocialAuthButtons() {
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState("Google");
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);

  const providers = [
    { name: "Google", icon: "logo-google", color: "#DB4437", placeholder: "Enter your Google email" },
    { name: "Facebook", icon: "logo-facebook", color: "#1877F2", placeholder: "Enter your Facebook email" },
    { name: "Phone", icon: "call-outline", color: COLORS.primary, placeholder: "Enter your phone number" },
  ];

  const handleSocialPress = (providerName) => {
    setSelectedProvider(providerName);
    setIdentifier("");
    setModalVisible(true);
  };

  const handleSocialSubmit = async () => {
    if (!identifier.trim()) {
      const msg = `Please enter your ${selectedProvider === "Phone" ? "phone number" : "email"}`;
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/social-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: selectedProvider,
          identifier: identifier.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Login failed");

      await AsyncStorage.setItem("user", JSON.stringify(data.user));
      await AsyncStorage.setItem("token", data.token);
      useAuthStore.setState({ user: data.user, token: data.token });

      setModalVisible(false);
    } catch (error) {
      const msg = error.message || "Something went wrong";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  const activeProvider = providers.find((p) => p.name === selectedProvider) || providers[0];

  return (
    <View style={{ width: "100%", marginTop: 16 }}>
      {/* DIVIDER */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
        <Text style={{ marginHorizontal: 12, color: COLORS.textSecondary, fontSize: 12 }}>
          OR CONTINUE WITH
        </Text>
        <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
      </View>

      {/* 3 CIRCULAR SOCIAL BUTTONS */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 18,
        }}
      >
        {providers.map((item) => (
          <TouchableOpacity
            key={item.name}
            onPress={() => handleSocialPress(item.name)}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: COLORS.white,
              borderWidth: 1,
              borderColor: COLORS.border,
              justifyContent: "center",
              alignItems: "center",
              shadowColor: COLORS.black,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }}
          >
            <Ionicons name={item.icon} size={24} color={item.color} />
          </TouchableOpacity>
        ))}
      </View>

      {/* SOCIAL / PHONE LOGIN MODAL */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: COLORS.cardBackground,
              borderRadius: 16,
              padding: 24,
              width: "100%",
              maxWidth: 400,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <Ionicons name={activeProvider.icon} size={24} color={activeProvider.color} />
              <Text style={{ fontSize: 20, fontWeight: "700", color: COLORS.textPrimary }}>
                Continue with {selectedProvider}
              </Text>
            </View>
            <Text style={{ fontSize: 13, color: COLORS.textSecondary, marginBottom: 16 }}>
              {activeProvider.placeholder} to sign in or create an account.
            </Text>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: COLORS.inputBackground,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: COLORS.border,
                paddingHorizontal: 12,
                marginBottom: 16,
              }}
            >
              <TextInput
                style={{ flex: 1, height: 48, color: COLORS.textDark }}
                placeholder={activeProvider.placeholder}
                placeholderTextColor={COLORS.placeholderText}
                value={identifier}
                onChangeText={setIdentifier}
                keyboardType={selectedProvider === "Phone" ? "phone-pad" : "email-address"}
                autoCapitalize="none"
              />
            </View>

            <TouchableOpacity
              onPress={handleSocialSubmit}
              disabled={loading}
              style={{
                backgroundColor: COLORS.primary,
                borderRadius: 12,
                height: 48,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: "600" }}>
                  Continue
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={{ marginTop: 12, alignItems: "center" }}
            >
              <Text style={{ color: COLORS.textSecondary, fontWeight: "600" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
