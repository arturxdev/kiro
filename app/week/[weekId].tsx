import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@clerk/clerk-expo";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { RADIUS, SPACING } from "@/constants/spacing";
import * as entryRepository from "@/db/repositories/entryRepository";
import { useDB } from "@/db/DatabaseProvider";
import { useCategories } from "@/hooks/useCategories";
import { useEntryLimit } from "@/hooks/useEntryLimit";
import { useDataContext } from "@/providers/DataProvider";
import { useRevenueCat } from "@/providers/RevenueCatProvider";
import { useSyncContext } from "@/providers/SyncProvider";
import type { DayEntry } from "@/types";
import {
  deleteImage,
  deleteLocalImage,
  persistImageLocally,
  uploadImage,
} from "@/utils/imageService";
import {
  formatWeekRange,
  getDateKeysInWeek,
  getMondayDateKey,
  getWeekDateRange,
  parseWeekKey,
} from "@/utils/week";

async function pickFromDevice(
  source: "gallery" | "camera"
): Promise<string | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permiso requerido",
        "Se necesita acceso a la cámara para tomar fotos."
      );
      return null;
    }
  }

  const result =
    source === "gallery"
      ? await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 1,
        })
      : await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 1,
        });

  if (result.canceled || !result.assets[0]) return null;
  return result.assets[0].uri;
}

