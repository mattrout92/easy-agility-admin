import React, { useEffect, useState } from "react";
import "./App.css";
import {
  Alert,
  Box,
  Button,
  CssBaseline,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Modal,
  Select,
  Snackbar,
  TextField,
  Typography,
  Container,
  Card,
  CardContent,
  Tabs,
  Tab,
  Chip,
  IconButton,
  RadioGroup,
  Radio,
  FormControlLabel,
  FormLabel,
  Checkbox,
  Dialog,
} from "@mui/material";
import {
  PlayArrow,
  Queue,
  Settings,
  Refresh,
  Warning,
  CheckCircle,
  Cancel,
  Timer,
  Speed,
  Campaign,
  EmojiEvents,
  Logout,
  Lock,
  PersonRemove,
  Undo,
} from "@mui/icons-material";
import axios from "axios";
import { colors, HERO_OVERLAP, radius, shadow, type } from "./theme/tokens";
import { heroBackground, kickerSx, onHeroButtonSx } from "./theme/ui";
import { modalStyle } from "./theme/modal";
import dogLogo from "./assets/easy-agility-dog-white.png";
import {
  ConfirmRunChange,
  RunsDialog,
} from "./Components/RunWithdrawals/component";
import { reinstateRun, RunChange } from "./Components/RunWithdrawals/runs";
import { SignIn } from "./Components/RingSession/SignIn";
import {
  attachRingSession,
  clearRingSession,
  endsSoon,
  formatSessionEnd,
  isActive,
  loadRingSession,
  RING_MESSAGES,
  RingSession,
  saveRingSession,
  signIn as ringSignIn,
} from "./Components/RingSession/ringSession";
import { HandlerNote, HandlerNoteChip } from "./Components/RingNotes/component";

/** A small, uppercase, spaced label in muted navy, e.g. above a card's title. */
const sectionLabelSx = {
  display: "block",
  color: colors.textMuted,
  fontSize: type.section.fontSize,
  fontWeight: type.section.fontWeight,
  letterSpacing: type.section.letterSpacing,
  textTransform: "uppercase" as "uppercase",
  lineHeight: 1.5,
};

/**
 * A scoring keypad button in a fixed colour. Hover keeps the same colour, so a
 * tapped button on a touch screen doesn't stay tinted afterwards.
 */
const keypadSx = (bg: string, fg: string = colors.white) => ({
  bgcolor: bg,
  color: fg,
  fontWeight: 700,
  borderRadius: `${radius.md}px`,
  "&:hover": { bgcolor: bg, filter: "brightness(0.92)" },
});

/**
 * Scoring keypad colours. Each key differs in both colour and lightness, so the keys
 * stay easy to tell apart at a glance, with colour blindness too. Every label is at
 * least 5:1 against its key.
 */
type KeyColour = { bg: string; fg: string };
const KEYPAD = {
  refusal: { bg: "#F2B233", fg: colors.navy }, // R: amber
  fault: { bg: "#00796B", fg: colors.white }, // 5: teal
  fault100: { bg: "#004D40", fg: colors.white }, // 100F (Pairs): dark teal
  handler: { bg: "#6A3D9A", fg: colors.white }, // H: purple
  nfc: { bg: "#7CC0EC", fg: colors.navy }, // NFC: sky blue
  eliminated: { bg: colors.error, fg: colors.white }, // E: red
};
const keySx = ({ bg, fg }: KeyColour) => keypadSx(bg, fg);

const initialsOf = (name?: string) =>
  name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "?";

/** A round photo, falling back to initials. Navy for the competitor in focus, muted in lists. */
function CompetitorAvatar({
  name,
  src,
  size = 56,
  tone = "navy",
}: {
  name?: string;
  src?: string;
  size?: number;
  tone?: "navy" | "muted";
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = !!src && src !== failed;
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: "50%",
        flexShrink: 0,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: tone === "navy" ? colors.navy : colors.mutedBg,
        color: tone === "navy" ? colors.white : colors.navy,
        fontSize: Math.round(size * 0.36),
        fontWeight: 700,
      }}
    >
      {showImage ? (
        <Box
          component="img"
          src={src}
          alt={`${name}`}
          onError={() => setFailed(src!)}
          sx={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        initialsOf(name)
      )}
    </Box>
  );
}

const formatShowDate = (date?: Date | string) => {
  if (!date) return "";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export type Entry = {
  class_name: string;
  id: number;
  queued_at: string | null;
  partnership?: string;
  time?: number;
  nfc_run?: boolean;
  eliminated?: boolean;
  total_faults?: number;
  run_data?: string[];
  last_result_class_different?: boolean;
  picture_url?: string;
  withdrawn?: boolean;
  is_wish_ticket?: boolean;
  league_points?: number;
  // Only sent to a ring device signed in to this show, and not while a
  // substitute handler is running.
  handler_picture_url?: string;
  scrime_note?: string;
  ring_session_accepted?: boolean;
};

/** "Ann Smith" from "Ann Smith and Rex (G3 - Large)". */
const handlerNameOf = (partnership?: string) =>
  (partnership || "").split(" and ")[0];

type LeaguePointsPreviewGroup = {
  height: string;
  gradesLabel: string;
  entries: Entry[];
};

type Show = {
  name: string;
  date: Date;
  venue: string;
  classes: C[];
};

type C = {
  id: number;
  name: string;
  height_grades: any;
  metadata?: any;
  status?: string;
};

const showID = 82;
const ringId = 0; // 0 is every ring: this show's classes aren't on one yet
const CLOSE_CLASS_PIN = "7359"; // PIN code required to close a class
const IS_WISHTICKET_SHOW = false;
// TEMPORARY: false opens the app without signing in. The server still decides
// what needs a session, so the sign-in screen shows only if it refuses a
// change. Set back to true to ask for sign-in up front again.
const RING_LOGIN_REQUIRED = false;

/** This device's ring session for this show, if it hasn't ended. */
const currentRingSession = (): RingSession | null => {
  const session = loadRingSession(window.localStorage);
  return isActive(session, showID, Date.now()) ? session : null;
};

// Tab Panel Component
function TabPanel({ children, value, index, ...other }: any) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
}

