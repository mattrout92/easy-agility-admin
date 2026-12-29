import React, { useState } from "react";
import { Alert, Box, Button, Card, CardContent, TextField, Typography } from "@mui/material";
import { colors, radius, shadow } from "../../theme/tokens";
import { heroBackground, kickerSx } from "../../theme/ui";
import dogLogo from "../../assets/easy-agility-dog-white.png";
import { RING_MESSAGES, RingSession, RingSignInError } from "./ringSession";

/**
 * The ring app's sign-in: one of the show's managers signs this device in for
 * 24 hours. Fills the screen; the password is cleared as soon as it's used.
 */
export function SignIn({
  showName,
  reason,
  defaultEmail = "",
  signIn,
  onSignedIn,
  onCancel,
}: {
  showName?: string;
  /** Why the device needs signing in again, e.g. the session ended. */
  reason?: string;
  defaultEmail?: string;
  signIn: (email: string, password: string) => Promise<RingSession>;
  onSignedIn: (session: RingSession) => void;
  /** Given while still signed in (signing in again early): shows Cancel. */
  onCancel?: () => void;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    setError("");
    const typed = password;
    setPassword("");
    try {
      const session = await signIn(email.trim(), typed);
      setBusy(false);
      onSignedIn(session);
    } catch (err) {
      setBusy(false);
      setError(err instanceof RingSignInError ? err.message : RING_MESSAGES.offline);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        background: heroBackground,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        px: 2,
        py: 4,
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 440 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 2 }}>
          <Box component="img" src={dogLogo} alt="" sx={{ width: 36, height: 20, objectFit: "contain" }} />
          <Typography component="div" sx={{ color: colors.white, fontSize: 17, fontWeight: 700 }}>
            Easy Agility
          </Typography>
        </Box>
        <Card sx={{ borderRadius: `${radius.xl}px`, boxShadow: shadow.card }}>
          <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
            <Typography component="div" sx={kickerSx}>
              Ring admin{showName ? ` · ${showName}` : ""}
            </Typography>
            <Typography
              component="h1"
              id="ring-sign-in-title"
              sx={{ fontSize: 26, lineHeight: "32px", fontWeight: 700, color: colors.navy, m: 0, mb: 1 }}
            >
              Sign in to run the ring
            </Typography>
            <Typography variant="body1" color="text.secondary" mb={2}>
              Only this show's managers can sign in. Sign-in lasts 24 hours on this device.
            </Typography>
            {reason && !error && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {reason}
              </Alert>
            )}
            {error && (
              <Alert severity="error" sx={{ mb: 2 }} role="alert">
                {error}
              </Alert>
            )}
            <Box
              component="form"
              aria-labelledby="ring-sign-in-title"
              noValidate
              onSubmit={(e: React.FormEvent) => {
                e.preventDefault();
                submit();
              }}
            >
              <TextField
                fullWidth
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                inputProps={{ autoCapitalize: "none", autoCorrect: "off", spellCheck: false }}
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                sx={{ mb: 2.5 }}
              />
              <Box display="flex" gap={1.5} flexWrap="wrap">
                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  disabled={busy || !email.trim() || !password}
                  sx={{ flex: "1 1 160px", minHeight: 48, fontWeight: 700 }}
                >
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
                {onCancel && (
                  <Button
                    variant="outlined"
                    color="primary"
                    onClick={onCancel}
                    disabled={busy}
                    sx={{ flex: "1 1 120px", minHeight: 48 }}
                  >
                    Cancel
                  </Button>
                )}
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
