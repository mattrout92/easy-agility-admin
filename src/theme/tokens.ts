/**
 * Easy Agility design tokens, shared by the websites and the hub mobile app.
 *
 * The source of truth is the mobile app's `src/theme.ts` (easy-agility-hub-mobile).
 * This file is copied, unchanged, into easy-agility, easy-agility-hub-web and
 * easy-agility-results: edit all three together.
 *
 * Palette colours stay as 6-digit hex, because some pages append an alpha suffix
 * (e.g. `${theme.palette.primary.main}06`).
 */

export const colors = {
  navy: "#00395A",
  navyMid: "#1a5a7a",
  navyDark: "#002A43",
  /** Highlights, date badges, the hero kicker. Too light behind white text. */
  accent: "#FF6F00",
  /** Main button fill: a deeper orange that white bold text can be read on. */
  accentStrong: "#E25F00",
  accentStrongHover: "#C95400",
  accentSoft: "#FFF3E8",
  /** Orange text on accentSoft (at least 4.5:1). */
  accentText: "#A34400",
  page: "#f5f4f0",
  text: "#00395A",
  /** Secondary text: at least 4.5:1 on white and on the page colour. */
  textMuted: "rgba(0,57,90,0.74)",
  white: "#ffffff",
  border: "rgba(0,57,90,0.14)",
  /** Outlined (secondary) buttons. */
  borderStrong: "rgba(0,57,90,0.28)",
  /** Unselected chips. */
  chipBorder: "rgba(0,57,90,0.2)",
  /** Field background before it's focused. */
  inputBg: "#fafbfc",
  /** A hovered or pressed row, a light navy tint. */
  navyTint: "rgba(0,57,90,0.05)",
  /** Light navy fill for info banners and chips (solid, so it also works on the navy hero). */
  infoBg: "#f0f3f5",
  cardHeader: "#fafafa",
  error: "#b42318",
  /** Destructive (outlined) buttons. */
  errorBorder: "rgba(180,35,24,0.4)",
  warningBg: "#fff4e5",
  warningText: "#8a4b08",
  successBg: "#e8f5e9",
  successText: "#1b5e20",
  overdueBg: "#fdecea",
  overdueText: "#b42318",
  mutedBg: "#eceff1",
  mutedText: "#455a64",
  /** On the navy hero. */
  heroText: "rgba(255,255,255,0.8)",
  heroFill: "rgba(255,255,255,0.1)",
  heroLine: "rgba(255,255,255,0.14)",
} as const;

/** Corner radii in px. */
export const radius = { sm: 10, md: 14, lg: 18, xl: 22, pill: 999 } as const;

/** Spacing in px. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

/** How far the first card overlaps the bottom of a navy hero, in px. */
export const HERO_OVERLAP = 28;

export const shadow = {
  /** Cards on the page. */
  card: "0 3px 10px rgba(0,57,90,0.08)",
  /** Things that float: the login card, menus, dialogs. */
  raised: "0 8px 18px rgba(0,57,90,0.16)",
} as const;

export const fontFamily = `"Fredoka", "Nunito", "Comfortaa", "Quicksand", -apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", sans-serif`;

/** Text sizes in px. Nothing goes below 13. */
export const type = {
  kicker: { fontSize: 13, fontWeight: 700, letterSpacing: "2.5px" },
  display: { fontSize: 34, lineHeight: "40px", fontWeight: 700 },
  title: { fontSize: 30, lineHeight: "36px", fontWeight: 700 },
  heading: { fontSize: 18, lineHeight: "24px", fontWeight: 700 },
  body: { fontSize: 16, lineHeight: "22px" },
  meta: { fontSize: 14, lineHeight: "20px" },
  small: { fontSize: 13, lineHeight: "18px" },
  /** Small uppercase section headers. */
  section: { fontSize: 13, fontWeight: 700, letterSpacing: "1.4px", textTransform: "uppercase" },
} as const;
