// Onde's design tokens: the single source for colours, type, spacing and radius.
// Meaning and usage of each colour: design/BRAND.md. The web's twin is
// apps/web/src/app/globals.css: change both together.

export const colors = {
  // Indigo: text, logo, dark surfaces. The brand's "black".
  ink: "#161468",
  ink2: "#3b3a7a",
  ink3: "#5d5c86",
  // Sand: backgrounds. The brand's "white".
  paper: "#f4ebdd",
  paper2: "#ece0cc",
  paper3: "#f8f2e8",
  white: "#ffffff",
  line: "#ece2d2",
  line2: "#e0d3bd",
  // Electric blue: brand surfaces, and always and only the person using the app.
  brand: "#2b35de",
  user: "#2b35de",
  // The parade: head magenta, middle yellow, tail plum.
  head: "#fd16ba",
  middle: "#fbb724",
  tail: "#7e2364",
  // Magenta dark enough for text on sand: `head` on sand is for shapes only.
  headText: "#b8008a",
  ok: "#0f8f5f",
  warnText: "#8a5a00",
  alert: "#c0271b",
} as const;

// Montserrat: the files are loaded in src/app/_layout.tsx with these names.
export const fonts = {
  regular: "Montserrat_400Regular",
  bold: "Montserrat_700Bold",
  extraBold: "Montserrat_800ExtraBold",
  black: "Montserrat_900Black",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

export const type = {
  // Headlines in 900 with tight tracking, like the web's `.display-font`.
  display: { fontFamily: fonts.black, fontSize: 30, lineHeight: 34, letterSpacing: -0.6, color: colors.ink },
  title: { fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 28, color: colors.ink },
  headline: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.ink },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.ink3 },
} as const;

// The map's own colours (design/BRAND.md, "Colour"). Points of interest are
// told apart from the parade by shape too: rounded squares, not circles.
export const mapColors = {
  head: colors.head,
  middle: colors.middle,
  tail: colors.tail,
  user: colors.user,
  // The stretch already walked, and the one still ahead (dotted).
  courseDone: "#cdbb9c",
  courseAhead: colors.ink,
  business: "#2fa898",
  service: "#3b3a7a",
  firstAid: colors.alert,
  roadClosure: colors.warnText,
} as const;
