import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, spacing, type } from "@/theme";

// A tab that does not have its content yet: just its title.
export function EmptyScreen({ title }: { title: string }) {
  return (
    <SafeAreaView style={styles.screen}>
      <Text accessibilityRole="header" style={type.display}>
        {title}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
  },
});
