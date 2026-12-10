import { createTheme } from "@mui/material/styles";

import AGILITY_THEME from "./agilityTheme";

/**
 * The admin's theme: the shared Easy Agility theme (./agilityTheme, ./tokens and ./ui
 * are copies of easy-agility-hub-web's, kept unchanged), plus admin-only additions.
 */
const ADMIN_THEME = createTheme(AGILITY_THEME, {
  components: {
    // A field's floating label is 13px (16px × 0.8125), not MUI's 12px (× 0.75),
    // so nothing in the app goes below 13px. The outline's notch is widened to match.
    MuiInputLabel: {
      styleOverrides: {
        shrink: {
          transform: "translate(14px, -10px) scale(0.8125)",
          maxWidth: "calc(123% - 32px)",
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: {
          "& legend": { fontSize: "0.8125em" },
        },
      },
    },
  },
});

export default ADMIN_THEME;
