/** Explicit date ordering avoids locale-dependent MM/DD rendering. */
export function operationalDate(value: string | null | undefined, zone = "America/Panama", includeTime = true): string {
  if (!value) return "Pendiente";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) return dateOnly[3]+"/"+dateOnly[2]+"/"+dateOnly[1];
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return value;
  const p = zonedParts(instant, zone);
  return p.day+"/"+p.month+"/"+p.year+(includeTime ? " "+p.hour+":"+p.minute : "");
}
function zonedParts(instant: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, numberingSystem: "latn", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(instant);
  return Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value])) as Record<string, string>;
}
export function localDateTime(value: string | null | undefined, zone: string): string {
  if (!value) return "";
  const p = zonedParts(new Date(value), zone);
  return p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute+":"+p.second;
}
function wallClock(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) throw new Error("Revisa la fecha y hora.");
  const withSeconds = value.length === 16 ? value+":00" : value;
  const n = Date.parse(withSeconds+"Z");
  if (!Number.isFinite(n)) throw new Error("Revisa la fecha y hora.");
  return n;
}
export function localToInstant(value: string, zone: string): string {
  const target = wallClock(value);
  let instant = target;
  for (let i = 0; i < 4; i++) {
    const shown = wallClock(localDateTime(new Date(instant).toISOString(), zone)) + ((instant % 1000 + 1000) % 1000);
    const delta = target - shown;
    if (!delta) return new Date(instant).toISOString();
    instant += delta;
  }
  throw new Error("La fecha y hora no existen en la zona horaria seleccionada.");
}
/** Native inputs display seconds; untouched fields retain original milliseconds. */
export function correctedInstant(value: string, original: string | null | undefined, zone: string): string {
  if (original && wallClock(value) === wallClock(localDateTime(original, zone))) return original;
  return localToInstant(value, zone);
}
export function reportQuery({
  format, report, search = "", branch = "", from = "", to = "", person = "",
}: {
  format: string; report: string; search?: string; branch?: string; from?: string; to?: string; person?: string;
}): string {
  const q = new URLSearchParams({ report, format });
  if (search.trim()) q.set("q", search.trim());
  if (branch) q.set("branch", branch);
  if (!["people", "present"].includes(report)) {
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    q.set("dateField", report === "exits" ? "exit" : "entry");
  }
  if (report === "history" && person) q.set("person", person);
  return q.toString();
}
export function spanishError(error: unknown): string {
  if (error instanceof TypeError || error instanceof Error && /failed to fetch|fetch failed|networkerror|load failed|network request failed/i.test(error.message)) {
    return "No se pudo conectar con el sistema. Revisa tu conexión e inténtalo de nuevo.";
  }
  return error instanceof Error ? error.message : "No se pudo completar la solicitud. Inténtalo de nuevo.";
}
