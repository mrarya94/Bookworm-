import { useState, useEffect } from "react";
import {
  View,
  Text,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Image,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import styles from "../../assets/styles/create.styles";
import { Ionicons } from "@expo/vector-icons";
import COLORS from "../../constants/colors";
import { useAuthStore } from "../../store/authStore";
import { useThemeStore } from "../../store/themeStore";

import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import { API_URL } from "../../constants/api";

export default function Create() {
  const router = useRouter();
  const { token, user } = useAuthStore();
  const { colors } = useThemeStore();

  const refreshSellerStatus = async (showAlert = false) => {
    if (!token) return;
    try {
      const prevStatus = useAuthStore.getState().user?.sellerStatus;
      const res = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.user) {
        useAuthStore.setState({ user: data.user });
        if (prevStatus === "pending" && data.user.sellerStatus === "none") {
          const msg = "Your ₹10 seller request was rejected by Admin.";
          Platform.OS === "web" ? window.alert(msg) : Alert.alert("Rejected", msg);
        } else if (showAlert) {
          const msg =
            data.user.sellerStatus === "approved"
              ? "Approved! You can now enter price & sell."
              : data.user.sellerStatus === "pending"
              ? "Still pending Admin approval."
              : "Status updated.";
          Platform.OS === "web" ? window.alert(msg) : Alert.alert("Status", msg);
        }
      }
    } catch (e) {
      console.log("Error refreshing user", e);
    }
  };

  useEffect(() => {
    refreshSellerStatus();

    // Auto-check every 3 seconds while waiting for Admin approval
    const interval = setInterval(() => {
      if (useAuthStore.getState().user?.sellerStatus === "pending") {
        refreshSellerStatus();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [token]);

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [rating, setRating] = useState(3);
  const [image, setImage] = useState(null); // to display the selected image
  const [imageBase64, setImageBase64] = useState(null);
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState("");
  const [qrCode, setQrCode] = useState(null);
  const [sellerPhone, setSellerPhone] = useState("");
  const [sellerEmail, setSellerEmail] = useState(user?.email || "");
  const [contentUrl, setContentUrl] = useState("");
  const [pdfName, setPdfName] = useState("");
  const [loading, setLoading] = useState(false);

  const [sellerUtr, setSellerUtr] = useState("");
  const [sellerScreenshot, setSellerScreenshot] = useState(null);
  const [sellerReqLoading, setSellerReqLoading] = useState(false);

  console.log(token);

  const pickImage = async () => {
    try {
      // request permission if needed
      if (Platform.OS !== "web") {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (status !== "granted") {
          Alert.alert("Permission Denied", "We need camera roll permissions to upload an image");
          return;
        }
      }

      // launch image library
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.25, // lower quality for smaller base64
        base64: true,
      });

      if (!result.canceled) {
        setImage(result.assets[0].uri);

        // if base64 is provided, use it

        if (result.assets[0].base64) {
          setImageBase64(result.assets[0].base64);
        } else {
          // otherwise, convert to base64
          const base64 = await FileSystem.readAsStringAsync(result.assets[0].uri, {
            encoding: FileSystem.EncodingType.Base64,
          });

          setImageBase64(base64);
        }
      }
    } catch (error) {
      console.error("Error picking image:", error);
      Alert.alert("Error", "There was a problem selecting your image");
    }
  };

  const handleSubmit = async () => {
    if (isPaid && user?.sellerStatus !== "approved") {
      const msg = "Please pay ₹10 and wait for Admin approval before selling paid books.";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Approval Required", msg);
      return;
    }

    if (!title || !rating) {
      const msg = "Please enter a book title and rating";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
      return;
    }

    if (isPaid && !price.trim()) {
      const msg = "Please enter a price for the paid book";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
      return;
    }

    try {
      setLoading(true);

      let imageDataUrl = image;
      if (imageBase64 && (!image || !image.startsWith("data:"))) {
        const uriParts = image ? image.split(".") : [];
        const fileType = uriParts[uriParts.length - 1];
        const imageType = fileType && fileType.length < 5 ? `image/${fileType.toLowerCase()}` : "image/jpeg";
        imageDataUrl = `data:${imageType};base64,${imageBase64}`;
      }

      const response = await fetch(`${API_URL}/books`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          caption,
          rating: rating.toString(),
          image: imageDataUrl,
          isPaid,
          price: isPaid ? price.trim() : "",
          qrCode: isPaid ? qrCode || "" : "",
          sellerPhone: isPaid ? sellerPhone.trim() : "",
          sellerEmail: isPaid ? sellerEmail.trim() : "",
          contentUrl: contentUrl.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Something went wrong");

      const okMsg = "Your book recommendation has been posted!";
      Platform.OS === "web" ? window.alert(okMsg) : Alert.alert("Success", okMsg);
      setTitle("");
      setCaption("");
      setRating(3);
      setImage(null);
      setImageBase64(null);
      if (isPaid) {
        useAuthStore.setState({ user: { ...user, sellerStatus: "none" } });
      }
      setIsPaid(false);
      setPrice("");
      setQrCode(null);
      setContentUrl("");
      setPdfName("");
      router.push("/");
    } catch (error) {
      console.error("Error creating post:", error);
      const errMsg = error.message || "Something went wrong";
      Platform.OS === "web" ? window.alert(errMsg) : Alert.alert("Error", errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSellerRequest = async () => {
    if (!sellerUtr.trim() && !sellerScreenshot) {
      const msg = "Please enter ₹10 UPI UTR or upload payment screenshot";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
      return;
    }
    try {
      setSellerReqLoading(true);
      const res = await fetch(`${API_URL}/auth/request-seller`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ utr: sellerUtr.trim(), screenshot: sellerScreenshot || "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Request failed");

      useAuthStore.setState({ user: { ...user, sellerStatus: "pending" } });
      const okMsg = "₹10 Seller request sent! Admin will approve it soon.";
      Platform.OS === "web" ? window.alert(okMsg) : Alert.alert("Success", okMsg);
    } catch (e) {
      Platform.OS === "web" ? window.alert(e.message) : Alert.alert("Error", e.message);
    } finally {
      setSellerReqLoading(false);
    }
  };

  const pickSellerScreenshot = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 0.25,
      base64: true,
    });
    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      setSellerScreenshot(
        asset.uri?.startsWith("data:") ? asset.uri : `data:image/jpeg;base64,${asset.base64}`
      );
    }
  };

  const pickQrCode = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.25,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (asset.uri?.startsWith("data:")) setQrCode(asset.uri);
        else if (asset.base64) setQrCode(`data:image/jpeg;base64,${asset.base64}`);
        else setQrCode(asset.uri);
      }
    } catch (e) {
      console.log("Error picking QR code", e);
    }
  };

  const pickPdfOnWeb = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      Alert.alert("Info", "Please paste a PDF link in the box above.");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/pdf";
    input.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        window.alert("PDF file 5 MB se badi hai! Fast upload ke liye Google Drive ya Internet Archive ka link paste karein.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setContentUrl(reader.result);
        setPdfName(file.name);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const renderRatingPicker = () => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <TouchableOpacity key={i} onPress={() => setRating(i)} style={styles.starButton}>
          <Ionicons
            name={i <= rating ? "star" : "star-outline"}
            size={32}
            color={i <= rating ? "#f4b400" : COLORS.textSecondary}
          />
        </TouchableOpacity>
      );
    }
    return <View style={styles.ratingContainer}>{stars}</View>;
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
        style={[styles.scrollViewStyle, { backgroundColor: colors.background }]}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.cardBackground, borderColor: colors.border },
          ]}
        >
          {/* HEADER */}
          <View style={styles.header}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
              }}
            >
              <Text style={[styles.title, { color: colors.textPrimary }]}>Add Book Recommendation</Text>
              <TouchableOpacity
                onPress={() => refreshSellerStatus(true)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: COLORS.inputBackground,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                }}
              >
                <Ionicons name="refresh-outline" size={16} color={COLORS.primary} />
                <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 12 }}>
                  Refresh
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Share your favorite reads with others</Text>
          </View>

          <View style={styles.form}>
            {/* BOOK TITLE */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Book Title</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="book-outline"
                  size={20}
                  color={COLORS.textSecondary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Enter book title"
                  placeholderTextColor={COLORS.placeholderText}
                  value={title}
                  onChangeText={setTitle}
                />
              </View>
            </View>

            {/* RATING */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Your Rating</Text>
              {renderRatingPicker()}
            </View>

            {/* IMAGE */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Book Thumbnail</Text>
              <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                {image ? (
                  <Image source={{ uri: image }} style={styles.previewImage} />
                ) : (
                  <View style={styles.placeholderContainer}>
                    <Ionicons name="image-outline" size={40} color={COLORS.textSecondary} />
                    <Text style={styles.placeholderText}>Tap to select thumbnail</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* FREE / PAID OPTION */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Pricing</Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity
                  onPress={() => setIsPaid(false)}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 10,
                    alignItems: "center",
                    backgroundColor: !isPaid ? COLORS.primary : COLORS.inputBackground,
                    borderWidth: 1,
                    borderColor: !isPaid ? COLORS.primary : COLORS.border,
                  }}
                >
                  <Text style={{ color: !isPaid ? COLORS.white : COLORS.textPrimary, fontWeight: "600" }}>
                    Free (Unpaid)
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setIsPaid(true)}
                  style={{
                    flex: 1,
                    paddingVertical: 12,
                    borderRadius: 10,
                    alignItems: "center",
                    backgroundColor: isPaid ? COLORS.primary : COLORS.inputBackground,
                    borderWidth: 1,
                    borderColor: isPaid ? COLORS.primary : COLORS.border,
                  }}
                >
                  <Text style={{ color: isPaid ? COLORS.white : COLORS.textPrimary, fontWeight: "600" }}>
                    Paid
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {isPaid && user?.sellerStatus !== "approved" && (
              <View
                style={{
                  backgroundColor: COLORS.inputBackground,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 16,
                }}
              >
                {user?.sellerStatus === "pending" ? (
                  <View style={{ alignItems: "center", gap: 10 }}>
                    <Text style={{ color: "#E65100", fontWeight: "700", textAlign: "center" }}>
                      ⏳ Your ₹10 Seller Request is Pending Admin Approval
                    </Text>
                    <TouchableOpacity
                      onPress={refreshSellerStatus}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 8,
                        backgroundColor: COLORS.cardBackground,
                        borderWidth: 1,
                        borderColor: COLORS.primary,
                      }}
                    >
                      <Ionicons name="refresh-outline" size={16} color={COLORS.primary} />
                      <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 13 }}>
                        Refresh Status
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <>
                    <Text style={{ fontSize: 15, fontWeight: "700", color: COLORS.textPrimary, marginBottom: 4 }}>
                      Pay ₹10 Platform Fee to Sell Books
                    </Text>
                    <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginBottom: 12 }}>
                      Pay ₹10 to Admin via GPay / Paytm / PhonePe and submit UTR or Screenshot.
                    </Text>
                    <View style={[styles.inputContainer, { marginBottom: 10 }]}>
                      <TextInput
                        style={styles.input}
                        placeholder="Enter ₹10 UPI UTR / Transaction ID"
                        placeholderTextColor={COLORS.placeholderText}
                        value={sellerUtr}
                        onChangeText={setSellerUtr}
                      />
                    </View>
                    <TouchableOpacity
                      onPress={pickSellerScreenshot}
                      style={{
                        paddingVertical: 10,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: COLORS.primary,
                        borderStyle: "dashed",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 13 }}>
                        {sellerScreenshot ? "₹10 Screenshot Uploaded ✓" : "Upload ₹10 Payment Screenshot"}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSellerRequest}
                      disabled={sellerReqLoading}
                      style={styles.button}
                    >
                      {sellerReqLoading ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.buttonText}>Submit ₹10 Seller Request</Text>
                      )}
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}

            {isPaid && user?.sellerStatus === "approved" && (
              <>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Price (e.g. ₹199 or $5)</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons
                      name="pricetag-outline"
                      size={20}
                      color={COLORS.textSecondary}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Enter price"
                      placeholderTextColor={COLORS.placeholderText}
                      value={price}
                      onChangeText={setPrice}
                    />
                  </View>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Seller Mobile No. (For Buyer Support)</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="call-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Enter your mobile number"
                      placeholderTextColor={COLORS.placeholderText}
                      value={sellerPhone}
                      onChangeText={setSellerPhone}
                      keyboardType="phone-pad"
                    />
                  </View>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Seller Email ID (For Buyer Support)</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="mail-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Enter your email"
                      placeholderTextColor={COLORS.placeholderText}
                      value={sellerEmail}
                      onChangeText={setSellerEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Your Payment QR Code (GPay / Paytm / PhonePe)</Text>
                  <TouchableOpacity style={styles.imagePicker} onPress={pickQrCode}>
                    {qrCode ? (
                      <Image source={{ uri: qrCode }} style={styles.previewImage} />
                    ) : (
                      <View style={styles.placeholderContainer}>
                        <Ionicons name="qr-code-outline" size={40} color={COLORS.textSecondary} />
                        <Text style={styles.placeholderText}>Tap to upload your UPI QR Code</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* BOOK / NOTES LINK OR PDF UPLOAD */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Book / Notes PDF (Link or Upload)</Text>
              <View style={styles.inputContainer}>
                <Ionicons
                  name="document-text-outline"
                  size={20}
                  color={COLORS.textSecondary}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Paste PDF/Drive link OR upload PDF below"
                  placeholderTextColor={COLORS.placeholderText}
                  value={pdfName ? `Uploaded: ${pdfName}` : contentUrl}
                  onChangeText={(text) => {
                    setPdfName("");
                    setContentUrl(text);
                  }}
                  autoCapitalize="none"
                />
              </View>
              <TouchableOpacity
                onPress={pickPdfOnWeb}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 8,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: COLORS.primary,
                  borderStyle: "dashed",
                  backgroundColor: COLORS.inputBackground,
                  gap: 8,
                }}
              >
                <Ionicons name="cloud-upload-outline" size={18} color={COLORS.primary} />
                <Text style={{ color: COLORS.primary, fontWeight: "600", fontSize: 13 }}>
                  {pdfName ? `Change PDF (${pdfName})` : "Upload PDF File"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* CAPTION */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>Caption</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Write your review or thoughts about this book..."
                placeholderTextColor={COLORS.placeholderText}
                value={caption}
                onChangeText={setCaption}
                multiline
              />
            </View>

            {!(isPaid && user?.sellerStatus !== "approved") && (
              <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <>
                    <Ionicons
                      name="cloud-upload-outline"
                      size={20}
                      color={COLORS.white}
                      style={styles.buttonIcon}
                    />
                    <Text style={styles.buttonText}>Share</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
