import { memo } from "react";
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { RADIUS } from "@/constants/spacing";

interface WeekCellProps {
  weekKey: string;
  weekNumber: number;
  rangeLabel: string;
  coverUri?: string;
  width: number;
  height: number;
  onPress: (weekKey: string) => void;
}

function WeekCellImpl({
  weekKey,
  weekNumber,
  rangeLabel,
  coverUri,
  width,
  height,
  onPress,
}: WeekCellProps) {
  const hasCover = Boolean(coverUri);

  const content = (
    <>
      <View style={styles.overlay} pointerEvents="none" />
      <Text style={[styles.number, hasCover ? styles.numberOnPhoto : styles.numberEmpty]}>
        {weekNumber}
      </Text>
      <Text style={[styles.range, hasCover ? styles.rangeOnPhoto : styles.rangeEmpty]}>
        {rangeLabel}
      </Text>
    </>
  );

  return (
    <Pressable
      onPress={() => onPress(weekKey)}
      style={[styles.cell, { width, height }]}
      accessibilityRole="button"
      accessibilityLabel={`Semana ${weekNumber}, ${rangeLabel}`}
    >
      {hasCover ? (
        <ImageBackground
          source={{ uri: coverUri }}
          style={styles.fill}
          imageStyle={styles.image}
        >
          {content}
        </ImageBackground>
      ) : (
        <View style={[styles.fill, styles.empty]}>{content}</View>
      )}
    </Pressable>
  );
}

export const WeekCell = memo(WeekCellImpl);

const styles = StyleSheet.create({
  cell: {
    borderRadius: RADIUS.md,
    overflow: "hidden",
    backgroundColor: COLORS.cellEmpty,
  },
  fill: {
    flex: 1,
    justifyContent: "space-between",
    padding: 10,
  },
  image: {
    borderRadius: RADIUS.md,
  },
  empty: {
    backgroundColor: COLORS.cellEmpty,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  number: {
    fontSize: 13,
    fontFamily: FONTS.semibold,
    alignSelf: "flex-start",
  },
  numberOnPhoto: {
    color: COLORS.textFilled,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 3,
  },
  numberEmpty: {
    color: COLORS.textPastEmpty,
  },
  range: {
    fontSize: 11,
    fontFamily: FONTS.medium,
    alignSelf: "flex-start",
  },
  rangeOnPhoto: {
    color: COLORS.textFilled,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 3,
  },
  rangeEmpty: {
    color: COLORS.textWeekday,
  },
});
