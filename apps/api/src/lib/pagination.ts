export function encodeCursor(value: Record<string, string>): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | undefined): Record<string, string> | null {
  if (!cursor) return null;

  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;

    const entries = Object.entries(parsed as Record<string, unknown>);
    if (entries.length === 0) return null;
    if (!entries.every(([, value]) => typeof value === "string")) return null;

    return parsed as Record<string, string>;
  } catch {
    return null;
  }
}
