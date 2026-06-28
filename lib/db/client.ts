import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";
import { Platform } from "react-native";
import * as schema from "./schema";

const sqlite = openDatabaseSync(
  "barf.db",
  Platform.OS === "web" ? undefined : { enableChangeListener: true },
);

if (Platform.OS !== "web") {
  sqlite.execSync("PRAGMA journal_mode = WAL;");
  sqlite.execSync("PRAGMA foreign_keys = ON;");
}

export const db = drizzle(sqlite, { schema });
export { schema };
