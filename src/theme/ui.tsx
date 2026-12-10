import React from "react";
import { Box, Container, Typography } from "@mui/material";
import type { Breakpoint, SxProps, Theme } from "@mui/material";

import { colors, HERO_OVERLAP, radius, type } from "./tokens";

/**
 * Shared pieces of the hub app's look: the navy hero, section headers and date badges.
 * This file is copied, unchanged, into easy-agility, easy-agility-hub-web and
 * easy-agility-results: edit all three together.
 */

/**
 * The navy hero's background: flat navy with the app's two faint rings.
 * Drawn with gradients (no positioned children), so the card after the hero
 * can overlap its bottom edge without any z-index.
 */
export const heroBackground = [
  "radial-gradient(circle at calc(100% - 30px) 20px, transparent 107px, rgba(255,255,255,0.05) 108px, rgba(255,255,255,0.05) 140px, transparent 141px)",
  "radial-gradient(circle at 10px 100%, transparent 53px, rgba(255,111,0,0.1) 54px, rgba(255,111,0,0.1) 70px, transparent 71px)",
  colors.navy,
].join(", ");

/** A navy hero as a rounded card inside the page, for headers that sit within a container. */
export const heroCardSx = {
  background: heroBackground,
  color: colors.white,
  borderRadius: `${radius.xl}px`,
  boxShadow: "none",
} as const;

/** A chip sitting on the navy hero. */
export const onHeroChipSx = {
  color: colors.white,
  backgroundColor: colors.heroFill,
  border: `1px solid ${colors.heroLine}`,
  "& .MuiChip-icon": { color: colors.white },
} as const;

/** A button or icon button sitting on the navy hero or header. */
export const onHeroButtonSx = {
  color: colors.white,
  backgroundColor: colors.heroFill,
  border: `1px solid ${colors.heroLine}`,
  "&:hover": { backgroundColor: "rgba(255,255,255,0.18)" },
} as const;

/** The orange uppercase line above a hero title. */
export const kickerSx = {
  display: "block",
  color: colors.accent,
  fontSize: type.kicker.fontSize,
  fontWeight: type.kicker.fontWeight,
  letterSpacing: type.kicker.letterSpacing,
  textTransform: "uppercase",
  lineHeight: 1.4,
  mb: 0.75,
} as const;

type PageHeroProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  kicker?: React.ReactNode;
  /** The page's own controls under the title, e.g. tabs or chips. */
  children?: React.ReactNode;
  /** Something on the right of the title, e.g. a count chip. */
  aside?: React.ReactNode;
  /** Let the next card overlap the hero's bottom edge (default). */
  overlap?: boolean;
  maxWidth?: Breakpoint | false;
  align?: "left" | "center";
  /** The heading element for the title (default h1). */
  titleComponent?: React.ElementType;
  sx?: SxProps<Theme>;
};

/** A page's navy hero: kicker, big bold title and subtitle, full width. Put it first on the page. */
export function PageHero({
  title,
  subtitle,
  kicker,
  children,
  aside,
  overlap = true,
  maxWidth = "lg",
  align = "left",
  titleComponent = "h1",
  sx,
}: PageHeroProps) {
  return (
    <Box
      sx={[
        {
          background: heroBackground,
          color: colors.white,
          pt: { xs: 3, md: 4.5 },
          pb: overlap ? `calc(24px + ${HERO_OVERLAP}px)` : { xs: 3, md: 4 },
          mb: overlap ? `-${HERO_OVERLAP}px` : 0,
          textAlign: align,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Container maxWidth={maxWidth}>
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { xs: align === "center" ? "center" : "flex-start", md: "center" },
            justifyContent: align === "center" ? "center" : "space-between",
            gap: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            {kicker ? (
              <Typography component="div" sx={kickerSx}>
                {kicker}
              </Typography>
            ) : null}
            <Typography
              component={titleComponent}
              sx={{
                color: colors.white,
                fontWeight: 700,
                fontSize: { xs: 32, md: 40 },
                lineHeight: { xs: "38px", md: "46px" },
                m: 0,
                overflowWrap: "anywhere",
              }}
            >
              {title}
            </Typography>
            {subtitle ? (
              <Typography
                component="div"
                sx={{
                  color: colors.heroText,
                  fontSize: { xs: 16, md: 17 },
                  lineHeight: { xs: "22px", md: "24px" },
                  mt: 0.75,
                  maxWidth: 680,
                  mx: align === "center" ? "auto" : 0,
                }}
              >
                {subtitle}
              </Typography>
            ) : null}
          </Box>
          {aside ? <Box sx={{ flexShrink: 0 }}>{aside}</Box> : null}
        </Box>
        {children ? <Box sx={{ mt: 2 }}>{children}</Box> : null}
      </Container>
    </Box>
  );
}

type SectionHeaderProps = {
  title: React.ReactNode;
  /** A small link-like action on the right. */
  action?: React.ReactNode;
  /** The heading element (default h2). */
  component?: React.ElementType;
  sx?: SxProps<Theme>;
};

/** A small, uppercase, spaced section header in muted navy. */
export function SectionHeader({ title, action, component = "h2", sx }: SectionHeaderProps) {
  return (
    <Box
      sx={[
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          mt: 3,
          mb: 1.25,
          px: 0.5,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Typography
        component={component}
        sx={{
          flex: 1,
          m: 0,
          color: colors.textMuted,
          fontSize: type.section.fontSize,
          fontWeight: type.section.fontWeight,
          letterSpacing: type.section.letterSpacing,
          textTransform: "uppercase",
          lineHeight: 1.5,
        }}
      >
        {title}
      </Typography>
      {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
    </Box>
  );
}

const DATE_TONES = {
  accent: { box: { backgroundColor: colors.accentSoft }, day: colors.accentStrong, month: colors.navy },
  navy: { box: { backgroundColor: colors.navy }, day: colors.white, month: colors.heroText },
  onHero: {
    box: { backgroundColor: colors.heroFill, border: `1px solid ${colors.heroLine}` },
    day: colors.white,
    month: colors.heroText,
  },
} as const;

/**
 * The day and short month of a date, e.g. 14 / DEC. Hidden from screen readers:
 * the card it sits in says the full date.
 */
export function DateBadge({
  date,
  tone = "accent",
  sx,
}: {
  date: string;
  tone?: keyof typeof DATE_TONES;
  sx?: SxProps<Theme>;
}) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const t = DATE_TONES[tone];
  return (
    <Box
      aria-hidden
      sx={[
        {
          width: 56,
          flexShrink: 0,
          py: 1,
          borderRadius: `${radius.md}px`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          ...t.box,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box component="span" sx={{ fontSize: 24, lineHeight: "28px", fontWeight: 700, color: t.day }}>
        {d.getDate()}
      </Box>
      <Box component="span" sx={{ fontSize: 13, fontWeight: 700, letterSpacing: "1px", color: t.month }}>
        {d.toLocaleDateString("en-GB", { month: "short" }).toUpperCase()}
      </Box>
    </Box>
  );
}