// Main App Component
function App() {
  // State management
  const [activeTab, setActiveTab] = useState(0);
  const [faults, setFaults] = useState<string[]>([]);
  const [faults100, setFaults100] = useState<string[]>([]);
  const [eliminated, setEliminated] = useState<boolean>(false);
  const [nfcRun, setNFCRun] = useState<boolean>(false);
  const [time, setTime] = useState<string>("0.000");
  const [points, setPoints] = useState<number[]>([]);
  const [queue, setQueue] = useState<boolean>(false);
  const [scrime, setScrime] = useState<boolean>(false);
  const [classValue, setClassValue] = useState<number>(0);
  const [height, setHeight] = useState<string>("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [queueConfirmOpen, setQueueConfirmOpen] = useState<boolean>(false);
  const [classDetailsOpen, setClassDetailsOpen] = useState<boolean>(false);
  const [submitResultOpen, setSubmitResultOpen] = useState<boolean>(false);
  const [disableSubmit, setDisableSubmit] = useState<boolean>(false);
  const [courseDistance, setCourseDistance] = useState<number>(0);
  const [courseTime, setCourseTime] = useState<number>(0);
  const [snackbarOpen, setSnackbarOpen] = useState<boolean>(false);
  const [snackbarMessage, setSnackbarMessage] = useState<string>("");
  const [snackbarSeverity, setSnackbarSeverity] = useState<"success" | "error">(
    "success",
  );
  const [leaguePointsOpen, setLeaguePointsOpen] = useState<boolean>(false);
  const [leaguePointsLoading, setLeaguePointsLoading] =
    useState<boolean>(false);
  const [leaguePointsPreview, setLeaguePointsPreview] = useState<
    LeaguePointsPreviewGroup[]
  >([]);
  const [closeClassOpen, setCloseClassOpen] = useState<boolean>(false);
  const [sendMessageOpen, setSendMessageOpen] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");
  const [changeHandlerName, setChangeHandlerName] = useState<boolean>(false);
  const [newHandlerName, setNewHandlerName] = useState<string>("");
  const [entryId, setEntryId] = useState<number>(0);
  const [bumpConfirmOpen, setBumpConfirmOpen] = useState<boolean>(false);
  const [bumpEntry, setBumpEntry] = useState<Entry>({} as Entry);
  const [closeClassPin, setCloseClassPin] = useState<string>("");
  const [isWishTicket, setIsWishTicket] = useState<boolean>(false);
  // Withdrawing runs: the competitor whose runs are open, and a reinstate
  // started from a withdrawn card, waiting for confirmation.
  const [runsEntry, setRunsEntry] = useState<Entry | null>(null);
  const [reinstateChange, setReinstateChange] = useState<RunChange | null>(
    null,
  );
  // Ring sign-in (Components/RingSession): one of the show's managers signs
  // this device in for 24 hours. Without it the sign-in screen covers the
  // app; with it, every ring request carries the session and the lists carry
  // handlers' photos and ring notes. App state stays underneath, so a change
  // refused because the session ended can be made again after signing in.
  const [ringSession, setRingSession] = useState<RingSession | null>(() => {
    const session = currentRingSession();
    if (!session) clearRingSession(window.localStorage);
    return session;
  });
  // Why the sign-in screen is showing, and the email to offer, after a
  // session ends by itself (not after signing out).
  const [signInReason, setSignInReason] = useState<string>("");
  const [lastRingEmail, setLastRingEmail] = useState<string>("");
  const [renewSignInOpen, setRenewSignInOpen] = useState<boolean>(false);
  const [signOutOpen, setSignOutOpen] = useState<boolean>(false);
  const [now, setNow] = useState<number>(() => Date.now());

  const endRingSession = (reason: string) => {
    const ended = loadRingSession(window.localStorage);
    clearRingSession(window.localStorage);
    setRingSession(null);
    setRenewSignInOpen(false);
    setSignInReason(reason);
    setLastRingEmail(reason ? ended?.email ?? "" : "");
  };

  const onRingSignedIn = (session: RingSession) => {
    saveRingSession(window.localStorage, session);
    setRingSession(session);
    setSignInReason("");
    setRenewSignInOpen(false);
    setNow(Date.now());
    // Reload, so photos and notes appear.
    refreshAfterRunChange();
  };

  const signOut = () => {
    setSignOutOpen(false);
    endRingSession("");
    refreshAfterRunChange();
  };

  // Every ring request carries the session; a refused one ends it.
  useEffect(
    () => attachRingSession(axios, currentRingSession, endRingSession),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // A clock for the session's end, also checked when the tablet wakes.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  useEffect(() => {
    if (ringSession && !isActive(ringSession, showID, now)) {
      endRingSession(RING_MESSAGES.expired);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ringSession, now]);

  const [queuedEntry, setQueuedEntry] = useState<Entry>({} as Entry);
  const [nextEntry, setNextEntry] = useState<Entry>({} as Entry);
  const [show, setShow] = useState<Show>({} as Show);
  const [heights, setHeights] = useState<string[]>([]);

  const PHOENIX_CHRISTMAS_SHOW = "Phoenix Christmas Show - 2026";
  const isPhoenixLeagueShow =
    !!show?.name &&
    show.name.includes("Phoenix") &&
    !show.name.includes(PHOENIX_CHRISTMAS_SHOW);
  const showLeaguePointsButton =
    !!show?.name &&
    (show.name.includes("JS") ||
      show.name.includes("Babel") ||
      isPhoenixLeagueShow);

  // Effects
  useEffect(() => {
    // Only check course details when in Queue tab (activeTab === 1)
    if (activeTab === 1) {
      checkCourseDetails();
    }
    getEntries(classValue);
    // eslint-disable-next-line
  }, [height, classValue, activeTab]);

  useEffect(() => {
    getShow();
    getNextEntry();
    // eslint-disable-next-line
  }, []);

  // Business Logic Functions (preserved from original)
  const handleChangeTime = (event: any) => {
    let inputValue = event.target.value;
    inputValue = inputValue.replace(/[^0-9]/g, "");
    if (inputValue === "") {
      setTime("0.000");
      return;
    }
    let numericValue = parseInt(inputValue, 10);
    numericValue = numericValue / 1000;
    const formattedValue = numericValue.toFixed(3);
    setTime(formattedValue);
  };

  const setClassMessage = async () => {
    const c = show?.classes?.find((c) => c.id === classValue);
    if (c) {
      await axios.post(`https://api.easyagility.co.uk/add-class-message`, {
        message: `${c.name} - ${message}`,
        class_id: c.id,
      });
    }
  };

  const changeHandlerNameReq = async () => {
    await axios.post(`https://api.easyagility.co.uk/change-handler-name`, {
      handler_name: newHandlerName,
      entry_id: entryId,
    });
  };

  const checkCourseDetails = () => {
    // Only check course details when in Queue tab
    if (activeTab !== 1) return;

    const c = show?.classes?.find((c) => c.id === classValue);
    if (
      c &&
      (!c?.metadata ||
        !c?.metadata[height] ||
        !c?.metadata[height].course_time ||
        !c?.metadata[height].course_distance)
    ) {
      setClassDetailsOpen(true);
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.name === "course_time") {
      setCourseTime(parseInt(event.target.value));
    } else {
      setCourseDistance(parseInt(event.target.value));
    }
  };

  const updateClassDetails = async () => {
    await axios.post("https://api.easyagility.co.uk/update-class-details", {
      class_id: classValue,
      height: height,
      course_time: courseTime,
      course_distance: courseDistance,
    });
    await getShow();
    setClassDetailsOpen(false);
  };

  const closeClass = async () => {
    await axios.post(
      `https://api.easyagility.co.uk/shows/${showID}/classes/${classValue}/close`,
    );
    for (const c of show.classes) {
      if (c.status === "open" && c.id !== classValue) {
        setClassValue(c.id);
        const heightGrades = show.classes.find(
          (cl) => cl.id === c.id,
        )?.height_grades;
        const heights = Object.keys(heightGrades);
        setHeights(heights);
        setHeight(heights[0]);
        getShow();
        break;
      }
    }
  };

  const previewLeaguePoints = async () => {
    const c = show?.classes?.find((cl) => cl.id === classValue);
    if (!c?.height_grades) {
      setSnackbarMessage("This class has no height grades configured.");
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
      return;
    }

    setLeaguePointsLoading(true);
    try {
      const groups: LeaguePointsPreviewGroup[] = [];
      const heightGrades = c.height_grades as Record<string, number[][]>;

      for (const heightKey of Object.keys(heightGrades)) {
        const gradeGroups = heightGrades[heightKey] || [];
        for (const grade of gradeGroups) {
          const gradesParam = grade.join(",");
          const response = await axios.post(
            `https://api.easyagility.co.uk/shows/${showID}/classes/${classValue}/league-points?height=${encodeURIComponent(
              heightKey,
            )}&grades=${gradesParam}&preview=true`,
          );
          groups.push({
            height: heightKey,
            gradesLabel: gradesParam,
            entries: Array.isArray(response.data) ? response.data : [],
          });
        }
      }

      setLeaguePointsPreview(groups);
      setLeaguePointsOpen(true);
    } catch (err) {
      console.error(err);
      setSnackbarMessage("Failed to preview league points.");
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
    } finally {
      setLeaguePointsLoading(false);
    }
  };

  const confirmLeaguePoints = async () => {
    setLeaguePointsLoading(true);
    try {
      for (const group of leaguePointsPreview) {
        await axios.post(
          `https://api.easyagility.co.uk/shows/${showID}/classes/${classValue}/league-points?height=${encodeURIComponent(
            group.height,
          )}&grades=${group.gradesLabel}`,
        );
      }
      setLeaguePointsOpen(false);
      setLeaguePointsPreview([]);
      setSnackbarMessage("League points have been generated for this class.");
      setSnackbarSeverity("success");
      setSnackbarOpen(true);
    } catch (err) {
      console.error(err);
      setSnackbarMessage("Failed to save league points.");
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
    } finally {
      setLeaguePointsLoading(false);
    }
  };

  const getShow = async () => {
    const response = await axios.get(
      `https://api.easyagility.co.uk/shows/${showID}?ring_id=${ringId}`,
    );
    setShow(response.data);
    const s = response.data;
    if (classValue === 0 && s) {
      for (const c of response.data.classes) {
        if (c.status === "open") {
          setClassValue(c.id);
          const heightGrades = s.classes.find(
            (cl: any) => cl.id === c.id,
          )?.height_grades;
          const heights = Object.keys(heightGrades);
          setHeights(heights);
          setHeight(heights[0]);
          break;
        }
      }
    }
    if (response.data?.classes[0].height_grades && classValue === 0) {
      const heightGrades = response.data?.classes[0].height_grades as any;
      const heights = Object.keys(heightGrades);
      setHeights(heights);
      setHeight(heights[0]);
      if (
        !response.data?.classes[0].metadata ||
        !response.data?.classes[0].metadata[heights[0]] ||
        !response.data?.classes[0].metadata[heights[0]].course_time ||
        !response.data?.classes[0].metadata[heights[0]].course_distance
      ) {
        setClassDetailsOpen(true);
      }
    }
  };

  const getNextEntry = async () => {
    // The session is sent by attachRingSession. If the server didn't accept
    // it (say the sign-in secret changed), end it now, not at the next action.
    const sent = currentRingSession()?.token;
    const response = await axios.get(
      `https://api.easyagility.co.uk/shows/${showID}/entries/next?ring_id=${ringId}`,
    );
    setNextEntry(response.data);
    if (
      sent &&
      sent === currentRingSession()?.token &&
      !response.data?.ring_session_accepted
    ) {
      endRingSession(RING_MESSAGES.notAccepted);
    }
  };

  const getEntries = async (classValue: number) => {
    if (height) {
      const response = await axios.get(
        `https://api.easyagility.co.uk/shows/${showID}/classes/${classValue}/entries?height=${encodeURIComponent(
          height,
        )}`,
      );
      setEntries(response.data);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => getEntries(classValue), 30000);
    return () => {
      clearInterval(interval);
    };
    // eslint-disable-next-line
  }, [classValue, height]);

  const queueEntry = async (entryId: number, isWishTicket: boolean = false) => {
    await axios.post(`https://api.easyagility.co.uk/entries/${entryId}/queue`, {
      is_wish_ticket: isWishTicket,
    });
    await getEntries(classValue);
  };

  const unqueueEntry = async (entryId: number) => {
    await axios.post(
      `https://api.easyagility.co.uk/entries/${entryId}/unqueue`,
    );
    await getEntries(classValue);
  };

  const notify = (message: string, severity: "success" | "error") => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  // A withdrawal can take a dog off the queue, so reload both lists.
  const refreshAfterRunChange = () => {
    getEntries(classValue).catch((err) => console.error(err));
    getNextEntry().catch((err) => console.error(err));
  };

  const bumpToTop = async (entryId: number) => {
    try {
      // Get all currently queued entries and sort them by queued_at timestamp to preserve their exact order
      const queuedEntries = entries
        .filter((entry) => entry.queued_at)
        .sort((a, b) => {
          const aTime = new Date(a.queued_at!).getTime();
          const bTime = new Date(b.queued_at!).getTime();
          return aTime - bTime; // Sort by original queue order (FIFO)
        });

      // Unqueue all competitors
      for (const entry of queuedEntries) {
        await axios.post(
          `https://api.easyagility.co.uk/entries/${entry.id}/unqueue`,
        );
      }

      // Requeue the bumped competitor first (at the top)
      await axios.post(
        `https://api.easyagility.co.uk/entries/${entryId}/queue`,
      );

      // Requeue all other competitors in their EXACT original order
      for (const entry of queuedEntries) {
        if (entry.id !== entryId) {
          await axios.post(
            `https://api.easyagility.co.uk/entries/${entry.id}/queue`,
          );
        }
      }

      await getEntries(classValue);
    } catch (error) {
      console.error("Error bumping entry to top:", error);
    }
  };

  const submitResult = async (entryId: number) => {
    setDisableSubmit(true);
    try {
      await axios.post(
        `https://api.easyagility.co.uk/entries/${entryId}/unqueue`,
      );
      await axios.post(
        `https://api.easyagility.co.uk/entries/${entryId}/results`,
        {
          id: entryId,
          partnership: nextEntry.partnership,
          time: parseFloat(time),
          nfc_run: nfcRun,
          eliminated: eliminated,
          total_faults: faults.length * 5 + faults100.length * 100,
          run_data: faults,
          points: points,
          is_wish_ticket: false,
        },
      );
    } catch (error) {
      // Nothing is cleared, so the scorer can press Submit again. Both requests
      // are safe to repeat: a second save replaces the first, it doesn't add one.
      console.error("Error submitting result:", error);
      setSnackbarMessage(
        "The result wasn't saved. Check the connection and press Submit again.",
      );
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
      setDisableSubmit(false);
      return;
    }
    setTime("");
    setPoints([]);
    setEliminated(false);
    setNFCRun(false);
    setFaults([]);
    setFaults100([]);
    try {
      await getNextEntry();
    } catch (error) {
      // The result is saved. Clear the dog that just ran, so it can't be
      // submitted again with the blank form, and let the scorer press Refresh.
      console.error("Error loading the next entry:", error);
      setNextEntry({} as Entry);
      setSnackbarMessage(
        "Result saved, but the next dog didn't load. Press Refresh.",
      );
      setSnackbarSeverity("error");
      setSnackbarOpen(true);
    }
    setDisableSubmit(false);
    setSubmitResultOpen(false);
  };

  // Note: DataGrid columns removed as we're now using a mobile-friendly card layout

  // Tab change handler
  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
    if (newValue === 0) {
      setScrime(true);
      setQueue(false);
    } else if (newValue === 1) {
      setQueue(true);
      setScrime(false);
    }
  };

  // Render warning for different class
  const renderClassWarning = () => {
    if (!nextEntry.last_result_class_different || nextEntry.id === 0)
      return null;

    return (
      <Card
        role="alert"
        sx={{
          mb: 2,
          bgcolor: colors.warningBg,
          color: colors.warningText,
        }}
      >
        <CardContent>
          <Box display="flex" alignItems="center" gap={1} mb={1.5}>
            <Warning sx={{ color: colors.warningText }} />
            <Typography variant="h6" sx={{ color: colors.warningText }}>
              New Class Warning
            </Typography>
          </Box>
          <Typography variant="body1" sx={{ color: colors.warningText }} mb={1.5}>
            The last entry was in a different class. Please review the details:
          </Typography>
          <Typography variant="h6" mb={1.5} sx={{ color: colors.navy }}>
            {nextEntry.class_name} - <strong>{nextEntry.partnership}</strong>
          </Typography>
          <Typography variant="body2" sx={{ color: colors.warningText }} mb={2.5}>
            If this is correct, continue. If incorrect, ask the queuer to
            unqueue everyone in this class and return to the correct class on
            the queuer's device.
          </Typography>
          <Box display="flex" gap={1.5} flexWrap="wrap">
            <Button
              variant="contained"
              color="primary"
              size="large"
              onClick={() => {
                setNextEntry({
                  ...nextEntry,
                  last_result_class_different: false,
                });
              }}
            >
              Continue
            </Button>
            <Button
              variant="outlined"
              color="primary"
              size="large"
              startIcon={<Refresh />}
              onClick={() => getNextEntry()}
            >
              Refresh
            </Button>
          </Box>
        </CardContent>
      </Card>
    );
  };

  // Render current competitor info
  const renderCurrentCompetitor = () => {
    if (!nextEntry.id || nextEntry.id === 0) {
      return (
        <Card sx={{ mb: 2 }}>
          <CardContent
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              py: 4,
            }}
          >
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                bgcolor: colors.infoBg,
                color: colors.navy,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                mb: 1.5,
              }}
            >
              <Queue />
            </Box>
            <Typography variant="h6" color="text.primary">
              No entries currently queued to run
            </Typography>
            <Button
              variant="outlined"
              color="primary"
              startIcon={<Refresh />}
              onClick={() => getNextEntry()}
              sx={{ mt: 2 }}
            >
              Refresh
            </Button>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography component="div" sx={{ ...sectionLabelSx, mb: 1 }}>
            Now running
          </Typography>
          {/* Wish Ticket Banner - Show prominently at the top */}
          {nextEntry.is_wish_ticket && (
            <Alert severity="info" sx={{ mb: 2 }}>
              <Typography variant="h6" fontWeight="bold">
                🎫 WISH TICKET - Second Attempt
              </Typography>
              <Typography variant="body2">
                This competitor is running their wish ticket (second attempt) in
                this class.
              </Typography>
            </Alert>
          )}

          {/* Compact Competitor Information */}
          <Box display="flex" alignItems="center" gap={2} mb={1}>
            <CompetitorAvatar
              name={nextEntry.partnership}
              src={nextEntry.picture_url}
              size={56}
            />
            {nextEntry.handler_picture_url && (
              <CompetitorAvatar
                name={handlerNameOf(nextEntry.partnership)}
                src={nextEntry.handler_picture_url}
                size={56}
              />
            )}

            {/* Compact Competitor Details */}
            <Box flex={1} minWidth={0}>
              <Typography
                variant="h6"
                fontWeight="bold"
                color="text.primary"
                mb={0.25}
                sx={{ overflowWrap: "anywhere" }}
              >
                {nextEntry.partnership}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {nextEntry.class_name} • Entry #{nextEntry.id}
              </Typography>
            </Box>
          </Box>

          {/* Compact Status and Alerts */}
          <Box display="flex" gap={1} flexWrap="wrap">
            {nextEntry.is_wish_ticket && (
              <Chip
                label="Wish Ticket"
                color="info"
                size="small"
                sx={{ fontWeight: "bold" }}
              />
            )}
            {eliminated && (
              <Chip
                label="Eliminated"
                color="error"
                icon={<Cancel />}
                size="small"
              />
            )}
            {nfcRun && (
              <Chip label="NFC" color="info" icon={<Speed />} size="small" />
            )}
          </Box>
          <HandlerNote note={nextEntry.scrime_note} sx={{ mt: 1.5 }} />
        </CardContent>
      </Card>
    );
  };

  // Render scoring interface based on class type
  const renderScoringInterface = () => {
    if (!nextEntry.id || nextEntry.id === 0) return null;

    const isSnooker = nextEntry.class_name.toLowerCase().includes("snooker");
    const isGamblers = nextEntry.class_name.toLowerCase().includes("gamblers");
    const isPairs = nextEntry.class_name.toLowerCase().includes("pairs");

    return (
      <Card>
        <CardContent sx={{ p: { xs: 1.5, sm: 2.5 }, "&:last-child": { pb: { xs: 1.5, sm: 2.5 } } }}>
          <Typography component="h2" sx={{ ...sectionLabelSx, mb: 1.5 }}>
            Scoring
          </Typography>
          {/* Submit Button - Moved to top for easy access */}
          <Button
            fullWidth
            variant="contained"
            color="primary"
            size="large"
            disabled={
              !nfcRun &&
              !eliminated &&
              (time === "" || time === "0" || time === "0.000")
            }
            onClick={() => setSubmitResultOpen(true)}
            sx={{ mb: 2, py: 2, fontSize: "1.2rem", borderRadius: `${radius.md}px` }}
            startIcon={<CheckCircle />}
          >
            Submit Result
          </Button>
          {/* Time Input */}
          <TextField
            fullWidth
            variant="outlined"
            type="number"
            label="Competitor Time"
            value={time}
            onChange={handleChangeTime}
            sx={{
              mb: 2,
              "& input": { fontSize: "1.375rem", fontWeight: 700, py: 1.75 },
            }}
            InputProps={{
              startAdornment: <Timer sx={{ mr: 1, color: "text.secondary" }} />,
            }}
          />
          {/* Class-specific scoring */}
          {isSnooker && renderSnookerScoring()}
          {isGamblers && renderGamblersScoring()}
          {!isSnooker && !isGamblers && renderStandardScoring()}
        </CardContent>
      </Card>
    );
  };

  // Render Snooker scoring
  const renderSnookerScoring = () => (
    <Box>
      <Typography variant="h6" mb={1} textAlign="center">
        Total Points: {points.reduce((sum, a) => sum + a, 0)}
      </Typography>
      <Typography variant="body2" mb={1} textAlign="center">
        Points: {points.join(", ")}
      </Typography>

      <Grid container spacing={1} mb={2}>
        {[1, 2, 3, 4, 5, 6, 7].map((point) => (
          <Grid item xs={3} key={point}>
            <Button
              variant="contained"
              disabled={eliminated}
              onClick={() => {
                const p = [...points];
                p.push(point);
                setPoints(p);
              }}
              sx={{
                // Snooker ball colours.
                ...keypadSx(
                  point === 1
                    ? "red"
                    : point === 2
                      ? "yellow"
                      : point === 3
                        ? "green"
                        : point === 4
                          ? "brown"
                          : point === 5
                            ? "blue"
                            : point === 6
                              ? "pink"
                              : "black",
                  [2, 6].includes(point) ? "black" : "white",
                ),
                width: "100%",
                minHeight: "80px",
                fontSize: "1.5rem",
              }}
            >
              {point}
            </Button>
          </Grid>
        ))}
        <Grid item xs={3}>
          <Button
            variant="contained"
            color="error"
            disabled={eliminated}
            onClick={() => setEliminated(!eliminated)}
            sx={{
              ...keySx(KEYPAD.eliminated),
              width: "100%",
              minHeight: "80px",
              fontSize: "1.5rem",
            }}
          >
            E
          </Button>
        </Grid>
      </Grid>

      <Button
        variant="outlined"
        onClick={() => {
          const p = [...points];
          p.pop();
          setPoints(p);
        }}
        fullWidth
        sx={{ py: 1.5, fontSize: "1.1rem" }}
      >
        Undo Last Point
      </Button>
    </Box>
  );

  // Render Gamblers scoring
  const renderGamblersScoring = () => (
    <Box>
      <Typography variant="h6" mb={1} textAlign="center">
        Total Points: {points.reduce((sum, a) => sum + a, 0)}
      </Typography>

      <TextField
        fullWidth
        variant="outlined"
        type="number"
        label="Points"
        value={points.reduce((sum, a) => sum + a, 0)}
        onChange={(e) => setPoints([parseInt(e.target.value) || 0])}
        sx={{ mb: 2 }}
      />

      {show?.classes?.find((c) => c.name === nextEntry.class_name)?.metadata?.[
        "gamblers_points"
      ] && (
        <Box sx={{ mb: 2 }}>
          {/* Mobile-friendly button grid - 2 columns on mobile, 4 on larger screens */}
          <Grid container spacing={1}>
            {Object.keys(
              show?.classes?.find((c) => c.name === nextEntry.class_name)
                ?.metadata?.["gamblers_points"],
            ).map((item, index) => (
              <Grid item xs={6} sm={3} key={index}>
                <Button
                  variant="contained"
                  onClick={() => {
                    setPoints([
                      ...points,
                      parseInt(
                        show?.classes?.find(
                          (c) => c.name === nextEntry.class_name,
                        )?.metadata?.["gamblers_points"][item],
                      ),
                    ]);
                  }}
                  sx={{
                    ...keypadSx(
                      (() => {
                        const pointValue = show?.classes?.find(
                          (c) => c.name === nextEntry.class_name,
                        )?.metadata?.["gamblers_points"][item];
                        // Orange is the deeper accent so white text stays readable.
                        return pointValue === 5
                          ? "green"
                          : pointValue === 4
                            ? colors.accentStrong
                            : pointValue === 2
                              ? "blue"
                              : pointValue === 1
                                ? "purple"
                                : "black";
                      })(),
                    ),
                    minHeight: { xs: "60px", md: "80px" },
                    fontSize: { xs: "1.2rem", md: "1.5rem" },
                    width: "100%",
                  }}
                >
                  {item}
                </Button>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}

      {/* Action buttons with mobile-friendly sizing */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Button
          variant="contained"
          color="error"
          onClick={() => setEliminated(!eliminated)}
          sx={{
            ...keySx(KEYPAD.eliminated),
            minHeight: { xs: "60px", md: "80px" },
            fontSize: { xs: "1.2rem", md: "1.5rem" },
          }}
          fullWidth
        >
          {eliminated ? "Undo Elimination" : "Eliminated"}
        </Button>

        <Button
          variant="outlined"
          onClick={() => {
            const p = [...points];
            p.pop();
            setPoints(p);
          }}
          fullWidth
          sx={{
            py: { xs: 1, md: 1.5 },
            fontSize: { xs: "1rem", md: "1.1rem" },
            minHeight: { xs: "48px", md: "56px" },
          }}
        >
          Undo Last Point
        </Button>
      </Box>
    </Box>
  );

  // Render standard scoring
  const renderStandardScoring = () => (
    <Box>
      {!eliminated && (
        <Typography variant="h6" mb={1} textAlign="center">
          Faults:{" "}
          {faults.length === 0 && faults100.length === 0
            ? "None"
            : faults.join(", ") + " " + faults100.join(", ")}
        </Typography>
      )}

      <Grid container spacing={1} mb={2}>
        <Grid item xs={6}>
          <Button
            variant="contained"
            onClick={() => setFaults([...faults, "R"])}
            sx={{
              ...keySx(KEYPAD.refusal),
              minHeight: "100px",
              fontSize: "2rem",
            }}
            fullWidth
          >
            R
          </Button>
        </Grid>
        <Grid item xs={6}>
          <Button
            variant="contained"
            onClick={() => setFaults([...faults, "5"])}
            sx={{
              ...keySx(KEYPAD.fault),
              minHeight: "100px",
              fontSize: "2rem",
            }}
            fullWidth
          >
            5
          </Button>
        </Grid>

        {nextEntry.class_name.toLowerCase().includes("pairs") && (
          <Grid item xs={12}>
            <Button
              variant="contained"
              onClick={() => setFaults100([...faults100, "100"])}
              sx={{
                ...keySx(KEYPAD.fault100),
                minHeight: "100px",
                fontSize: "2rem",
              }}
              fullWidth
            >
              100F
            </Button>
          </Grid>
        )}

        <Grid item xs={6}>
          <Button
            variant="contained"
            onClick={() => setFaults([...faults, "H"])}
            sx={{
              ...keySx(KEYPAD.handler),
              minHeight: "100px",
              fontSize: "2rem",
            }}
            fullWidth
          >
            H
          </Button>
        </Grid>
        <Grid item xs={6}>
          <Button
            variant="contained"
            onClick={() => setNFCRun(!nfcRun)}
            sx={{
              ...keySx(KEYPAD.nfc),
              minHeight: "100px",
              fontSize: "1.8rem",
            }}
            fullWidth
          >
            {nfcRun ? "Undo NFC" : "NFC"}
          </Button>
        </Grid>

        <Grid item xs={12}>
          <Button
            variant="contained"
            onClick={() => setEliminated(!eliminated)}
            sx={{
              ...keySx(KEYPAD.eliminated),
              minHeight: "100px",
              fontSize: "2rem",
            }}
            fullWidth
          >
            {eliminated ? "Undo Eliminated" : "Eliminated"}
          </Button>
        </Grid>
      </Grid>

      <Button
        variant="outlined"
        color="primary"
        onClick={() => {
          const f = [...faults];
          f.pop();
          setFaults(f);
        }}
        fullWidth
        sx={{ py: 1.5, fontSize: "1.1rem" }}
      >
        Undo Last Fault
      </Button>

      {nextEntry.class_name.toLowerCase().includes("pairs") && (
        <Button
          variant="outlined"
          color="primary"
          onClick={() => {
            const f = [...faults100];
            f.pop();
            setFaults100(f);
          }}
          fullWidth
          sx={{ py: 1.5, mt: 1, fontSize: "1.1rem" }}
        >
          Undo Last 100 Fault
        </Button>
      )}
    </Box>
  );

  // Render queue management
  const renderQueueManagement = () => (
    <Box>
      {classValue === 0 ? (
        <Card>
          <CardContent>
            <Typography component="div" sx={{ ...sectionLabelSx, mb: 0.5 }}>
              Queue
            </Typography>
            <Typography variant="h6" mb={2.5}>
              Please select a class to view the queue
            </Typography>
            <FormControl fullWidth>
              <InputLabel>Select A Class</InputLabel>
              <Select
                value={classValue}
                onChange={(e) => {
                  setClassValue(e.target.value as any);
                  const heightGrades = show.classes.find(
                    (c) => c.id === e.target.value,
                  )?.height_grades;
                  const heights = Object.keys(heightGrades);
                  setHeights(heights);
                  setHeight(heights[0]);
                  getEntries(e.target.value as any);
                }}
                label="Select A Class"
              >
                {show?.classes?.map((c: C, index: number) => (
                  <MenuItem key={index} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </CardContent>
        </Card>
      ) : (
        <Box>
          <Card sx={{ mb: 2 }}>
            <CardContent>
              <Typography component="div" sx={{ ...sectionLabelSx, mb: 0.5 }}>
                Queue
              </Typography>
              <Typography variant="h5" component="h2" mb={2}>
                {show?.classes?.find((c) => c.id === classValue)?.name}
              </Typography>

              <Box display="flex" gap={1} flexWrap="wrap">
                <Button
                  variant="outlined"
                  color="primary"
                  onClick={() => setClassDetailsOpen(true)}
                  startIcon={<Settings />}
                >
                  Course Details
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => setCloseClassOpen(true)}
                  startIcon={<Lock />}
                >
                  Close Class
                </Button>
                {showLeaguePointsButton && (
                  <Button
                    variant="outlined"
                    color="primary"
                    onClick={previewLeaguePoints}
                    disabled={leaguePointsLoading}
                    startIcon={<EmojiEvents />}
                  >
                    Generate League Points
                  </Button>
                )}
                <Button
                  variant="outlined"
                  color="primary"
                  onClick={() => setSendMessageOpen(true)}
                  startIcon={<Campaign />}
                >
                  PA Announcement
                </Button>
                <Button
                  variant="text"
                  color="primary"
                  onClick={() => {
                    setClassValue(0);
                    setHeight("");
                  }}
                  startIcon={<Logout />}
                >
                  Exit Class
                </Button>
              </Box>
            </CardContent>
          </Card>

          <Card sx={{ mb: 2 }}>
            <CardContent>
              <FormControl fullWidth>
                <FormLabel
                  component="legend"
                  sx={{
                    ...sectionLabelSx,
                    mb: 1.5,
                    "&.Mui-focused": { color: colors.textMuted },
                  }}
                >
                  Select A Height
                </FormLabel>
                <RadioGroup
                  row
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 1,
                  }}
                >
                  {heights.map((heightOption, index) => (
                    <FormControlLabel
                      key={index}
                      value={heightOption}
                      control={
                        <Radio
                          sx={{
                            display: "none",
                          }}
                        />
                      }
                      label={
                        <Box
                          sx={{
                            px: 2.5,
                            minHeight: 44,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            boxSizing: "border-box",
                            border: "1.5px solid",
                            borderRadius: `${radius.pill}px`,
                            borderColor:
                              height === heightOption
                                ? colors.navy
                                : colors.chipBorder,
                            bgcolor:
                              height === heightOption
                                ? colors.navy
                                : colors.white,
                            color:
                              height === heightOption
                                ? colors.white
                                : colors.navy,
                            fontWeight: height === heightOption ? 700 : 600,
                            fontSize: "1rem",
                            cursor: "pointer",
                            transition: "background-color 0.15s ease, border-color 0.15s ease",
                            "&:hover": {
                              borderColor: colors.navy,
                              bgcolor:
                                height === heightOption
                                  ? colors.navy
                                  : colors.navyTint,
                            },
                            minWidth: { xs: "72px", sm: "88px" },
                            textAlign: "center",
                          }}
                        >
                          {heightOption}
                        </Box>
                      }
                      sx={{
                        margin: 0,
                      }}
                    />
                  ))}
                </RadioGroup>
              </FormControl>
            </CardContent>
          </Card>

          {/* Mobile-friendly queue entries */}
          <Box>
            {entries && entries.length > 0 ? (
              // Sort entries: queued first (in queue order), then not queued, then completed runs, then withdrawn at the bottom
              [...entries]
                .sort((a, b) => {
                  // Check if entry is withdrawn
                  const aWithdrawn = !!a.withdrawn;
                  const bWithdrawn = !!b.withdrawn;

                  // Withdrawn entries always go to the bottom
                  if (aWithdrawn && !bWithdrawn) return 1;
                  if (!aWithdrawn && bWithdrawn) return -1;

                  // Check if entry has completed a run
                  const aCompleted = !!(a.time || a.eliminated || a.nfc_run);
                  const bCompleted = !!(b.time || b.eliminated || b.nfc_run);

                  // Check if entry is queued
                  const aQueued = !!a.queued_at;
                  const bQueued = !!b.queued_at;

                  // Priority order: queued > not queued > completed > withdrawn
                  if (aQueued && !bQueued) return -1;
                  if (!aQueued && bQueued) return 1;
                  if (aCompleted && !bCompleted) return 1;
                  if (!aCompleted && bCompleted) return -1;

                  // For queued entries, sort by queued_at timestamp (FIFO order)
                  if (aQueued && bQueued) {
                    const aTime = new Date(a.queued_at!).getTime();
                    const bTime = new Date(b.queued_at!).getTime();
                    return aTime - bTime; // Earlier timestamp (first queued) comes first
                  }

                  // Maintain original order within same priority group
                  return 0;
                })
                .map((entry, index) => {
                  const isQueued = !!entry.queued_at;
                  const isCompleted = !!(
                    entry.time ||
                    entry.eliminated ||
                    entry.nfc_run
                  );
                  const isWithdrawn = !!entry.withdrawn;
                  const isInactive = isWithdrawn || isCompleted;

                  return (
                    <Card
                      key={entry.id}
                      sx={{
                        mb: 1.5,
                        border: isQueued
                          ? `2px solid ${colors.navy}`
                          : isInactive
                            ? `1px solid ${colors.border}`
                            : "none",
                        // Finished and withdrawn runs sit back on the page colour,
                        // without fading their text.
                        bgcolor: isInactive ? colors.cardHeader : colors.white,
                        boxShadow: isInactive ? "none" : shadow.card,
                      }}
                    >
                      {/* Queued indicator banner */}
                      {isQueued && (
                        <Box
                          sx={{
                            bgcolor: colors.navy,
                            color: colors.white,
                            py: 0.75,
                            px: 2,
                            textAlign: "center",
                            fontSize: type.section.fontSize,
                            fontWeight: 700,
                            letterSpacing: type.section.letterSpacing,
                            textTransform: "uppercase",
                          }}
                        >
                          Queued - ready to run
                        </Box>
                      )}

                      <CardContent sx={{ px: { xs: 1.5, sm: 2.5 } }}>
                        <Box
                          display="flex"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          gap={1.5}
                          mb={2}
                        >
                          <Box flex={1} minWidth={0}>
                            <Box display="flex" alignItems="center" gap={1.5}>
                              <CompetitorAvatar
                                name={entry.partnership}
                                src={entry.picture_url}
                                size={52}
                                tone={isQueued ? "navy" : "muted"}
                              />
                              {entry.handler_picture_url && (
                                <CompetitorAvatar
                                  name={handlerNameOf(entry.partnership)}
                                  src={entry.handler_picture_url}
                                  size={40}
                                  tone={isQueued ? "navy" : "muted"}
                                />
                              )}

                              {/* Competitor Information */}
                              <Box minWidth={0}>
                                <Typography
                                  variant="h6"
                                  fontWeight="bold"
                                  color="text.primary"
                                  sx={{ overflowWrap: "anywhere" }}
                                >
                                  {entry.partnership}
                                </Typography>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                >
                                  Entry #{entry.id}
                                </Typography>
                                {isQueued && (
                                  <Typography
                                    variant="body2"
                                    color="text.primary"
                                    fontWeight="bold"
                                    mt={0.5}
                                  >
                                    ⏰ Queued at:{" "}
                                    {new Date(
                                      entry.queued_at!,
                                    ).toLocaleTimeString()}
                                  </Typography>
                                )}
                              </Box>
                            </Box>
                          </Box>
                          <Box
                            display="flex"
                            gap={1}
                            flexDirection="column"
                            alignItems="flex-end"
                          >
                            {/* Status chips */}
                            {entry.withdrawn && (
                              <Chip
                                label="WITHDRAWN"
                                color="warning"
                                size="small"
                                icon={<Warning />}
                                sx={{ fontWeight: "bold" }}
                              />
                            )}
                            {isQueued && (
                              <Chip
                                label="QUEUED"
                                color="primary"
                                size="small"
                                icon={<Queue />}
                                sx={{ fontWeight: "bold" }}
                              />
                            )}
                            {!isQueued && !isCompleted && !entry.withdrawn && (
                              <Chip
                                label="NOT QUEUED"
                                color="default"
                                size="small"
                                variant="outlined"
                              />
                            )}
                            {entry.time && (
                              <Chip
                                label={`Time: ${entry.time}s`}
                                color="success"
                                size="small"
                                icon={<Timer />}
                              />
                            )}
                            {entry.eliminated && (
                              <Chip
                                label="Eliminated"
                                color="error"
                                size="small"
                                icon={<Cancel />}
                              />
                            )}
                            {entry.nfc_run && (
                              <Chip
                                label="NFC"
                                color="info"
                                size="small"
                                icon={<Speed />}
                              />
                            )}
                            <HandlerNoteChip note={entry.scrime_note} />
                          </Box>
                        </Box>

                        {/* Action buttons */}
                        <Box display="flex" gap={1} flexWrap="wrap">
                          {/* Primary Action Button */}
                          {/* Orange only for the usual job: queueing a dog that hasn't run.
                              Re-queueing a finished run keeps its red warning outline.
                              A withdrawn run is reinstated before it can be queued. */}
                          {isWithdrawn ? (
                            <Button
                              variant="outlined"
                              color="primary"
                              onClick={() =>
                                setReinstateChange(
                                  reinstateRun(
                                    entry.partnership || `Entry #${entry.id}`,
                                    entry.id,
                                    entry.class_name,
                                  ),
                                )
                              }
                              sx={{
                                flex: 2,
                                minHeight: "48px",
                                fontSize: "0.9rem",
                                fontWeight: "bold",
                              }}
                              startIcon={<Undo />}
                            >
                              Reinstate
                            </Button>
                          ) : (
                            <Button
                              variant={
                                !isQueued && !isInactive ? "contained" : "outlined"
                              }
                              color={
                                !isQueued && isCompleted ? "error" : "primary"
                              }
                              onClick={() => {
                                setQueuedEntry(entry);
                                setQueueConfirmOpen(true);
                              }}
                              sx={{
                                flex: 2,
                                minHeight: "48px",
                                fontSize: "0.9rem",
                                fontWeight: "bold",
                              }}
                              startIcon={isQueued ? <Cancel /> : <Queue />}
                            >
                              {isQueued ? "Unqueue" : "Queue"}
                            </Button>
                          )}

                          {/* Secondary Action Button */}
                          <Button
                            variant="outlined"
                            color="primary"
                            onClick={() => {
                              setChangeHandlerName(true);
                              setNewHandlerName("");
                              setEntryId(entry.id);
                            }}
                            sx={{
                              flex: 1,
                              minHeight: "48px",
                              fontSize: "0.85rem",
                            }}
                          >
                            Handler
                          </Button>

                          {/* Bump to Top Button - Only show for queued entries */}
                          {isQueued && (
                            <Button
                              variant="outlined"
                              color="secondary"
                              onClick={() => {
                                setBumpEntry(entry);
                                setBumpConfirmOpen(true);
                              }}
                              sx={{
                                flex: 1,
                                minHeight: "48px",
                                fontSize: "0.85rem",
                              }}
                              startIcon={<PlayArrow />}
                            >
                              Bump
                            </Button>
                          )}

                          {/* The competitor's runs at the show: withdraw one or all, or reinstate.
                              Its own row on phones, where four buttons don't fit. */}
                          <Button
                            variant="outlined"
                            color={isWithdrawn ? "primary" : "error"}
                            onClick={() => setRunsEntry(entry)}
                            sx={{
                              flex: { xs: "1 0 100%", md: 1 },
                              minHeight: "48px",
                              fontSize: "0.85rem",
                            }}
                            startIcon={<PersonRemove />}
                          >
                            {isWithdrawn ? "Runs" : "Withdraw"}
                          </Button>
                        </Box>
                      </CardContent>
                    </Card>
                  );
                })
            ) : (
              <Card>
                <CardContent sx={{ py: 4 }}>
                  <Typography
                    variant="h6"
                    color="text.primary"
                    textAlign="center"
                  >
                    No entries found for this class and height
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    mt={1}
                    textAlign="center"
                  >
                    Select a different class or height, or check if entries
                    exist
                  </Typography>
                </CardContent>
              </Card>
            )}
          </Box>
        </Box>
      )}
    </Box>
  );

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        bgcolor: colors.page,
      }}
    >
      <CssBaseline />

      {/* Navy hero: brand, the show, and the Scrime | Queue switch. The first
          card below overlaps its bottom edge. */}
      <Box
        component="header"
        sx={{
          background: heroBackground,
          color: colors.white,
          pt: 1,
          pb: `calc(20px + ${HERO_OVERLAP}px)`,
          mb: `-${HERO_OVERLAP}px`,
        }}
      >
        <Container maxWidth="md" sx={{ px: { xs: 1.5, sm: 3 } }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              minHeight: 52,
              mb: 1,
            }}
          >
            <Box
              component="img"
              src={dogLogo}
              alt=""
              sx={{ width: 36, height: 20, objectFit: "contain" }}
            />
            <Typography
              component="div"
              sx={{ flexGrow: 1, color: colors.white, fontSize: 17, fontWeight: 700 }}
            >
              Easy Agility
            </Typography>
            {ringSession && (
              <IconButton
                aria-label="Sign out"
                title="Sign out"
                onClick={() => setSignOutOpen(true)}
                sx={{ ...onHeroButtonSx, width: 44, height: 44 }}
              >
                <Logout />
              </IconButton>
            )}
            <IconButton
              aria-label="Refresh"
              onClick={() => getNextEntry()}
              sx={{ ...onHeroButtonSx, width: 44, height: 44 }}
            >
              <Refresh />
            </IconButton>
          </Box>

          <Typography component="div" sx={kickerSx}>
            Ring admin
          </Typography>
          <Typography
            component="h1"
            sx={{
              color: colors.white,
              fontWeight: 700,
              fontSize: { xs: 26, sm: 32 },
              lineHeight: { xs: "32px", sm: "38px" },
              m: 0,
              overflowWrap: "anywhere",
            }}
          >
            {show?.name || "Easy Agility admin"}
          </Typography>
          {formatShowDate(show?.date) || show?.venue ? (
            <Typography
              component="div"
              sx={{
                color: colors.heroText,
                fontSize: 16,
                lineHeight: "22px",
                mt: 0.5,
              }}
            >
              {formatShowDate(show?.date)}
              {show?.venue ? (
                // The venue is hidden on phones, to keep the keypad near the top.
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                  {formatShowDate(show?.date) ? " · " : ""}
                  {show.venue}
                </Box>
              ) : null}
            </Typography>
          ) : null}

          {ringSession && (
            <Typography
              component="div"
              sx={{
                color: colors.heroText,
                fontSize: 14,
                lineHeight: "20px",
                mt: 1,
                overflowWrap: "anywhere",
              }}
            >
              Signed in as {ringSession.email} · until{" "}
              {formatSessionEnd(ringSession.expiresAt, now)}
            </Typography>
          )}
          {ringSession && endsSoon(ringSession, now) && (
            <Alert
              severity="warning"
              sx={{ mt: 1.5, alignItems: "center" }}
              action={
                <Button
                  color="inherit"
                  onClick={() => setRenewSignInOpen(true)}
                  sx={{ fontWeight: 700, minHeight: 44 }}
                >
                  Sign in again
                </Button>
              }
            >
              Sign-in ends at {formatSessionEnd(ringSession.expiresAt, now)}.
              Sign in again for another 24 hours.
            </Alert>
          )}

          {/* Scrime | Queue, as a segmented control on the hero */}
          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            variant="fullWidth"
            sx={{
              mt: 2,
              bgcolor: colors.heroFill,
              borderColor: colors.heroLine,
              "& .MuiTab-root": {
                minHeight: 44,
                color: "rgba(255,255,255,0.88)",
              },
              "& .MuiTab-root:hover": { bgcolor: "rgba(255,255,255,0.08)" },
              "& .MuiTab-root.Mui-selected": {
                bgcolor: colors.white,
                color: colors.navy,
              },
            }}
          >
            <Tab label="Scrime" icon={<PlayArrow />} iconPosition="start" />
            <Tab label="Queue" icon={<Queue />} iconPosition="start" />
          </Tabs>
        </Container>
      </Box>

      {/* Main Content */}
      <Container
        component="main"
        maxWidth="md"
        sx={{
          flexGrow: 1,
          px: { xs: 1.5, sm: 3 },
          pb: 4,
        }}
      >
        {/* Tab Panels */}
        <TabPanel value={activeTab} index={0}>
          <Box>
            {renderClassWarning()}
            {renderCurrentCompetitor()}
            {renderScoringInterface()}
          </Box>
        </TabPanel>

        <TabPanel value={activeTab} index={1}>
          {renderQueueManagement()}
        </TabPanel>
      </Container>

      {/* Modals */}
      {/* Submit Result Modal */}
      <Modal open={submitResultOpen} onClose={() => setSubmitResultOpen(false)}>
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            Submit This Result
          </Typography>
          <Typography mb={2}>
            Are you sure you want to submit this result?
          </Typography>
          <Typography fontWeight="bold" mb={3}>
            Time: {time}
          </Typography>
          <Box display="flex" gap={2}>
            <Button
              onClick={() => submitResult(nextEntry.id)}
              disabled={disableSubmit}
              variant="contained"
              color="primary"
              fullWidth
            >
              Confirm
            </Button>
            <Button
              onClick={() => setSubmitResultOpen(false)}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Cancel
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Queue Confirm Modal */}
      <Modal open={queueConfirmOpen} onClose={() => setQueueConfirmOpen(false)}>
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            {queuedEntry.queued_at ? "Unqueue" : "Queue"} This Entry
          </Typography>

          {/* Competitor Avatar and Information */}
          <Box display="flex" alignItems="center" gap={2} mb={3}>
            <CompetitorAvatar
              name={queuedEntry.partnership}
              src={queuedEntry.picture_url}
              size={72}
            />
            {queuedEntry.handler_picture_url && (
              <CompetitorAvatar
                name={handlerNameOf(queuedEntry.partnership)}
                src={queuedEntry.handler_picture_url}
                size={72}
              />
            )}

            {/* Competitor Details */}
            <Box>
              <Typography variant="h5" fontWeight="bold" color="primary">
                {queuedEntry.partnership}
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Entry #{queuedEntry.id}
              </Typography>
              {queuedEntry.queued_at && (
                <Typography
                  variant="body2"
                  color="primary"
                  fontWeight="bold"
                  mt={0.5}
                >
                  ⏰ Currently Queued
                </Typography>
              )}
            </Box>
          </Box>

          {queuedEntry.time || queuedEntry.eliminated || queuedEntry.nfc_run ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              WARNING: THIS PERSON HAS ALREADY RUN IN THIS CLASS. PLEASE MAKE
              SURE YOU ARE CERTAIN.
            </Alert>
          ) : null}
          <Typography mb={2}>
            Are you sure you want to{" "}
            {queuedEntry.queued_at ? "unqueue" : "queue"}{" "}
            {queuedEntry.partnership}?
          </Typography>
          <HandlerNote note={queuedEntry.scrime_note} sx={{ mb: 2 }} />

          {/* Wish Ticket Checkbox - Only show when IS_WISHTICKET_SHOW is true, competitor has already run, and we're queueing (not unqueueing) */}
          {IS_WISHTICKET_SHOW &&
            !queuedEntry.queued_at &&
            (queuedEntry.time ||
              queuedEntry.eliminated ||
              queuedEntry.nfc_run) && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={isWishTicket}
                    onChange={(e) => setIsWishTicket(e.target.checked)}
                    color="primary"
                  />
                }
                label="This is a Wish Ticket (second attempt)"
                sx={{ mb: 2 }}
              />
            )}

          <Box display="flex" gap={2}>
            <Button
              onClick={() => {
                setQueuedEntry({} as Entry);
                setIsWishTicket(false);
                setQueueConfirmOpen(false);
              }}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                queuedEntry.queued_at
                  ? unqueueEntry(queuedEntry.id)
                  : queueEntry(queuedEntry.id, isWishTicket);
                setQueuedEntry({} as Entry);
                setIsWishTicket(false);
                setQueueConfirmOpen(false);
              }}
              variant="contained"
              color="primary"
              fullWidth
            >
              Confirm
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* League Points Preview Modal */}
      <Modal
        open={leaguePointsOpen}
        onClose={() => {
          if (!leaguePointsLoading) {
            setLeaguePointsOpen(false);
            setLeaguePointsPreview([]);
          }
        }}
      >
        <Box
          sx={{
            ...modalStyle,
            width: { xs: "95%", sm: 560 },
            maxHeight: "85vh",
            overflow: "auto",
          }}
        >
          <Typography variant="h6" component="h2" mb={2}>
            Generate league points
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            This will replace existing league points for every height and grade
            group in this class.{" "}
            {isPhoenixLeagueShow
              ? 'Placings 1st–6th earn 20, 15, 12, 9, 6, and 3 points (non-eliminated only). League-linked classes also award +5 per clear round (run_data "0", or one clear single-round run).'
              : "Top 10 clear runs receive 10 down to 1 points."}
          </Typography>
          {leaguePointsPreview.map((group) => {
            const scorers = (group.entries ?? []).filter(
              (e) => (e.league_points ?? 0) > 0,
            );
            return (
              <Box key={`${group.height}-${group.gradesLabel}`} mb={2}>
                <Typography variant="subtitle2" fontWeight={600}>
                  {group.height} — Grades {group.gradesLabel}
                </Typography>
                {scorers.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No scoring runs
                  </Typography>
                ) : (
                  scorers.map((entry) => (
                    <Typography key={entry.id} variant="body2">
                      {entry.league_points} pts — {entry.partnership}
                    </Typography>
                  ))
                )}
              </Box>
            );
          })}
          <Box display="flex" gap={2} mt={2}>
            <Button
              onClick={() => {
                setLeaguePointsOpen(false);
                setLeaguePointsPreview([]);
              }}
              variant="outlined"
              fullWidth
              disabled={leaguePointsLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmLeaguePoints}
              variant="contained"
              color="primary"
              fullWidth
              disabled={leaguePointsLoading}
            >
              {leaguePointsLoading ? "Saving…" : "Confirm & save"}
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Close Class Modal */}
      <Modal
        open={closeClassOpen}
        onClose={() => {
          setCloseClassOpen(false);
          setCloseClassPin("");
        }}
      >
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            Close This Class
          </Typography>
          <Typography mb={2}>
            Are you sure you want to close this class?
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={3}>
            Please enter the PIN code to confirm this action.
          </Typography>
          <TextField
            fullWidth
            type="password"
            label="PIN Code"
            variant="outlined"
            value={closeClassPin}
            onChange={(e) => setCloseClassPin(e.target.value)}
            sx={{ mb: 3 }}
            autoFocus
            error={closeClassPin !== "" && closeClassPin !== CLOSE_CLASS_PIN}
            helperText={
              closeClassPin !== "" && closeClassPin !== CLOSE_CLASS_PIN
                ? "Incorrect PIN code"
                : ""
            }
            onKeyPress={(e) => {
              if (e.key === "Enter" && closeClassPin === CLOSE_CLASS_PIN) {
                closeClass();
                setCloseClassOpen(false);
                setCloseClassPin("");
              }
            }}
          />
          <Box display="flex" gap={2}>
            <Button
              onClick={() => {
                setCloseClassOpen(false);
                setCloseClassPin("");
              }}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (closeClassPin === CLOSE_CLASS_PIN) {
                  closeClass();
                  setCloseClassOpen(false);
                  setCloseClassPin("");
                }
              }}
              variant="contained"
              color="error"
              fullWidth
              disabled={closeClassPin !== CLOSE_CLASS_PIN}
            >
              Confirm
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Send Message Modal */}
      <Modal open={sendMessageOpen} onClose={() => setSendMessageOpen(false)}>
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            Send PA Message
          </Typography>
          <TextField
            fullWidth
            name="message"
            label="Message"
            variant="outlined"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            sx={{ mb: 2 }}
          />

          <Box display="flex" flexDirection="column" gap={1} mb={3}>
            {[
              "Calling to 20",
              "Calling to 40",
              "Calling all remaining dogs",
              "Closing in 5 minutes",
              "Walking now, starting in 5 minutes",
              "Walking now, starting in 10 minutes",
              "Walking now, starting in 15 minutes",
            ].map((msg, index) => (
              <Button
                key={index}
                variant="outlined"
                size="small"
                onClick={() => setMessage(msg)}
                sx={{ justifyContent: "flex-start" }}
              >
                {msg}
              </Button>
            ))}
          </Box>

          <Box display="flex" gap={2}>
            <Button
              onClick={() => setSendMessageOpen(false)}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                setClassMessage();
                setMessage("");
                setSendMessageOpen(false);
              }}
              variant="contained"
              color="primary"
              fullWidth
            >
              Send
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Class Details Modal */}
      <Modal
        open={classDetailsOpen && activeTab === 1}
        onClose={() => setClassDetailsOpen(false)}
      >
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            Add Course Time and Distance
          </Typography>
          <TextField
            fullWidth
            name="course_time"
            label="Course Time (seconds)"
            variant="outlined"
            type="number"
            value={courseTime}
            onChange={handleChange}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            name="course_distance"
            label="Course Distance (metres)"
            type="number"
            variant="outlined"
            value={courseDistance}
            onChange={handleChange}
            sx={{ mb: 3 }}
          />
          <Box display="flex" gap={2}>
            <Button
              onClick={updateClassDetails}
              variant="contained"
              color="primary"
              fullWidth
            >
              Confirm
            </Button>
            <Button
              onClick={() => setClassDetailsOpen(false)}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Close
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Change Handler Name Modal */}
      <Modal
        open={changeHandlerName}
        onClose={() => setChangeHandlerName(false)}
      >
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            Change Handler Name
          </Typography>
          <TextField
            fullWidth
            name="handler_name"
            label="New Handler Name"
            variant="outlined"
            value={newHandlerName}
            onChange={(e) => setNewHandlerName(e.target.value)}
            sx={{ mb: 3 }}
          />
          <Box display="flex" gap={2}>
            <Button
              onClick={async () => {
                setChangeHandlerName(false);
                setNewHandlerName("");
                try {
                  await changeHandlerNameReq();
                } catch (err) {
                  console.error(err);
                  notify("Couldn't change the handler's name. Try again.", "error");
                }
                // A substitute hides the entered handler's photo and note.
                refreshAfterRunChange();
              }}
              variant="contained"
              color="primary"
              fullWidth
            >
              Confirm
            </Button>
            <Button
              onClick={() => setChangeHandlerName(false)}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Cancel
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Bump to Top Confirmation Modal */}
      <Modal open={bumpConfirmOpen} onClose={() => setBumpConfirmOpen(false)}>
        <Box sx={modalStyle}>
          <Typography variant="h6" component="h2" mb={2}>
            Bump to Top of Queue
          </Typography>

          {/* Competitor Avatar and Information */}
          <Box display="flex" alignItems="center" gap={2} mb={3}>
            <CompetitorAvatar
              name={bumpEntry.partnership}
              src={bumpEntry.picture_url}
              size={72}
            />
            {bumpEntry.handler_picture_url && (
              <CompetitorAvatar
                name={handlerNameOf(bumpEntry.partnership)}
                src={bumpEntry.handler_picture_url}
                size={72}
              />
            )}

            {/* Competitor Details */}
            <Box>
              <Typography variant="h5" fontWeight="bold" color={colors.accentText}>
                {bumpEntry.partnership}
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Entry #{bumpEntry.id}
              </Typography>
              <Typography
                variant="body2"
                color={colors.accentText}
                fontWeight="bold"
                mt={0.5}
              >
                ⚡ Will be moved to TOP of queue
              </Typography>
            </Box>
          </Box>

          <Typography mb={2}>
            Are you sure you want to move{" "}
            <strong>{bumpEntry.partnership}</strong> to the top of the queue?
          </Typography>

          <Typography variant="body2" color="text.secondary" mb={3}>
            This will temporarily unqueue all competitors, then requeue{" "}
            <strong>{bumpEntry.partnership}</strong> first, followed by all
            other queued competitors in their original order.
          </Typography>

          <Box display="flex" gap={2}>
            <Button
              onClick={() => setBumpConfirmOpen(false)}
              variant="outlined"
              color="primary"
              fullWidth
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                bumpToTop(bumpEntry.id);
                setBumpConfirmOpen(false);
                setBumpEntry({} as Entry);
              }}
              variant="contained"
              color="primary"
              fullWidth
            >
              Bump to Top
            </Button>
          </Box>
        </Box>
      </Modal>

      {/* Snackbar */}
      {/* Withdraw or reinstate a competitor's runs */}
      <RunsDialog
        showID={showID}
        entry={runsEntry}
        onClose={() => setRunsEntry(null)}
        onChanged={refreshAfterRunChange}
        notify={notify}
      />
      <ConfirmRunChange
        showID={showID}
        change={reinstateChange}
        onClose={() => setReinstateChange(null)}
        onDone={refreshAfterRunChange}
        notify={notify}
      />

      {/* Ring sign-in: covers the app until one of the show's managers signs
          in, or while signing in again early. With RING_LOGIN_REQUIRED off,
          only after the server refuses a change, and it can be cancelled. */}
      <Dialog
        fullScreen
        open={
          renewSignInOpen ||
          (!ringSession &&
            (RING_LOGIN_REQUIRED || signInReason === RING_MESSAGES.refused))
        }
        aria-labelledby="ring-sign-in-title"
      >
        <SignIn
          key={ringSession ? "renew" : `sign-in-${signInReason}`}
          showName={show?.name}
          reason={ringSession ? "" : signInReason}
          defaultEmail={ringSession?.email ?? lastRingEmail}
          signIn={(email, password) =>
            ringSignIn(axios, email, password, showID)
          }
          onSignedIn={onRingSignedIn}
          onCancel={
            ringSession
              ? () => setRenewSignInOpen(false)
              : RING_LOGIN_REQUIRED
                ? undefined
                : () => setSignInReason("")
          }
        />
      </Dialog>

      <Modal
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        aria-labelledby="sign-out-title"
      >
        <Box sx={modalStyle}>
          <Typography id="sign-out-title" variant="h6" component="h2" mb={1}>
            Sign out of this ring device?
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            One of the show's managers will need to sign in again before
            anything else can be scored here.
          </Typography>
          <Box display="flex" gap={1.5} flexWrap="wrap">
            <Button
              variant="contained"
              color="error"
              onClick={signOut}
              sx={{ flex: "1 1 120px", minHeight: 44 }}
            >
              Sign out
            </Button>
            <Button
              variant="outlined"
              color="primary"
              onClick={() => setSignOutOpen(false)}
              sx={{ flex: "1 1 120px", minHeight: 44 }}
            >
              Cancel
            </Button>
          </Box>
        </Box>
      </Modal>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={() => setSnackbarOpen(false)}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={snackbarSeverity}
          sx={{ width: "100%" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default App;
