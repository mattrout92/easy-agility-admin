import { colors, radius, shadow } from "./tokens";

/** A dialog: a white, rounded, raised card that fits a phone screen. */
export const modalStyle = {
  position: "absolute" as "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: 400,
  maxWidth: "calc(100vw - 32px)",
  maxHeight: "calc(100vh - 32px)",
  overflowY: "auto" as "auto",
  boxSizing: "border-box" as "border-box",
  bgcolor: colors.white,
  borderRadius: `${radius.xl}px`,
  boxShadow: shadow.raised,
  outline: "none",
  p: { xs: 2.5, sm: 3 },
};
