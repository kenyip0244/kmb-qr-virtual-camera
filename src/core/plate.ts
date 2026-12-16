export const KMB_VC_BASE_URL = 'https://www.kmb.hk/?action=vc&vid=';

/**
 * Formats a vehicle license plate:
 * - strips all whitespace characters (spaces, tabs, newlines)
 * - converts English letters to uppercase
 */
export function formatPlate(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

/**
 * Validates that a formatted plate is non-empty and contains only ASCII letters/digits/hyphens.
 */
export function isValidPlate(raw: string): boolean {
  const formatted = formatPlate(raw);
  return /^[A-Z0-9-]{2,12}$/.test(formatted);
}

/**
 * Dynamically builds the KMB vehicle check-in URL from a plate input.
 * Example: "ab 1234" -> "https://www.kmb.hk/?action=vc&vid=AB1234"
 */
export function buildKmbUrl(rawPlate: string): string {
  const formatted = formatPlate(rawPlate);
  if (!formatted) return '';
  return `${KMB_VC_BASE_URL}${encodeURIComponent(formatted)}`;
}
