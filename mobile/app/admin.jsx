import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  TextInput,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import COLORS from "../constants/colors";
import { API_URL } from "../constants/api";

const ADMIN_EMAIL = "admin@bookworm.com";
const ADMIN_PASS = "Admin@123";

export default function AdminPanel() {
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    AsyncStorage.getItem("admin_logged_in").then((val) => {
      if (val === "true") setIsAdminAuth(true);
    });
  }, []);

  const handleAdminLogin = async () => {
    if (adminEmail.trim().toLowerCase() === ADMIN_EMAIL && adminPassword === ADMIN_PASS) {
      await AsyncStorage.setItem("admin_logged_in", "true");
      setIsAdminAuth(true);
    } else {
      const msg = "Invalid Admin Email or Password!";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Access Denied", msg);
    }
  };

  const handleAdminLogout = async () => {
    await AsyncStorage.removeItem("admin_logged_in");
    setIsAdminAuth(false);
  };

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/admin/seller-requests`);
      const data = await res.json();
      if (res.ok) setRequests(data);
    } catch (e) {
      console.log("Error fetching seller requests", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdminAuth) fetchRequests();
  }, [isAdminAuth]);

  if (!isAdminAuth) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: COLORS.background,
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
          <Text style={{ fontSize: 22, fontWeight: "700", color: COLORS.textPrimary, marginBottom: 6 }}>
            Admin Login 🛡️
          </Text>
          <Text style={{ fontSize: 13, color: COLORS.textSecondary, marginBottom: 18 }}>
            Sign in with your Admin credentials to manage seller requests.
          </Text>

          <TextInput
            value={adminEmail}
            onChangeText={setAdminEmail}
            placeholder="Admin Email"
            placeholderTextColor={COLORS.placeholderText}
            autoCapitalize="none"
            style={{
              backgroundColor: COLORS.inputBackground,
              borderWidth: 1,
              borderColor: COLORS.border,
              borderRadius: 10,
              paddingHorizontal: 12,
              height: 46,
              color: COLORS.textDark,
              marginBottom: 12,
            }}
          />

          <TextInput
            value={adminPassword}
            onChangeText={setAdminPassword}
            placeholder="Admin Password"
            placeholderTextColor={COLORS.placeholderText}
            secureTextEntry
            style={{
              backgroundColor: COLORS.inputBackground,
              borderWidth: 1,
              borderColor: COLORS.border,
              borderRadius: 10,
              paddingHorizontal: 12,
              height: 46,
              color: COLORS.textDark,
              marginBottom: 16,
            }}
          />

          <TouchableOpacity
            onPress={handleAdminLogin}
            style={{
              backgroundColor: COLORS.primary,
              borderRadius: 10,
              height: 46,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text style={{ color: COLORS.white, fontWeight: "700", fontSize: 15 }}>Login as Admin</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const handleAction = async (userId, status) => {
    try {
      const res = await fetch(`${API_URL}/auth/admin/approve-seller/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const msg = status === "approved" ? "Seller Approved!" : "Seller Rejected";
        Platform.OS === "web" ? window.alert(msg) : Alert.alert("Done", msg);
        fetchRequests();
      }
    } catch (e) {
      console.log("Error updating seller status", e);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{
        padding: 20,
        maxWidth: 720,
        width: "100%",
        alignSelf: "center",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <View>
          <Text style={{ fontSize: 26, fontWeight: "700", color: COLORS.textPrimary }}>
            Admin Panel 🛡️
          </Text>
          <Text style={{ fontSize: 13, color: COLORS.textSecondary }}>
            Approve ₹10 Seller Requests
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity
            onPress={fetchRequests}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
              backgroundColor: COLORS.cardBackground,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text style={{ color: COLORS.primary, fontWeight: "600" }}>Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleAdminLogout}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 10,
              backgroundColor: "#FFEBEE",
              borderWidth: 1,
              borderColor: "#EF9A9A",
            }}
          >
            <Text style={{ color: "#C62828", fontWeight: "600" }}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : requests.length === 0 ? (
        <View
          style={{
            backgroundColor: COLORS.cardBackground,
            padding: 30,
            borderRadius: 16,
            alignItems: "center",
            borderWidth: 1,
            borderColor: COLORS.border,
          }}
        >
          <Ionicons name="checkmark-circle-outline" size={48} color={COLORS.textSecondary} />
          <Text style={{ color: COLORS.textPrimary, fontWeight: "600", marginTop: 10 }}>
            No seller requests yet
          </Text>
        </View>
      ) : (
        requests.map((u) => (
          <View
            key={u._id}
            style={{
              backgroundColor: COLORS.cardBackground,
              borderRadius: 14,
              padding: 16,
              marginBottom: 14,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text style={{ fontSize: 16, fontWeight: "700", color: COLORS.textPrimary }}>
                  {u.username}
                </Text>
                <Text style={{ fontSize: 13, color: COLORS.textSecondary }}>{u.email}</Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: u.sellerStatus === "approved" ? "#E8F5E9" : "#FFF3E0",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: u.sellerStatus === "approved" ? "#2E7D32" : "#E65100",
                  }}
                >
                  {u.sellerStatus.toUpperCase()}
                </Text>
              </View>
            </View>

            {u.sellerPaymentProof?.utr ? (
              <Text style={{ fontSize: 13, color: COLORS.textDark, marginTop: 8 }}>
                UPI UTR: <Text style={{ fontWeight: "700" }}>{u.sellerPaymentProof.utr}</Text>
              </Text>
            ) : null}

            {u.sellerPaymentProof?.screenshot ? (
              <Image
                source={{ uri: u.sellerPaymentProof.screenshot }}
                style={{ width: 160, height: 160, borderRadius: 10, marginTop: 10 }}
                contentFit="contain"
              />
            ) : null}

            {u.sellerStatus === "approved" && (
              <TouchableOpacity
                onPress={() => handleAction(u._id, "none")}
                style={{
                  marginTop: 12,
                  backgroundColor: "#FFEBEE",
                  paddingVertical: 8,
                  borderRadius: 8,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: "#EF9A9A",
                }}
              >
                <Text style={{ color: "#C62828", fontWeight: "700", fontSize: 13 }}>
                  Revoke / Reset Seller Status
                </Text>
              </TouchableOpacity>
            )}

            {u.sellerStatus === "pending" && (
              <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
                <TouchableOpacity
                  onPress={() => handleAction(u._id, "approved")}
                  style={{
                    flex: 1,
                    backgroundColor: COLORS.primary,
                    paddingVertical: 10,
                    borderRadius: 8,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: COLORS.white, fontWeight: "700" }}>Approve Seller</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleAction(u._id, "none")}
                  style={{
                    flex: 1,
                    backgroundColor: "#FFEBEE",
                    paddingVertical: 10,
                    borderRadius: 8,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: "#EF9A9A",
                  }}
                >
                  <Text style={{ color: "#C62828", fontWeight: "700" }}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}
