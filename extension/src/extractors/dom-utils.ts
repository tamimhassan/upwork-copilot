/**
 * Shared DOM extraction utilities used by both search-page and job-detail extractors.
 */

export function safeText(el: Element | null): string {
  return el?.textContent?.trim() ?? '';
}

export function safeAttr(el: Element | null, attr: string): string {
  return el?.getAttribute(attr)?.trim() ?? '';
}

export function parseNumber(text: string): number {
  const cleaned = text.replace(/[^0-9.]/g, '');
  return parseFloat(cleaned) || 0;
}

/**
 * Parses Upwork's abbreviated spend amounts like "$3K+", "$1M+", "$50K+".
 * parseNumber() strips the K/M suffix and returns a tiny number — this does it right.
 */
export function parseSpentAmount(text: string): number {
  const t = text.trim().toUpperCase().replace(/\s/g, '');
  const match = t.match(/\$?([\d.]+)\s*([KMB]?)\+?/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  const suffix = match[2];
  if (suffix === 'K') return num * 1_000;
  if (suffix === 'M') return num * 1_000_000;
  if (suffix === 'B') return num * 1_000_000_000;
  return num;
}

/**
 * Parses an hourly rate range string like "$15.00 - $25.00".
 * Returns [min, max] or null if no match.
 */
export function parseHourlyRange(text: string): [number, number] | null {
  const parts = text.match(/\$?([\d.]+)\s*-\s*\$?([\d.]+)/);
  return parts ? [parseNumber(parts[1]), parseNumber(parts[2])] : null;
}

/**
 * Extracts a numeric field with fallback: try data-test element first,
 * then regex match on container text, then default to 0.
 */
export function extractNumericField(container: Element, selector: string, regex: RegExp): number {
  const el = container.querySelector(selector);
  if (el) return parseNumber(safeText(el));
  const match = safeText(container).match(regex);
  return match ? parseNumber(match[1]) : 0;
}
