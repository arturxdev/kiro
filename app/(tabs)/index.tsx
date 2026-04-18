import { WeekGrid } from "@/components/grid/WeekGrid";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { SPACING } from "@/constants/spacing";
import { useWeekCalendar } from "@/hooks/useWeekCalendar";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function GridScreen() {
  const { weeks, coverByWeek, isLoading, currentYear } = useWeekCalendar();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleWeekPress = (weekKey: string) => {
    router.push({ pathname: "/week/[weekId]", params: { weekId: weekKey } });
  };

  if (isLoading) {
    return (
      <View
        style={[styles.container, styles.centered, { paddingTop: insets.top }]}
      >
        <ActivityIndicator color={COLORS.textSecondary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <WeekGrid
        weeks={weeks}
        coverByWeek={coverByWeek}
        onWeekPress={handleWeekPress}
        headerComponent={
          <View style={styles.header}>
            <Text style={styles.yearText}>{currentYear}</Text>
            <Text style={styles.subtitle}>52 semanas · una foto por momento</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xs,
  },
  yearText: {
    color: COLORS.textPrimary,
    fontSize: 32,
    fontFamily: FONTS.bold,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: FONTS.regular,
    marginTop: 2,
  },
});
