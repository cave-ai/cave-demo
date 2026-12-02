/** The app window the takes are recorded at, in CSS pixels (recorded at 2× density). */
export const APP_WIDTH = 1440;
export const APP_HEIGHT = 810;
export const RECORD_SCALE = 2;

/** The desktop the takes are composited onto, in pixels (2× points). */
export const DESKTOP_WIDTH = 3840;
export const DESKTOP_HEIGHT = 2160;
export const MENU_BAR_HEIGHT = 48;
export const TITLE_BAR_HEIGHT = 56;
export const WINDOW_RADIUS = 22;

/** Where a take's content sits on the desktop. */
export const CONTENT_WIDTH = APP_WIDTH * RECORD_SCALE;
export const CONTENT_HEIGHT = APP_HEIGHT * RECORD_SCALE;
export const WINDOW_X = (DESKTOP_WIDTH - CONTENT_WIDTH) / 2;
export const WINDOW_Y =
  MENU_BAR_HEIGHT + (DESKTOP_HEIGHT - MENU_BAR_HEIGHT - (TITLE_BAR_HEIGHT + CONTENT_HEIGHT)) / 2;
export const CONTENT_X = WINDOW_X;
export const CONTENT_Y = WINDOW_Y + TITLE_BAR_HEIGHT;

/** The terminal page draws its own title strip; it is cropped off (raw pixels). */
export const TERMINAL_TOP_CROP = 88;
export const TERMINAL_BACKGROUND = "#141715";

/** The finished video. */
export const OUTPUT_WIDTH = 1920;
export const OUTPUT_HEIGHT = 1080;
export const FPS = 30;

/** Playback speed for each pace. */
export const PACE_SPEED = { fast: 2.6, normal: 1.6, skip: 6, slow: 1 } as const;

/** Speed while a terminal coding agent works on a prompt. */
export const TERMINAL_WAIT_SPEED = 4.2;

/** Speed used for typing, so words appear at a readable rate. */
export const TYPING_SPEED = 1.2;

/**
 * Around the moment a step acts (a click, a message arriving), slow down to
 * this speed, from a little before the moment to a little after it: slow
 * enough to follow the pointer and see the click, quick enough not to drag.
 */
export const ACTION_SPEED = 1.35;
export const ACTION_LEAD_SECONDS = 0.45;
export const ACTION_TAIL_SECONDS = 0.35;

/** Takes are crossfaded into each other over this long. */
export const CROSSFADE_SECONDS = 0.45;

/** The end card holds this long after it has faded in over END_CARD_FADE_SECONDS. */
export const END_CARD_SECONDS = 2.6;
export const END_CARD_FADE_SECONDS = 0.6;

/** The camera reaches a step's element this long before the step starts. */
export const CAMERA_LEAD_SECONDS = 0.35;

/** How long the camera takes to settle: the Gaussian width of the smoothing, in seconds. */
export const CAMERA_SMOOTH_SECONDS = 0.42;

/** Zoom limits when following an element. */
export const FOLLOW_MIN_ZOOM = 1.15;
export const FOLLOW_MAX_ZOOM = 1.45;

/** Camera expressions sample the smoothed path every this many frames. */
export const CAMERA_SAMPLE_FRAMES = 3;
