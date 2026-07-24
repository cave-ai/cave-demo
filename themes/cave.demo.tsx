import {
  type DesignSystem,
  type Page,
  useSlidePageNumber,
} from "@open-slide/core";

export const design: DesignSystem = {
  palette: { accent: "#f19a4b", bg: "#0a0705", text: "#f1dec0" },
  fonts: {
    body: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif',
    display: '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
  },
  radius: 0,
  typeScale: { body: 38, hero: 152 },
};

const palette = {
  accent: "#f19a4b",
  accentBright: "#ffc678",
  accentDeep: "#b95d2e",
  bg: "#0a0705",
  ink: "#1b0d06",
  muted: "#d8c4a4",
  stone: "#715b45",
  surface: "#17100b",
  text: "#f1dec0",
};

const font = {
  body: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif',
  display: '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
  mono: '"Source Code Pro", "SF Mono", ui-monospace, Menlo, monospace',
};

const fill = {
  backgroundColor: palette.bg,
  backgroundImage:
    "radial-gradient(circle at 82% 28%, rgba(241,154,75,.13), transparent 32%), repeating-radial-gradient(circle at 17% 27%, rgba(255,255,255,.035) 0 .5px, transparent .8px 7px)",
  color: palette.text,
  fontFamily: font.body,
  height: "100%",
  overflow: "hidden",
  position: "relative" as const,
  width: "100%",
};

const CaveMark = ({ size = 48 }: { size?: number }) => (
  <svg
    aria-hidden="true"
    height={size}
    viewBox="0 0 48 48"
    width={size}
  >
    <path
      d="M8 38 12 18 18 7l5 9 5-12 9 15 3 19H28l-4-9-4 9Z"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
    <path d="m19 38 5-10 5 10" fill="currentColor" />
  </svg>
);

const Title = ({ children }: { children: React.ReactNode }) => (
  <h1
    style={{
      color: "#f1dec0",
      fontFamily:
        '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
      fontSize: 152,
      fontWeight: 400,
      letterSpacing: "-0.045em",
      lineHeight: 0.92,
      margin: 0,
      maxWidth: 1500,
      textShadow: "0 3px 0 #3b1c0e, 0 10px 34px #000",
    }}
  >
    {children}
  </h1>
);

const Footer = () => {
  const { current, total } = useSlidePageNumber();
  return (
    <div
      style={{
        alignItems: "center",
        bottom: 50,
        color: "#d8c4a4",
        display: "flex",
        fontFamily:
          '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
        fontSize: 21,
        justifyContent: "space-between",
        left: 70,
        letterSpacing: "0.14em",
        position: "absolute",
        right: 70,
        textTransform: "uppercase",
      }}
    >
      <span style={{ alignItems: "center", color: "#f19a4b", display: "flex", gap: 12 }}>
        <CaveMark size={28} />
        Cave
      </span>
      <span>
        {String(current).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </span>
    </div>
  );
};

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <div
    style={{
      alignItems: "center",
      color: "#f19a4b",
      display: "flex",
      fontFamily:
        '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
      fontSize: 24,
      gap: 16,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
    }}
  >
    <span style={{ background: "#f19a4b", display: "block", height: 2, width: 54 }} />
    {children}
  </div>
);

const Stage = ({
  index,
  label,
  text,
}: {
  index: string;
  label: string;
  text: string;
}) => (
  <div
    style={{
      borderTop: `1px solid ${palette.stone}`,
      display: "grid",
      gap: 32,
      gridTemplateColumns: "92px 270px 1fr",
      padding: "34px 0",
    }}
  >
    <span
      style={{
        color: palette.accent,
        fontFamily: font.mono,
        fontSize: 24,
      }}
    >
      {index}
    </span>
    <strong
      style={{
        color: palette.accentBright,
        fontFamily: font.display,
        fontSize: 30,
        fontWeight: 400,
        letterSpacing: "-0.02em",
      }}
    >
      {label}
    </strong>
    <span
      style={{
        color: palette.muted,
        fontSize: 34,
        lineHeight: 1.35,
      }}
    >
      {text}
    </span>
  </div>
);

const Cover: Page = () => (
  <div
    style={{
      ...fill,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      padding: "0 132px",
    }}
  >
    <div style={{ color: palette.accent, marginBottom: 42 }}>
      <CaveMark size={76} />
    </div>
    <Eyebrow>Collaboration, reframed</Eyebrow>
    <div style={{ marginTop: 34 }}>
      <Title>
        Move the human work
        <span style={{ color: palette.accentBright, display: "block" }}>
          up the stack.
        </span>
      </Title>
    </div>
    <p
      style={{
        color: palette.muted,
        fontSize: 34,
        lineHeight: 1.5,
        margin: "38px 0 0",
        maxWidth: 980,
      }}
    >
      A warmer, sharper visual system for ideas about agents, coordination,
      and the next collaborative layer.
    </p>
    <Footer />
  </div>
);

const Content: Page = () => (
  <div style={{ ...fill, padding: "112px 132px" }}>
    <Eyebrow>Three layers of collaboration</Eyebrow>
    <h2
      style={{
        color: palette.text,
        fontFamily: font.display,
        fontSize: 72,
        fontWeight: 400,
        letterSpacing: "-0.045em",
        lineHeight: 1.02,
        margin: "30px 0 54px",
      }}
    >
      From coordination to intent
    </h2>
    <div style={{ maxWidth: 1510 }}>
      <Stage
        index="01"
        label="Artifacts"
        text="Documents, tickets, and messages split work into manageable surfaces."
      />
      <Stage
        index="02"
        label="Coordination"
        text="Humans bridge those surfaces by carrying context and resolving ambiguity."
      />
      <Stage
        index="03"
        label="Agency"
        text="Agents move the interface upward—from operating tools to expressing intent."
      />
    </div>
    <Footer />
  </div>
);

const Closer: Page = () => (
  <div
    style={{
      ...fill,
      alignItems: "center",
      display: "grid",
      gridTemplateColumns: "1fr 520px",
      padding: "0 132px",
    }}
  >
    <div>
      <Eyebrow>A system for shared agency</Eyebrow>
      <h2
        style={{
          color: palette.text,
          fontFamily: font.display,
          fontSize: 118,
          fontWeight: 400,
          letterSpacing: "-0.045em",
          lineHeight: 0.98,
          margin: "34px 0 0",
          maxWidth: 1050,
        }}
      >
        The interface becomes
        <span style={{ color: palette.accentBright, display: "block" }}>
          the collaboration.
        </span>
      </h2>
    </div>
    <div
      style={{
        alignItems: "center",
        border: `1px solid ${palette.accentDeep}`,
        color: palette.accent,
        display: "flex",
        height: 520,
        justifyContent: "center",
        position: "relative",
      }}
    >
      <span
        style={{
          border: `1px solid ${palette.stone}`,
          height: 446,
          position: "absolute",
          width: 446,
        }}
      />
      <CaveMark size={250} />
    </div>
    <Footer />
  </div>
);

export default [Cover, Content, Closer];