export default function WeekDetailScreen() {
  const { weekId } = useLocalSearchParams<{ weekId: string }>();
  const router = useRouter();
  const db = useDB();
  const { userId, getToken } = useAuth();
  const { categories } = useCategories();
  const { invalidate, invalidationKey } = useDataContext();
  const { triggerSync } = useSyncContext();
  const { canCreateEntry } = useEntryLimit();
  const { showPaywall } = useRevenueCat();
  const insets = useSafeAreaInsets();

  const { year, week } = useMemo(() => parseWeekKey(weekId!), [weekId]);
  const { start, end } = useMemo(
    () => getWeekDateRange(year, week),
    [year, week]
  );
  const rangeLabel = useMemo(() => formatWeekRange(start, end), [start, end]);
  const weekDateKeys = useMemo(
    () => getDateKeysInWeek(year, week),
    [year, week]
  );
  const mondayKey = useMemo(() => getMondayDateKey(year, week), [year, week]);

  const [entries, setEntries] = useState<DayEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const grouped = await entryRepository.getByWeekDateRangeGrouped(
        db,
        weekDateKeys[0],
        weekDateKeys[weekDateKeys.length - 1]
      );
      const list = grouped.get(weekId!) ?? [];
      setEntries(list);
    } finally {
      setIsLoading(false);
    }
  }, [db, weekDateKeys, weekId]);

  useEffect(() => {
    load();
  }, [load, invalidationKey]);

  const handlePick = useCallback(
    async (source: "gallery" | "camera") => {
      if (!canCreateEntry) {
        const purchased = await showPaywall();
        if (!purchased) return;
      }

      const uri = await pickFromDevice(source);
      if (!uri) return;

      const categoryId = categories[0]?.id;
      if (!categoryId) {
        Alert.alert("Error", "No hay categorías disponibles todavía.");
        return;
      }

      setIsUploading(true);
      try {
        const entryId = await entryRepository.create(db, {
          date: mondayKey,
          category_id: categoryId,
          title: "",
        });

        if (userId) {
          const localUri = await persistImageLocally(uri, entryId);
          await entryRepository.update(db, entryId, {
            local_photo_uri: localUri,
          });

          const token = await getToken();
          if (token) {
            const result = await uploadImage({
              imageUri: localUri,
              entryId,
              userId,
              clerkToken: token,
            });
            if (result.success && result.publicUrl) {
              await entryRepository.update(db, entryId, {
                photo_url: result.publicUrl,
                local_photo_uri: null,
              });
              await deleteLocalImage(entryId);
            }
          }
        }

        invalidate();
        triggerSync();
      } finally {
        setIsUploading(false);
      }
    },
    [
      canCreateEntry,
      categories,
      db,
      getToken,
      invalidate,
      mondayKey,
      showPaywall,
      triggerSync,
      userId,
    ]
  );

  const handleToggleFavorite = useCallback(
    async (entry: DayEntry) => {
      if (entry.is_favorite === 1) {
        await entryRepository.clearFavorite(db, entry.id);
      } else {
        await entryRepository.setFavorite(db, entry.id, weekDateKeys);
      }
      invalidate();
      triggerSync();
    },
    [db, weekDateKeys, invalidate, triggerSync]
  );

  const handleDelete = useCallback(
    (entry: DayEntry) => {
      Alert.alert("Eliminar foto", "¿Seguro que quieres eliminar esta foto?", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            if (entry.photo_url) {
              const token = await getToken();
              if (token) await deleteImage(entry.photo_url, token);
            }
            await deleteLocalImage(entry.id);
            await entryRepository.remove(db, entry.id);
            invalidate();
            triggerSync();
          },
        },
      ]);
    },
    [db, getToken, invalidate, triggerSync]
  );

  const renderItem = useCallback(
    ({ item }: { item: DayEntry }) => {
      const uri = item.photo_url ?? item.local_photo_uri;
      const isPending = !item.photo_url && !!item.local_photo_uri;
      return (
        <View style={styles.photoCard}>
          {uri ? (
            <Image source={{ uri }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder]} />
          )}
          {isPending && (
            <View style={styles.pendingBadge}>
              <Ionicons
                name="cloud-upload-outline"
                size={14}
                color={COLORS.textSecondary}
              />
            </View>
          )}
          <View style={styles.photoActions}>
            <Pressable
              onPress={() => handleToggleFavorite(item)}
              hitSlop={8}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel={
                item.is_favorite === 1
                  ? "Quitar como favorita"
                  : "Marcar como favorita"
              }
            >
              <Ionicons
                name={item.is_favorite === 1 ? "star" : "star-outline"}
                size={20}
                color={
                  item.is_favorite === 1 ? "#FACC15" : COLORS.textPrimary
                }
              />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(item)}
              hitSlop={8}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel="Eliminar foto"
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={COLORS.textPrimary}
              />
            </Pressable>
          </View>
        </View>
      );
    },
    [handleDelete, handleToggleFavorite]
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.header, { paddingTop: insets.top + SPACING.md }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Regresar"
        >
          <Ionicons name="chevron-back" size={24} color={COLORS.textPrimary} />
        </Pressable>
        <Text style={styles.weekTitle}>Semana {week}</Text>
        <Text style={styles.range}>{rangeLabel}</Text>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.textSecondary} />
        </View>
      ) : entries.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
            Aún no hay fotos. Sube una abajo.
          </Text>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.md }]}>
        <Pressable
          onPress={() => handlePick("gallery")}
          disabled={isUploading}
          style={[styles.uploadButton, isUploading && styles.uploadDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Subir foto de galería"
        >
          <Ionicons name="image-outline" size={18} color={COLORS.background} />
          <Text style={styles.uploadText}>Galería</Text>
        </Pressable>
        <Pressable
          onPress={() => handlePick("camera")}
          disabled={isUploading}
          style={[styles.uploadButton, isUploading && styles.uploadDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Tomar foto con cámara"
        >
          <Ionicons name="camera-outline" size={18} color={COLORS.background} />
          <Text style={styles.uploadText}>Cámara</Text>
        </Pressable>
        {isUploading && (
          <ActivityIndicator
            color={COLORS.textSecondary}
            style={styles.uploadSpinner}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
  },
  backButton: {
    marginLeft: -SPACING.sm,
    marginBottom: SPACING.xs,
    alignSelf: "flex-start",
  },
  weekTitle: {
    color: COLORS.textPrimary,
    fontSize: 28,
    fontFamily: FONTS.bold,
  },
  range: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: FONTS.medium,
    marginTop: 2,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    gap: SPACING.md,
  },
  photoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 0.5,
    borderColor: COLORS.border,
  },
  photo: {
    width: "100%",
    aspectRatio: 4 / 5,
    backgroundColor: COLORS.border,
  },
  photoPlaceholder: {
    backgroundColor: COLORS.cellEmpty,
  },
  pendingBadge: {
    position: "absolute",
    top: SPACING.sm,
    left: SPACING.sm,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 12,
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  photoActions: {
    position: "absolute",
    top: SPACING.sm,
    right: SPACING.sm,
    flexDirection: "row",
    gap: SPACING.xs,
  },
  actionButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  footer: {
    flexDirection: "row",
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: "center",
  },
  uploadButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
    backgroundColor: COLORS.textPrimary,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
  },
  uploadDisabled: {
    opacity: 0.6,
  },
  uploadText: {
    color: COLORS.background,
    fontSize: 14,
    fontFamily: FONTS.semibold,
  },
  uploadSpinner: {
    marginLeft: SPACING.xs,
  },
});
