const CONNECTION_STRING = /postgres(?:ql)?:\/\/\S+/g;

/** Message plus every nested cause, with connection strings redacted. */
export function describeError(error: unknown): string {
  const lines: string[] = [];
  let current: unknown = error;
  while (current !== undefined && lines.length < 6) {
    if (current instanceof Error) {
      const code = "code" in current && typeof current.code === "string" ? ` [${current.code}]` : "";
      lines.push(`${lines.length === 0 ? "" : "caused by: "}${current.message}${code}`);
      current = current.cause;
    } else {
      lines.push(String(current));
      break;
    }
  }
  return lines.join("\n").replace(CONNECTION_STRING, "<DATABASE_URL>");
}
