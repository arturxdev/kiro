import { useCallback, useMemo } from "react";
import {
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { WeekCell } from "./WeekCell";
import type { YearWeek } from "@/utils/week";
import type { DayEntry } from "@/types";

const COLUMNS = 3;
const GAP = 6;
const H_PADDING = 10;

interface WeekGridProps {
  weeks: YearWeek[];
  coverByWeek: Map<string, DayEntry>;
  onWeekPress: (weekKey: string) => void;
  headerComponent?: React.ReactElement | null;
}

export function WeekGrid({
  weeks,
  coverByWeek,
  onWeekPress,
  headerComponent,
}: WeekGridProps) {
  const { width } = useWindowDimensions();

  const { cellWidth, cellHeight } = useMemo(() => {
    const cw = Math.floor(
      (width - H_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS
    );
    return { cellWidth: cw, cellHeight: Math.floor(cw * 1.15) };
  }, [width]);

  const keyExtractor = useCallback((item: YearWeek) => item.weekKey, []);

  const renderItem = useCallback(
    ({ item, index }: { item: YearWeek; index: number }) => {
      const cover = coverByWeek.get(item.weekKey);
      const coverUri = cover?.photo_url ?? cover?.local_photo_uri;
      const isLastInRow = (index + 1) % COLUMNS === 0;
      return (
        <View style={{ marginRight: isLastInRow ? 0 : GAP }}>
          <WeekCell
            weekKey={item.weekKey}
            weekNumber={item.weekNumber}
            rangeLabel={item.rangeLabel}
            coverUri={coverUri}
            width={cellWidth}
            height={cellHeight}
            onPress={onWeekPress}
          />
        </View>
      );
    },
    [cellWidth, cellHeight, coverByWeek, onWeekPress]
  );

  return (
    <FlatList
      data={weeks}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      numColumns={COLUMNS}
      ListHeaderComponent={headerComponent ?? null}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      initialNumToRender={12}
      maxToRenderPerBatch={12}
      windowSize={5}
      removeClippedSubviews
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: H_PADDING,
    paddingBottom: 40,
  },
  row: {
    marginBottom: GAP,
  },
});
