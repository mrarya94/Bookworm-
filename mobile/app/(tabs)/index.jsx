import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Platform,
  Share,
  Linking,
  Modal,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuthStore } from "../../store/authStore";
import { useThemeStore } from "../../store/themeStore";

import { Image } from "expo-image";
import { useEffect, useState } from "react";

import styles from "../../assets/styles/home.styles";
import { API_URL } from "../../constants/api";
import { Ionicons } from "@expo/vector-icons";
import { formatPublishDate } from "../../lib/utils";
import COLORS from "../../constants/colors";
import Loader from "../../components/Loader";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Home() {
  const { token, user } = useAuthStore();
  const { theme, colors, toggleTheme } = useThemeStore();
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [minRating, setMinRating] = useState(0);
  const [savedIds, setSavedIds] = useState(user?.savedBooks || []);
  const [purchasedIds, setPurchasedIds] = useState(user?.purchasedBooks || []);
  const [commentText, setCommentText] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [payModalBook, setPayModalBook] = useState(null);
  const [utrNumber, setUtrNumber] = useState("");
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);

  const fetchBooks = async (pageNum = 1, refresh = false) => {
    try {
      if (refresh) setRefreshing(true);
      else if (pageNum === 1) setLoading(true);

      const response = await fetch(`${API_URL}/books?page=${pageNum}&limit=2`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to fetch books");

      // todo fix it later
      // setBooks((prevBooks) => [...prevBooks, ...data.books]);

      const uniqueBooks =
        refresh || pageNum === 1
          ? data.books
          : Array.from(new Set([...books, ...data.books].map((book) => book._id))).map((id) =>
              [...books, ...data.books].find((book) => book._id === id)
            );

      setBooks(uniqueBooks);

      setHasMore(pageNum < data.totalPages);
      setPage(pageNum);
    } catch (error) {
      console.log("Error fetching books", error);
    } finally {
      if (refresh) {
        await sleep(800);
        setRefreshing(false);
      } else setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  const handleLoadMore = async () => {
    if (hasMore && !loading && !refreshing) {
      await fetchBooks(page + 1);
    }
  };

  const filteredBooks = books.filter((book) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      book.title?.toLowerCase().includes(q) ||
      book.caption?.toLowerCase().includes(q) ||
      book.user?.username?.toLowerCase().includes(q);
    const matchesRating = minRating === 0 || book.rating >= minRating;
    return matchesSearch && matchesRating;
  });

  const handleShareBook = async (book) => {
    const shareText = `Check out "${book.title}" on BookWorm!\nRating: ${book.rating}/5 ★\n"${book.caption}"`;
    try {
      if (Platform.OS === "web") {
        if (navigator.share) {
          await navigator.share({ title: book.title, text: shareText });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareText);
          window.alert("Book details copied to clipboard!");
        }
      } else {
        await Share.share({ message: shareText });
      }
    } catch (error) {
      console.log("Error sharing book", error);
    }
  };

  const handleToggleLike = async (bookId) => {
    try {
      const res = await fetch(`${API_URL}/books/${bookId}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setBooks((prev) => prev.map((b) => (b._id === bookId ? { ...b, likes: data.likes } : b)));
      }
    } catch (e) {
      console.log("Error toggling like", e);
    }
  };

  const handleToggleSave = async (bookId) => {
    try {
      const res = await fetch(`${API_URL}/books/${bookId}/save`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        const updatedSaved = data.savedBooks || [];
        setSavedIds(updatedSaved);
        const updatedUser = { ...user, savedBooks: updatedSaved };
        useAuthStore.setState({ user: updatedUser });
        await AsyncStorage.setItem("user", JSON.stringify(updatedUser));
      }
    } catch (e) {
      console.log("Error toggling save", e);
    }
  };

  const handleAddComment = async (bookId) => {
    const text = (commentText[bookId] || "").trim();
    if (!text) return;
    try {
      const res = await fetch(`${API_URL}/books/${bookId}/comment`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (res.ok) {
        setBooks((prev) =>
          prev.map((b) => (b._id === bookId ? { ...b, comments: data.comments } : b))
        );
        setCommentText((prev) => ({ ...prev, [bookId]: "" }));
      }
    } catch (e) {
      console.log("Error adding comment", e);
    }
  };

  const handleUnlockBook = (book) => {
    setUtrNumber("");
    setPaymentScreenshot(null);
    setPayModalBook(book);
  };

  const pickPaymentScreenshot = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images",
        quality: 0.5,
      });
      if (!result.canceled && result.assets?.[0]) {
        setPaymentScreenshot(result.assets[0].uri);
      }
    } catch (e) {
      console.log("Error picking screenshot", e);
    }
  };

  const confirmQrPayment = async () => {
    if (!payModalBook) return;
    if (!utrNumber.trim() && !paymentScreenshot) {
      const msg = "Please enter UPI Transaction ID / UTR or upload Payment Screenshot";
      Platform.OS === "web" ? window.alert(msg) : Alert.alert("Error", msg);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/books/${payModalBook._id}/unlock`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        const updatedPurchased = data.purchasedBooks || [];
        setPurchasedIds(updatedPurchased);
        const updatedUser = { ...user, purchasedBooks: updatedPurchased };
        useAuthStore.setState({ user: updatedUser });
        await AsyncStorage.setItem("user", JSON.stringify(updatedUser));
        setPayModalBook(null);
        if (Platform.OS === "web") window.alert("Payment verified! Book unlocked.");
      }
    } catch (e) {
      console.log("Error unlocking book", e);
    }
  };

  const renderItem = ({ item }) => {
    const isLocked =
      item.isPaid && !purchasedIds.includes(item._id) && item.user?._id !== user?.id;

    return (
    <View style={[styles.bookCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
      <View style={styles.bookHeader}>
        <View style={styles.userInfo}>
          <Image source={{ uri: item.user.profileImage }} style={styles.avatar} />
          <Text style={[styles.username, { color: colors.textPrimary }]}>{item.user.username}</Text>
        </View>
        <TouchableOpacity onPress={() => handleShareBook(item)} style={{ padding: 6 }}>
          <Ionicons name="share-social-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {isLocked ? (
        <View
          style={[
            styles.bookImageContainer,
            {
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: colors.inputBackground,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 12,
              padding: 24,
            },
          ]}
        >
          <Ionicons name="lock-closed" size={44} color="#E65100" />
          <Text style={{ color: colors.textPrimary, fontWeight: "700", fontSize: 16, marginTop: 10 }}>
            Paid Content Locked
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4, textAlign: "center" }}>
            Pay {item.price || "to unlock"} to view this book & notes
          </Text>
        </View>
      ) : (
        <View style={styles.bookImageContainer}>
          <Image source={item.image} style={styles.bookImage} contentFit="cover" />
        </View>
      )}

      <View style={styles.bookDetails}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <Text style={[styles.bookTitle, { color: colors.textPrimary, flex: 1 }]}>{item.title}</Text>
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 12,
              backgroundColor: item.isPaid ? "#FFF3E0" : "#E8F5E9",
              borderWidth: 1,
              borderColor: item.isPaid ? "#FFB74D" : "#81C784",
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                color: item.isPaid ? "#E65100" : "#2E7D32",
              }}
            >
              {item.isPaid ? `PAID ${item.price ? `• ${item.price}` : ""}` : "FREE"}
            </Text>
          </View>
        </View>
        <View style={styles.ratingContainer}>{renderRatingStars(item.rating)}</View>
        <Text style={[styles.caption, { color: colors.textDark }]}>{item.caption}</Text>
        {item.isPaid && (item.sellerPhone || item.sellerEmail) ? (
          <View
            style={{
              backgroundColor: colors.inputBackground,
              padding: 8,
              borderRadius: 8,
              marginTop: 6,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textPrimary }}>
              Seller Contact:
            </Text>
            {item.sellerPhone ? (
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>📞 {item.sellerPhone}</Text>
            ) : null}
            {item.sellerEmail ? (
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>✉️ {item.sellerEmail}</Text>
            ) : null}
          </View>
        ) : null}
        {item.contentUrl ? (
          item.isPaid && !purchasedIds.includes(item._id) && item.user?._id !== user?.id ? (
            <TouchableOpacity
              onPress={() => handleUnlockBook(item)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                alignSelf: "flex-start",
                backgroundColor: "#E65100",
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 8,
                marginTop: 8,
                marginBottom: 8,
                gap: 6,
              }}
            >
              <Ionicons name="lock-closed-outline" size={16} color={colors.white} />
              <Text style={{ color: colors.white, fontSize: 13, fontWeight: "600" }}>
                Unlock / Buy {item.price ? `(${item.price})` : ""}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => {
                if (Platform.OS === "web" && item.contentUrl.startsWith("data:")) {
                  const byteString = atob(item.contentUrl.split(",")[1]);
                  const mimeString = item.contentUrl.split(",")[0].split(":")[1].split(";")[0];
                  const ab = new ArrayBuffer(byteString.length);
                  const ia = new Uint8Array(ab);
                  for (let i = 0; i < byteString.length; i++) {
                    ia[i] = byteString.charCodeAt(i);
                  }
                  const blob = new Blob([ab], { type: mimeString });
                  const blobUrl = URL.createObjectURL(blob);
                  window.open(blobUrl, "_blank");
                } else {
                  Linking.openURL(item.contentUrl);
                }
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                alignSelf: "flex-start",
                backgroundColor: colors.primary,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 8,
                marginTop: 8,
                marginBottom: 8,
                gap: 6,
              }}
            >
              <Ionicons name="book-outline" size={16} color={colors.white} />
              <Text style={{ color: colors.white, fontSize: 13, fontWeight: "600" }}>
                Read Book / Notes
              </Text>
            </TouchableOpacity>
          )
        ) : null}

        {/* LIKE, COMMENT, SAVE BAR */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 10,
            marginTop: 8,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
            <TouchableOpacity
              onPress={() => handleToggleLike(item._id)}
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <Ionicons
                name={item.likes?.includes(user?.id) ? "heart" : "heart-outline"}
                size={20}
                color={item.likes?.includes(user?.id) ? "#E53935" : colors.textSecondary}
              />
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                {item.likes?.length || 0}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                setOpenComments((prev) => ({ ...prev, [item._id]: !prev[item._id] }))
              }
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <Ionicons name="chatbubble-outline" size={19} color={colors.textSecondary} />
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                {item.comments?.length || 0}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={() => handleToggleSave(item._id)}>
            <Ionicons
              name={savedIds.includes(item._id) ? "bookmark" : "bookmark-outline"}
              size={20}
              color={savedIds.includes(item._id) ? colors.primary : colors.textSecondary}
            />
          </TouchableOpacity>
        </View>

        {/* COMMENTS SECTION */}
        {openComments[item._id] && (
          <View style={{ marginTop: 10, gap: 8 }}>
            {(item.comments || []).map((c, idx) => (
              <View
                key={c._id || idx}
                style={{
                  backgroundColor: colors.inputBackground,
                  padding: 8,
                  borderRadius: 8,
                }}
              >
                <Text style={{ fontWeight: "700", fontSize: 12, color: colors.textPrimary }}>
                  {c.username}
                </Text>
                <Text style={{ fontSize: 13, color: colors.textDark }}>{c.text}</Text>
              </View>
            ))}

            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
              <TextInput
                value={commentText[item._id] || ""}
                onChangeText={(txt) => setCommentText((prev) => ({ ...prev, [item._id]: txt }))}
                placeholder="Write a comment..."
                placeholderTextColor={colors.placeholderText}
                style={{
                  flex: 1,
                  backgroundColor: colors.inputBackground,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 8,
                  paddingHorizontal: 10,
                  height: 38,
                  color: colors.textDark,
                  fontSize: 13,
                }}
              />
              <TouchableOpacity
                onPress={() => handleAddComment(item._id)}
                style={{
                  backgroundColor: colors.primary,
                  paddingHorizontal: 12,
                  height: 38,
                  borderRadius: 8,
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: colors.white, fontWeight: "600", fontSize: 13 }}>Post</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <Text style={[styles.date, { color: colors.textSecondary, marginTop: 8 }]}>
          Shared on {formatPublishDate(item.createdAt)}
        </Text>
      </View>
    </View>
    );
  };

  const renderRatingStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Ionicons
          key={i}
          name={i <= rating ? "star" : "star-outline"}
          size={16}
          color={i <= rating ? "#f4b400" : COLORS.textSecondary}
          style={{ marginRight: 2 }}
        />
      );
    }
    return stars;
  };

  if (loading) return <Loader />;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filteredBooks}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchBooks(1, true)}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListHeaderComponent={
          <View style={styles.header}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
              }}
            >
              <Text style={[styles.headerTitle, { color: colors.primary }]}>BookWorm 🐛</Text>
              <TouchableOpacity
                onPress={toggleTheme}
                style={{
                  padding: 8,
                  borderRadius: 20,
                  backgroundColor: colors.cardBackground,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Ionicons
                  name={theme === "dark" ? "sunny-outline" : "moon-outline"}
                  size={20}
                  color={colors.primary}
                />
              </TouchableOpacity>
            </View>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary, alignSelf: "flex-start" }]}>
              Discover great reads from the community👇
            </Text>

            {/* Search Bar */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: colors.inputBackground,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 12,
                paddingHorizontal: 12,
                marginTop: 14,
                width: "100%",
                height: 44,
              }}
            >
              <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search books, captions, or users..."
                placeholderTextColor={colors.placeholderText}
                style={{
                  flex: 1,
                  marginLeft: 8,
                  color: colors.textPrimary,
                  fontSize: 14,
                }}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Rating Filter Chips */}
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                marginTop: 10,
                alignSelf: "flex-start",
                flexWrap: "wrap",
              }}
            >
              {[
                { label: "All", value: 0 },
                { label: "5 ★", value: 5 },
                { label: "4 ★+", value: 4 },
                { label: "3 ★+", value: 3 },
              ].map((chip) => {
                const active = minRating === chip.value;
                return (
                  <TouchableOpacity
                    key={chip.value}
                    onPress={() => setMinRating(chip.value)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 16,
                      backgroundColor: active ? colors.primary : colors.cardBackground,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? colors.white : colors.textPrimary,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        }
        ListFooterComponent={
          hasMore && books.length > 0 ? (
            <ActivityIndicator style={styles.footerLoader} size="small" color={colors.primary} />
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="book-outline" size={60} color={colors.textSecondary} />
            <Text style={[styles.emptyText, { color: colors.textPrimary }]}>No recommendations yet</Text>
            <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
              {searchQuery || minRating > 0
                ? "Try clearing your search or filter!"
                : "Be the first to share a book!"}
            </Text>
          </View>
        }
      />

      {/* QR PAYMENT MODAL */}
      <Modal
        visible={Boolean(payModalBook)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayModalBook(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.55)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.cardBackground,
              borderRadius: 16,
              padding: 24,
              width: "100%",
              maxWidth: 400,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 19, fontWeight: "700", color: colors.textPrimary, marginBottom: 4 }}>
              Scan & Pay {payModalBook?.price || ""}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 14, textAlign: "center" }}>
              Pay via GPay, Paytm, PhonePe or any UPI app
            </Text>

            {payModalBook?.qrCode ? (
              <Image
                source={{ uri: payModalBook.qrCode }}
                style={{ width: 200, height: 200, borderRadius: 12, marginBottom: 14 }}
                contentFit="contain"
              />
            ) : (
              <View
                style={{
                  width: 180,
                  height: 180,
                  borderRadius: 12,
                  backgroundColor: colors.inputBackground,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 14,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Ionicons name="qr-code-outline" size={64} color={colors.textSecondary} />
                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6 }}>
                  No QR uploaded by seller
                </Text>
              </View>
            )}

            <TextInput
              value={utrNumber}
              onChangeText={setUtrNumber}
              placeholder="Enter UPI Transaction ID / UTR (Optional if screenshot)"
              placeholderTextColor={colors.placeholderText}
              style={{
                width: "100%",
                backgroundColor: colors.inputBackground,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 10,
                paddingHorizontal: 12,
                height: 44,
                color: colors.textDark,
                marginBottom: 10,
              }}
            />

            <TouchableOpacity
              onPress={pickPaymentScreenshot}
              style={{
                width: "100%",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.primary,
                borderStyle: "dashed",
                backgroundColor: colors.inputBackground,
                marginBottom: 14,
                gap: 8,
              }}
            >
              <Ionicons name="image-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 13 }}>
                {paymentScreenshot ? "Screenshot Uploaded ✓ (Tap to change)" : "Upload Payment Screenshot"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={confirmQrPayment}
              style={{
                width: "100%",
                backgroundColor: colors.primary,
                borderRadius: 10,
                height: 46,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Text style={{ color: colors.white, fontWeight: "700", fontSize: 15 }}>
                I Have Paid • Unlock Book
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setPayModalBook(null)} style={{ marginTop: 12 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "600" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
