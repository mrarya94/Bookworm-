import { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { useAuthStore } from "../store/authStore";
import { useThemeStore } from "../store/themeStore";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import styles from "../assets/styles/profile.styles";
import COLORS from "../constants/colors";
import { API_URL } from "../constants/api";
import { formatMemberSince } from "../lib/utils";

export default function ProfileHeader() {
  const { user, token } = useAuthStore();
  const { colors } = useThemeStore();
  const [editVisible, setEditVisible] = useState(false);
  const [username, setUsername] = useState(user?.username || "");
  const [profileImage, setProfileImage] = useState(user?.profileImage || "");
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const openEdit = () => {
    setUsername(user.username || "");
    setProfileImage(user.profileImage || "");
    setEditVisible(true);
  };

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (asset.uri?.startsWith("data:")) {
          setProfileImage(asset.uri);
        } else if (asset.base64) {
          setProfileImage(`data:image/jpeg;base64,${asset.base64}`);
        } else {
          setProfileImage(asset.uri);
        }
      }
    } catch (e) {
      console.log("Error picking profile photo", e);
    }
  };

  const handleSave = async () => {
    if (!username.trim() || username.trim().length < 3) {
      const msg = "Username must be at least 3 characters";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: username.trim(),
          profileImage,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update profile");

      await AsyncStorage.setItem("user", JSON.stringify(data.user));
      useAuthStore.setState({ user: data.user });
      setEditVisible(false);
    } catch (err) {
      const msg = err.message || "Update failed";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={[
        styles.profileHeader,
        { backgroundColor: colors.cardBackground, borderColor: colors.border },
      ]}
    >
      <Image source={{ uri: user.profileImage }} style={styles.profileImage} />

      <View style={styles.profileInfo}>
        <Text style={[styles.username, { color: colors.textPrimary }]}>{user.username}</Text>
        <Text style={[styles.email, { color: colors.textSecondary }]}>{user.email}</Text>
        <Text style={[styles.memberSince, { color: colors.textSecondary }]}>
          🗓️ Joined {formatMemberSince(user.createdAt)}
        </Text>
      </View>

      <TouchableOpacity
        onPress={openEdit}
        style={{
          padding: 8,
          borderRadius: 20,
          backgroundColor: COLORS.inputBackground,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        <Ionicons name="create-outline" size={20} color={COLORS.primary} />
      </TouchableOpacity>

      <Modal
        visible={editVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditVisible(false)}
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
            <Text style={{ fontSize: 20, fontWeight: "700", color: COLORS.textPrimary, marginBottom: 16 }}>
              Edit Profile
            </Text>

            <TouchableOpacity onPress={pickPhoto} style={{ alignSelf: "center", marginBottom: 16 }}>
              <Image
                source={{ uri: profileImage || user.profileImage }}
                style={{ width: 88, height: 88, borderRadius: 44 }}
              />
              <Text style={{ color: COLORS.primary, fontSize: 12, fontWeight: "600", marginTop: 6, textAlign: "center" }}>
                Change Photo
              </Text>
            </TouchableOpacity>

            <Text style={{ fontSize: 13, color: COLORS.textSecondary, marginBottom: 6 }}>Username</Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="Enter username"
              placeholderTextColor={COLORS.placeholderText}
              style={{
                backgroundColor: COLORS.inputBackground,
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 10,
                paddingHorizontal: 12,
                height: 44,
                color: COLORS.textDark,
                marginBottom: 16,
              }}
            />

            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={{
                backgroundColor: COLORS.primary,
                borderRadius: 10,
                height: 46,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: COLORS.white, fontWeight: "600", fontSize: 15 }}>Save Changes</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setEditVisible(false)}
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
