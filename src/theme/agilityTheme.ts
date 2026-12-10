import { createTheme, Theme } from "@mui/material/styles";
import type { Shadows } from "@mui/material/styles";

import { colors, fontFamily, radius, shadow, type } from "./tokens";

/**
 * Easy Agility MUI theme, built from ./tokens to match the hub mobile app.
 * This file is copied, unchanged, into easy-agility, easy-agility-hub-web and
 * easy-agility-results: edit all three together.
 *
 * Colour rules per component use the `variants` API rather than nested class
 * selectors, so a page's own `sx` still wins over the theme.
 */

const mid = "0 6px 14px rgba(0,57,90,0.12)";
const high = "0 14px 32px rgba(0,57,90,0.2)";
const shadows = [
  "none",
  shadow.card,
  shadow.card,
  mid,
  mid,
  mid,
  ...Array(7).fill(shadow.raised),
  ...Array(12).fill(high),
] as Shadows;

const AGILITY_THEME: Theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: colors.navy,
      light: colors.navyMid,
      dark: colors.navyDark,
      contrastText: colors.white,
    },
    secondary: {
      main: colors.accentStrong,
      light: colors.accent,
      dark: colors.accentText,
      contrastText: colors.white,
    },
    error: { main: colors.error },
    info: { main: colors.navyMid },
    text: {
      primary: colors.text,
      secondary: colors.textMuted,
      disabled: "rgba(0,57,90,0.38)",
    },
    background: {
      default: colors.page,
      paper: colors.white,
    },
    action: {
      hover: "rgba(0,57,90,0.04)",
      selected: "rgba(0,57,90,0.08)",
      active: "rgba(0,57,90,0.54)",
    },
    divider: colors.border,
  },
  shape: {
    // sx borderRadius 2 → 14px (the app's md radius).
    borderRadius: 7,
  },
  shadows,
  typography: {
    fontFamily,
    fontSize: 14,
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 600,
    fontWeightBold: 700,
    // No colours on variants: text inherits the page's navy (index.css),
    // so headings on a navy hero stay white.
    h1: { fontSize: "2.5rem", fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.01em" },
    h2: { fontSize: "2rem", fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em" },
    h3: { fontSize: "1.75rem", fontWeight: 700, lineHeight: 1.25 },
    h4: { fontSize: "1.5rem", fontWeight: 700, lineHeight: 1.3 },
    h5: { fontSize: "1.25rem", fontWeight: 700, lineHeight: 1.35 },
    h6: { fontSize: "1.125rem", fontWeight: 700, lineHeight: 1.35 },
    subtitle1: { fontSize: "1rem", fontWeight: 600, lineHeight: 1.4 },
    subtitle2: { fontSize: "0.875rem", fontWeight: 600, lineHeight: 1.45 },
    body1: { fontSize: "1rem", lineHeight: 1.5 },
    body2: { fontSize: "0.875rem", lineHeight: 1.45 },
    button: { textTransform: "none", fontWeight: 700, letterSpacing: "0.01em" },
    caption: { fontSize: "0.8125rem", lineHeight: 1.4 },
    overline: {
      fontSize: `${type.section.fontSize}px`,
      fontWeight: type.section.fontWeight,
      letterSpacing: type.section.letterSpacing,
      textTransform: "uppercase",
      lineHeight: 1.5,
    },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: radius.md,
          textTransform: "none",
          fontWeight: 700,
          boxShadow: "none",
          transition: "background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease",
          "&:hover": { boxShadow: "none" },
          "&:active": { transform: "scale(0.99)" },
        },
        sizeSmall: { minHeight: 34, borderRadius: 12, padding: "5px 14px", fontSize: "0.875rem" },
        sizeMedium: { minHeight: 40, padding: "8px 20px", fontSize: "0.9375rem" },
        sizeLarge: { minHeight: 52, padding: "12px 24px", fontSize: "1.0625rem" },
      },
      variants: [
        // Primary: the one main action, in orange.
        {
          props: { variant: "contained", color: "primary" },
          style: {
            backgroundColor: colors.accentStrong,
            color: colors.white,
            "&:hover": { backgroundColor: colors.accentStrongHover },
          },
        },
        {
          props: { variant: "contained", color: "secondary" },
          style: {
            backgroundColor: colors.accentStrong,
            color: colors.white,
            "&:hover": { backgroundColor: colors.accentStrongHover },
          },
        },
        // Secondary: white with a navy outline.
        {
          props: { variant: "outlined", color: "primary" },
          style: {
            backgroundColor: colors.white,
            color: colors.navy,
            border: `1.5px solid ${colors.borderStrong}`,
            "&:hover": {
              backgroundColor: colors.navyTint,
              border: `1.5px solid ${colors.navy}`,
            },
          },
        },
        {
          props: { variant: "outlined", color: "secondary" },
          style: {
            backgroundColor: colors.white,
            color: colors.accentText,
            border: `1.5px solid rgba(226,95,0,0.45)`,
            "&:hover": {
              backgroundColor: colors.accentSoft,
              border: `1.5px solid ${colors.accentStrong}`,
            },
          },
        },
        // Destructive: white with a red outline.
        {
          props: { variant: "outlined", color: "error" },
          style: {
            backgroundColor: colors.white,
            color: colors.error,
            border: `1.5px solid ${colors.errorBorder}`,
            "&:hover": {
              backgroundColor: colors.overdueBg,
              border: `1.5px solid ${colors.error}`,
            },
          },
        },
        {
          props: { variant: "text", color: "primary" },
          style: {
            color: colors.navy,
            "&:hover": { backgroundColor: colors.navyTint },
          },
        },
      ],
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          transition: "background-color 0.15s ease, opacity 0.15s ease",
          "&:hover": { backgroundColor: colors.navyTint },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: radius.md },
        outlined: { borderColor: colors.border },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: radius.lg,
          boxShadow: shadow.card,
          border: "none",
          transition: "box-shadow 0.15s ease",
        },
      },
      variants: [
        {
          props: { variant: "outlined" },
          style: { boxShadow: "none", border: `1px solid ${colors.border}` },
        },
      ],
    },
    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: 20,
          "&:last-child": { paddingBottom: 20 },
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: {
        root: { "&:hover .MuiCardActionArea-focusHighlight": { opacity: 0.03 } },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: radius.xl, boxShadow: shadow.raised },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: { fontSize: "1.25rem", fontWeight: 700 },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: radius.md, boxShadow: shadow.raised },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: { borderRadius: radius.md },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: radius.sm,
          margin: "2px 6px",
          "&:hover": { backgroundColor: colors.navyTint },
          "&.Mui-selected": { backgroundColor: "rgba(0,57,90,0.08)" },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: radius.pill,
          fontWeight: 600,
          "& .MuiChip-icon": { color: "inherit" },
        },
        sizeMedium: { height: 34, fontSize: "0.875rem" },
        sizeSmall: { height: 26, fontSize: "0.8125rem" },
      },
      variants: [
        // Unselected: white with a light navy outline.
        {
          props: { variant: "outlined" },
          style: {
            backgroundColor: colors.white,
            color: colors.navy,
            border: `1.5px solid ${colors.chipBorder}`,
          },
        },
        {
          props: { variant: "outlined", color: "primary" },
          style: { border: `1.5px solid ${colors.navy}` },
        },
        // Filled chips are the app's badges; filled primary is a selected chip.
        {
          props: { variant: "filled", color: "default" },
          style: { backgroundColor: colors.mutedBg, color: colors.navy },
        },
        {
          props: { variant: "filled", color: "primary" },
          style: { backgroundColor: colors.navy, color: colors.white },
        },
        {
          props: { variant: "filled", color: "secondary" },
          style: { backgroundColor: colors.accentSoft, color: colors.accentText },
        },
        {
          props: { variant: "filled", color: "success" },
          style: { backgroundColor: colors.successBg, color: colors.successText },
        },
        {
          props: { variant: "filled", color: "warning" },
          style: { backgroundColor: colors.warningBg, color: colors.warningText },
        },
        {
          props: { variant: "filled", color: "error" },
          style: { backgroundColor: colors.overdueBg, color: colors.overdueText },
        },
        {
          props: { variant: "filled", color: "info" },
          style: { backgroundColor: colors.infoBg, color: colors.navy },
        },
      ],
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.md,
          backgroundColor: colors.inputBg,
          transition: "background-color 0.15s ease",
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.border,
            borderWidth: 1.5,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: colors.borderStrong },
          "&.Mui-focused": { backgroundColor: colors.white },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.navy,
            borderWidth: 1.5,
          },
          "&.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: colors.error },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        // A segmented control: a white track with the selected segment in navy.
        root: {
          minHeight: 48,
          padding: 4,
          borderRadius: radius.md,
          backgroundColor: colors.white,
          border: `1px solid ${colors.border}`,
        },
        flexContainer: { gap: 4 },
        indicator: { display: "none" },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 40,
          borderRadius: 11,
          textTransform: "none",
          fontSize: "0.9375rem",
          fontWeight: 600,
          color: colors.navy,
          opacity: 1,
          "&:hover": { backgroundColor: colors.navyTint },
          "&.Mui-selected": {
            backgroundColor: colors.navy,
            color: colors.white,
            fontWeight: 700,
          },
        },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          padding: 4,
          gap: 4,
          borderRadius: radius.md,
          backgroundColor: colors.white,
          border: `1px solid ${colors.border}`,
        },
        grouped: {
          border: 0,
          borderRadius: 11,
          "&:not(:first-of-type)": { borderRadius: 11, marginLeft: 0, borderLeft: 0 },
          "&:not(:last-of-type)": { borderRadius: 11 },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          fontWeight: 600,
          color: colors.navy,
          "&.Mui-selected": {
            backgroundColor: colors.navy,
            color: colors.white,
            fontWeight: 700,
            "&:hover": { backgroundColor: colors.navyMid },
          },
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: radius.sm + 2, alignItems: "flex-start" },
      },
      // The app's Banner tones.
      variants: [
        {
          props: { variant: "standard", severity: "error" },
          style: {
            backgroundColor: colors.overdueBg,
            color: colors.error,
            "& .MuiAlert-icon": { color: colors.error },
          },
        },
        {
          props: { variant: "standard", severity: "success" },
          style: {
            backgroundColor: colors.successBg,
            color: colors.successText,
            "& .MuiAlert-icon": { color: colors.successText },
          },
        },
        {
          props: { variant: "standard", severity: "warning" },
          style: {
            backgroundColor: colors.warningBg,
            color: colors.warningText,
            "& .MuiAlert-icon": { color: colors.warningText },
          },
        },
        {
          props: { variant: "standard", severity: "info" },
          style: {
            backgroundColor: colors.infoBg,
            color: colors.navy,
            "& .MuiAlert-icon": { color: colors.navy },
          },
        },
      ],
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderBottomColor: colors.border },
        head: { backgroundColor: colors.cardHeader, fontWeight: 700, color: colors.navy },
      },
    },
    MuiStepIcon: {
      styleOverrides: {
        root: {
          color: colors.mutedBg,
          "& .MuiStepIcon-text": { fill: colors.navy, fontWeight: 700 },
          "&.Mui-active": { color: colors.navy },
          "&.Mui-active .MuiStepIcon-text": { fill: colors.white },
          // Completed steps get the app's orange tick.
          "&.Mui-completed": { color: colors.accentStrong },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { boxShadow: "none" },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: { borderRight: `1px solid ${colors.border}`, backgroundColor: colors.white },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { backgroundColor: colors.navy, fontSize: "0.8125rem", borderRadius: 8 },
        arrow: { color: colors.navy },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: { borderColor: colors.border },
      },
    },
  },
});

export default AGILITY_THEME;
