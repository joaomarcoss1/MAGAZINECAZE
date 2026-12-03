export type CsvCell = string | number | null;

export function csvCell(value: CsvCell) {
  const text = String(value ?? "");
  const escaped = typeof value === "string" && /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + escaped.replaceAll('"', '""') + '"';
}
