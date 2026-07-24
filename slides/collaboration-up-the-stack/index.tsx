import {
  type DesignSystem,
  type Page,
  type SlideMeta,
  type SlideTransition,
  useSlidePageNumber,
} from "@open-slide/core";
import caveDemoQr from "./assets/cave-demo-qr.png";
import getCaveQr from "./assets/getcave-qr.png";

export const design: DesignSystem = {
  palette: { accent: "#f19a4b", bg: "#0a0705", text: "#f1dec0" },
  fonts: {
    body: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif',
    display: '"Pxlvetica", "Source Code Pro", ui-monospace, monospace',
  },
  typeScale: { hero: 152, body: 38 },
  radius: 0,
};

const palette = {
  accentBright: "#ffc678",
  accentDeep: "#b95d2e",
  ink: "#1b0d06",
  muted: "#d8c4a4",
  stone: "#715b45",
  surface: "#17100b",
};

const font = {
  mono: '"Source Code Pro", "SF Mono", ui-monospace, Menlo, monospace',
};

const pxlveticaData =
  "data:font/woff2;base64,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";

if (
  typeof document !== "undefined" &&
  !document.getElementById("cave-collaboration-font")
) {
  const style = document.createElement("style");
  style.id = "cave-collaboration-font";
  style.textContent = `@font-face { font-display: swap; font-family: "Pxlvetica"; font-style: normal; font-weight: 400; src: url("${pxlveticaData}") format("woff2"); }`;
  document.head.appendChild(style);
}

const fill = {
  backgroundColor: "var(--osd-bg)",
  backgroundImage:
    "radial-gradient(circle at 82% 22%, rgba(241,154,75,.12), transparent 31%), repeating-radial-gradient(circle at 14% 82%, rgba(255,255,255,.025) 0 .5px, transparent .8px 8px)",
  color: "var(--osd-text)",
  fontFamily: "var(--osd-font-body)",
  height: "100%",
  position: "relative" as const,
  width: "100%",
};

const EASE_OUT = "cubic-bezier(0, 0, 0.2, 1)";
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)";

export const transition: SlideTransition = {
  duration: 200,
  exit: {
    duration: 140,
    easing: EASE_IN,
    keyframes: [
      { opacity: 1, transform: "translateY(0)" },
      { opacity: 0, transform: "translateY(-4px)" },
    ],
  },
  enter: {
    duration: 200,
    delay: 80,
    easing: EASE_OUT,
    keyframes: [
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
  },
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

const Footer = () => {
  const { current, total } = useSlidePageNumber();
  return (
    <div
      style={{
        alignItems: "center",
        bottom: 44,
        color: palette.muted,
        display: "flex",
        fontFamily: "var(--osd-font-display)",
        fontSize: 21,
        justifyContent: "space-between",
        left: 70,
        letterSpacing: "0.14em",
        position: "absolute",
        right: 70,
        textTransform: "uppercase",
      }}
    >
      <span
        style={{
          alignItems: "center",
          color: "var(--osd-accent)",
          display: "flex",
          gap: 12,
        }}
      >
        <CaveMark size={28} />
        Cave
      </span>
      <span>
        {String(current).padStart(2, "0")} /{" "}
        {String(total).padStart(2, "0")}
      </span>
    </div>
  );
};

const PageFrame = ({
  children,
  title,
}: {
  children: React.ReactNode;
  title: React.ReactNode;
}) => (
  <div
    style={{
      ...fill,
      display: "flex",
      flexDirection: "column",
      padding: "104px 132px 116px",
    }}
  >
    <h2
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 72,
        fontWeight: 400,
        letterSpacing: "-0.045em",
        lineHeight: 1.02,
        margin: "0 0 42px",
        maxWidth: 1600,
      }}
    >
      {title}
    </h2>
    <div style={{ flex: 1, minHeight: 0 }}>{children}</div>
    <Footer />
  </div>
);

const CornerDetail = () => (
  <div
    aria-hidden="true"
    style={{
      borderRight: `1px solid ${palette.accentDeep}`,
      borderTop: `1px solid ${palette.accentDeep}`,
      height: 92,
      position: "absolute",
      right: 72,
      top: 72,
      width: 92,
    }}
  />
);

const PrimitiveNode = ({ label }: { label: string }) => (
  <div
    style={{
      alignItems: "center",
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      display: "flex",
      height: 168,
      justifyContent: "center",
      padding: "24px 26px",
    }}
  >
    <strong
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 36,
        fontWeight: 400,
      }}
    >
      {label}
    </strong>
  </div>
);

const IntentCard = ({
  detail,
  intent,
  label,
}: {
  detail: string;
  intent: string;
  label: string;
}) => (
  <div
    style={{
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      display: "flex",
      flexDirection: "column",
      minHeight: 248,
      padding: 34,
    }}
  >
    <strong
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 44,
        fontWeight: 400,
      }}
    >
      {label}
    </strong>
    <span
      style={{
        color: palette.accentBright,
        fontFamily: "var(--osd-font-display)",
        fontSize: 30,
        marginTop: 10,
      }}
    >
      {intent}
    </span>
    <span
      style={{
        color: palette.muted,
        fontSize: 27,
        lineHeight: 1.25,
        marginTop: 12,
      }}
    >
      {detail}
    </span>
  </div>
);

const TransferPrimitive = ({
  label,
  left,
  top,
}: {
  label: string;
  left: number;
  top: number;
}) => (
  <div
    style={{
      alignItems: "center",
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      color: "var(--osd-text)",
      display: "flex",
      fontFamily: "var(--osd-font-display)",
      fontSize: 38,
      height: 140,
      justifyContent: "center",
      left,
      position: "absolute",
      top,
      width: 300,
      zIndex: 1,
    }}
  >
    {label}
  </div>
);

const UnbundledProduct = ({
  primitive,
  primaryProduct,
  secondaryProduct,
}: {
  primitive: string;
  primaryProduct: string;
  secondaryProduct: string;
}) => (
  <div
    style={{
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      display: "flex",
      flexDirection: "column",
      height: 320,
      justifyContent: "space-between",
      padding: 36,
    }}
  >
    <div>
      <strong
        style={{
          color: "var(--osd-text)",
          display: "block",
          fontFamily: "var(--osd-font-display)",
          fontSize: 46,
          fontWeight: 400,
        }}
      >
        {primitive}
      </strong>
    </div>
    <div
      style={{
        alignItems: "flex-end",
        borderTop: `1px solid ${palette.accentDeep}`,
        display: "flex",
        justifyContent: "flex-end",
        paddingTop: 28,
      }}
    >
      <div style={{ textAlign: "right" }}>
        <strong
          style={{
            color: palette.accentBright,
            display: "block",
            fontFamily: "var(--osd-font-display)",
            fontSize: 30,
            fontWeight: 400,
            lineHeight: 1.25,
          }}
        >
          <span style={{ display: "block" }}>{primaryProduct}</span>
          <span style={{ display: "block" }}>{secondaryProduct}</span>
        </strong>
      </div>
    </div>
  </div>
);

const FeatureTile = ({ label }: { label: string }) => (
  <div
    style={{
      alignItems: "center",
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      color: palette.muted,
      display: "flex",
      fontSize: 24,
      height: 56,
      justifyContent: "center",
      padding: "0 12px",
      textAlign: "center",
    }}
  >
    {label}
  </div>
);

const PrimitiveMutation = ({
  label,
  products,
}: {
  label: string;
  products: string;
}) => (
  <div
    style={{
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      display: "flex",
      flexDirection: "column",
      height: 180,
      justifyContent: "space-between",
      padding: 30,
    }}
  >
    <strong
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 42,
        fontWeight: 400,
      }}
    >
      {label}
    </strong>
    <span
      style={{
        color: palette.accentBright,
        fontFamily: font.mono,
        fontSize: 24,
      }}
    >
      {products}
    </span>
  </div>
);

const CategoryCard = ({
  active = false,
  focus,
  name,
}: {
  active?: boolean;
  focus: string;
  name: string;
}) => (
  <div
    style={{
      background: active ? "rgba(241,154,75,.10)" : "rgba(23,16,11,.78)",
      border: `1px solid ${active ? "var(--osd-accent)" : palette.stone}`,
      display: "flex",
      flexDirection: "column",
      height: 300,
      justifyContent: "space-between",
      padding: 38,
    }}
  >
    <strong
      style={{
        color: active ? palette.accentBright : "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 56,
        fontWeight: 400,
      }}
    >
      {name}
    </strong>
    <span
      style={{
        borderTop: `1px solid ${palette.accentDeep}`,
        color: palette.muted,
        fontSize: 30,
        paddingTop: 24,
      }}
    >
      {focus}
    </span>
  </div>
);

const DiagramNode = ({
  active = false,
  height = 150,
  label,
  width = 300,
}: {
  active?: boolean;
  height?: number;
  label: string;
  width?: number;
}) => (
  <div
    style={{
      alignItems: "center",
      background: active ? "var(--osd-accent)" : "rgba(23,16,11,.78)",
      border: `1px solid ${active ? "var(--osd-accent)" : palette.stone}`,
      color: active ? palette.ink : "var(--osd-text)",
      display: "flex",
      fontFamily: "var(--osd-font-display)",
      fontSize: 38,
      height,
      justifyContent: "center",
      textAlign: "center",
      width,
    }}
  >
    {label}
  </div>
);

const SystemTile = ({ label }: { label: string }) => (
  <div
    style={{
      alignItems: "center",
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      color: palette.muted,
      display: "flex",
      fontFamily: "var(--osd-font-display)",
      fontSize: 31,
      height: 108,
      justifyContent: "center",
      textAlign: "center",
    }}
  >
    {label}
  </div>
);

const QrColumn = ({
  qrSrc,
  title,
}: {
  qrSrc: string;
  title: string;
}) => (
  <div
    style={{
      alignItems: "center",
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      display: "flex",
      flexDirection: "column",
      height: 700,
      justifyContent: "center",
      padding: 44,
    }}
  >
    <h2
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 72,
        fontWeight: 400,
        letterSpacing: "-0.045em",
        lineHeight: 1.02,
        margin: "0 0 42px",
      }}
    >
      {title}
    </h2>
    <img
      alt={`${title} QR code`}
      height={380}
      src={qrSrc}
      style={{ display: "block" }}
      width={380}
    />
  </div>
);

const TeamMember = ({
  name,
  note,
}: {
  name: string;
  note: string;
}) => (
  <div
    style={{
      background: "rgba(23,16,11,.78)",
      border: `1px solid ${palette.stone}`,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      minHeight: 260,
      padding: 42,
    }}
  >
    <strong
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 60,
        fontWeight: 400,
      }}
    >
      {name}
    </strong>
    <p
      style={{
        color: palette.muted,
        fontSize: 32,
        lineHeight: 1.4,
        margin: "28px 0 0",
      }}
    >
      {note}
    </p>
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
    <div style={{ color: "var(--osd-accent)", marginBottom: 38 }}>
      <CaveMark size={78} />
    </div>
    <h1
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: "var(--osd-size-hero)",
        fontWeight: 400,
        letterSpacing: "-0.045em",
        lineHeight: 0.92,
        margin: 0,
        maxWidth: 1500,
        textShadow: "0 3px 0 #3b1c0e, 0 10px 34px #000",
      }}
    >
      Collaboration
      <span style={{ color: palette.accentBright, display: "block" }}>
        and agents
      </span>
    </h1>
  </div>
);

const TeamIntro: Page = () => (
  <div
    style={{
      ...fill,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      padding: "0 132px",
    }}
  >
    <h2
      style={{
        color: "var(--osd-text)",
        fontFamily: "var(--osd-font-display)",
        fontSize: 96,
        fontWeight: 400,
        letterSpacing: "-0.045em",
        lineHeight: 0.98,
        margin: "0 0 58px",
      }}
    >
      Credentials
    </h2>
    <div
      style={{
        display: "grid",
        gap: 18,
        gridTemplateColumns: "1fr 1fr",
        maxWidth: 1510,
      }}
    >
      <TeamMember
        name="James"
        note="Accelerated back hopper, aspiring Stanford dropout."
      />
      <TeamMember
        name="Kevin"
        note="T-spinner, $1mil gold in Runescape."
      />
    </div>
  </div>
);

const ProcessAndPrimitiveComposition: Page = () => (
  <PageFrame title="Process and primitive composition">
    <div
      style={{
        height: 430,
        marginTop: 24,
        maxWidth: 1510,
        position: "relative",
        width: "100%",
      }}
    >
      <div
        style={{
          alignItems: "center",
          background: "var(--osd-accent)",
          color: palette.ink,
          display: "flex",
          flexDirection: "column",
          height: 112,
          justifyContent: "center",
          left: 605,
          position: "absolute",
          top: 0,
          width: 300,
          zIndex: 1,
        }}
      >
        <span
          style={{
            fontFamily: font.mono,
            fontSize: 18,
            letterSpacing: "0.16em",
          }}
        >
          COMPOSED
        </span>
        <strong
          style={{
            fontFamily: "var(--osd-font-display)",
            fontSize: 46,
            fontWeight: 400,
            marginTop: 8,
          }}
        >
          Process
        </strong>
      </div>
      <svg
        aria-hidden="true"
        height="430"
        style={{ inset: 0, position: "absolute" }}
        viewBox="0 0 1510 430"
        width="1510"
      >
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="755"
          x2="755"
          y1="112"
          y2="210"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="140"
          x2="960"
          y1="210"
          y2="210"
        />
        <line
          stroke={palette.stone}
          strokeDasharray="2 10"
          strokeLinecap="round"
          strokeWidth="2"
          x1="960"
          x2="1370"
          y1="210"
          y2="210"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="140"
          x2="140"
          y1="210"
          y2="252"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="550"
          x2="550"
          y1="210"
          y2="252"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="960"
          x2="960"
          y1="210"
          y2="252"
        />
        <line
          stroke={palette.stone}
          strokeDasharray="2 10"
          strokeLinecap="round"
          strokeWidth="2"
          x1="1370"
          x2="1370"
          y1="210"
          y2="252"
        />
      </svg>
      <div
        style={{
          display: "grid",
          gap: 130,
          gridTemplateColumns: "repeat(4, 280px)",
          left: 0,
          position: "absolute",
          top: 252,
        }}
      >
        <PrimitiveNode label="Message" />
        <PrimitiveNode label="Task" />
        <PrimitiveNode label="Document" />
        <div
          style={{
            alignItems: "center",
            border: `2px dotted ${palette.stone}`,
            color: palette.stone,
            display: "flex",
            fontFamily: font.mono,
            fontSize: 48,
            height: 168,
            justifyContent: "center",
          }}
        >
          ···
        </div>
      </div>
    </div>
  </PageFrame>
);

const PrimitivesCaptureIntent: Page = () => (
  <PageFrame title="Primitives drive intent">
    <div
      style={{
        display: "grid",
        gap: 18,
        gridTemplateColumns: "repeat(3, 1fr)",
        maxWidth: 1510,
      }}
    >
      <IntentCard
        detail="Ownership, priority and progress"
        intent="Plan + status"
        label="Task"
      />
      <IntentCard
        detail="Useful signal — or disposable noise"
        intent="Ad hoc context"
        label="Message"
      />
      <IntentCard
        detail="A shareable, point-in-time reference"
        intent="Official knowledge"
        label="Document"
      />
    </div>
  </PageFrame>
);

const HumanIntegrationLayer: Page = () => (
  <PageFrame title="Humans were the vehicle">
    <div
      style={{
        height: 640,
        maxWidth: 1510,
        position: "relative",
        width: "100%",
      }}
    >
      <svg
        aria-hidden="true"
        height="640"
        style={{ inset: 0, position: "absolute" }}
        viewBox="0 0 1510 640"
        width="1510"
      >
        <defs>
          <marker
            id="intent-arrow"
            markerHeight="10"
            markerWidth="10"
            orient="auto-start-reverse"
            refX="8"
            refY="5"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.accentDeep} />
          </marker>
        </defs>
        <line
          markerEnd="url(#intent-arrow)"
          markerStart="url(#intent-arrow)"
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="300"
          x2="575"
          y1="250"
          y2="250"
        />
        <line
          markerEnd="url(#intent-arrow)"
          markerStart="url(#intent-arrow)"
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="935"
          x2="1210"
          y1="250"
          y2="250"
        />
        <line
          markerEnd="url(#intent-arrow)"
          markerStart="url(#intent-arrow)"
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="755"
          x2="755"
          y1="360"
          y2="500"
        />
      </svg>
      <TransferPrimitive label="Message" left={0} top={180} />
      <TransferPrimitive label="Task" left={1210} top={180} />
      <TransferPrimitive label="Document" left={605} top={500} />
      <div
        style={{
          alignItems: "center",
          background: "var(--osd-accent)",
          color: palette.ink,
          display: "flex",
          flexDirection: "column",
          height: 220,
          justifyContent: "center",
          left: 575,
          position: "absolute",
          top: 140,
          width: 360,
          zIndex: 1,
        }}
      >
        <strong
          style={{
            fontFamily: "var(--osd-font-display)",
            fontSize: 58,
            fontWeight: 400,
          }}
        >
          Human
        </strong>
      </div>
      <span
        style={{
          background: "var(--osd-bg)",
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 20,
          left: 386,
          letterSpacing: "0.14em",
          padding: "0 12px",
          position: "absolute",
          top: 237,
        }}
      >
        INTENT
      </span>
      <span
        style={{
          background: "var(--osd-bg)",
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 20,
          left: 1040,
          letterSpacing: "0.14em",
          padding: "0 12px",
          position: "absolute",
          top: 237,
        }}
      >
        INTENT
      </span>
      <span
        style={{
          background: "var(--osd-bg)",
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 20,
          left: 705,
          letterSpacing: "0.14em",
          position: "absolute",
          textAlign: "center",
          top: 417,
          transform: "rotate(90deg)",
          width: 100,
        }}
      >
        INTENT
      </span>
    </div>
  </PageFrame>
);

const PrimitiveUnbundling: Page = () => (
  <PageFrame title="Companies unbundled work by primitive">
    <div
      style={{
        display: "grid",
        gap: 18,
        gridTemplateColumns: "repeat(3, 1fr)",
        maxWidth: 1510,
      }}
    >
      <UnbundledProduct
        primitive="Message"
        primaryProduct="Slack"
        secondaryProduct="Microsoft Teams"
      />
      <UnbundledProduct
        primitive="Task"
        primaryProduct="Linear"
        secondaryProduct="Jira"
      />
      <UnbundledProduct
        primitive="Document"
        primaryProduct="Google Docs"
        secondaryProduct="Notion"
      />
    </div>
  </PageFrame>
);

const FeatureBloat: Page = () => (
  <PageFrame title="Humans overcomplicate everything">
    <div
      style={{
        alignItems: "center",
        display: "grid",
        gap: 40,
        gridTemplateColumns: "360px 100px 1fr",
        maxWidth: 1510,
      }}
    >
      <div
        style={{
          background: "var(--osd-accent)",
          color: palette.ink,
          display: "flex",
          flexDirection: "column",
          height: 320,
          justifyContent: "center",
          padding: 38,
        }}
      >
        <strong
          style={{
            fontFamily: "var(--osd-font-display)",
            fontSize: 58,
            fontWeight: 400,
          }}
        >
          Task
        </strong>
      </div>
      <span
        style={{
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 64,
          textAlign: "center",
        }}
      >
        →
      </span>
      <div
        style={{
          display: "grid",
          gap: 10,
          gridTemplateColumns: "repeat(4, 1fr)",
        }}
      >
        <FeatureTile label="Comments" />
        <FeatureTile label="Tags" />
        <FeatureTile label="Mentions" />
        <FeatureTile label="Assignees" />
        <FeatureTile label="Priorities" />
        <FeatureTile label="Statuses" />
        <FeatureTile label="Due dates" />
        <FeatureTile label="Estimates" />
        <FeatureTile label="Custom fields" />
        <FeatureTile label="Sprints" />
        <FeatureTile label="Roadmaps" />
        <FeatureTile label="Views" />
        <FeatureTile label="Dashboards" />
        <FeatureTile label="Automations" />
        <FeatureTile label="Templates" />
        <FeatureTile label="Dependencies" />
        <FeatureTile label="Reporting" />
        <FeatureTile label="Integrations" />
        <FeatureTile label="Attachments" />
        <FeatureTile label="Notifications" />
      </div>
    </div>
  </PageFrame>
);

const AgentsCloseTheGap: Page = () => (
  <div
    style={{
      ...fill,
      alignItems: "center",
      display: "flex",
      justifyContent: "center",
      padding: "0 132px",
      textAlign: "center",
    }}
  >
    <div>
      <h2
        style={{
          color: "var(--osd-text)",
          fontFamily: "var(--osd-font-display)",
          fontSize: 112,
          fontWeight: 400,
          letterSpacing: "-0.045em",
          lineHeight: 0.98,
          margin: 0,
          maxWidth: 1420,
        }}
      >
        Agents change this paradigm
      </h2>
    </div>
    <Footer />
  </div>
);

const HumanWorkMovesUp: Page = () => (
  <PageFrame title="Agents have a much higher ELO">
    <div
      style={{
        height: 640,
        maxWidth: 1510,
        position: "relative",
        width: "100%",
      }}
    >
      <svg
        aria-hidden="true"
        height="640"
        style={{ inset: 0, position: "absolute" }}
        viewBox="0 0 1510 640"
        width="1510"
      >
        <defs>
          <marker
            id="agent-intent-arrow"
            markerHeight="10"
            markerWidth="10"
            orient="auto-start-reverse"
            refX="8"
            refY="5"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.accentDeep} />
          </marker>
        </defs>
        <line
          markerEnd="url(#agent-intent-arrow)"
          markerStart="url(#agent-intent-arrow)"
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="300"
          x2="575"
          y1="250"
          y2="250"
        />
        <line
          markerEnd="url(#agent-intent-arrow)"
          markerStart="url(#agent-intent-arrow)"
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="935"
          x2="1210"
          y1="250"
          y2="250"
        />
        <line
          markerEnd="url(#agent-intent-arrow)"
          markerStart="url(#agent-intent-arrow)"
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="755"
          x2="755"
          y1="360"
          y2="500"
        />
      </svg>
      <TransferPrimitive label="Message" left={0} top={180} />
      <TransferPrimitive label="Task" left={1210} top={180} />
      <TransferPrimitive label="Document" left={605} top={500} />
      <div
        style={{
          alignItems: "center",
          background: "var(--osd-accent)",
          color: palette.ink,
          display: "flex",
          flexDirection: "column",
          height: 220,
          justifyContent: "center",
          left: 575,
          position: "absolute",
          top: 140,
          width: 360,
          zIndex: 1,
        }}
      >
        <strong
          style={{
            fontFamily: "var(--osd-font-display)",
            fontSize: 58,
            fontWeight: 400,
          }}
        >
          Agent
        </strong>
      </div>
      <span
        style={{
          background: "var(--osd-bg)",
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 20,
          left: 386,
          letterSpacing: "0.14em",
          padding: "0 12px",
          position: "absolute",
          top: 237,
        }}
      >
        INTENT
      </span>
      <span
        style={{
          background: "var(--osd-bg)",
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 20,
          left: 1040,
          letterSpacing: "0.14em",
          padding: "0 12px",
          position: "absolute",
          top: 237,
        }}
      >
        INTENT
      </span>
      <span
        style={{
          background: "var(--osd-bg)",
          color: "var(--osd-accent)",
          fontFamily: font.mono,
          fontSize: 20,
          left: 705,
          letterSpacing: "0.14em",
          position: "absolute",
          textAlign: "center",
          top: 417,
          transform: "rotate(90deg)",
          width: 100,
        }}
      >
        INTENT
      </span>
    </div>
  </PageFrame>
);

const ObjectivesBecomePrimitive: Page = () => (
  <PageFrame title="Chat as the anchor">
    <div
      style={{
        alignItems: "center",
        display: "grid",
        gap: 34,
        gridTemplateColumns: "520px 190px 1fr",
        maxWidth: 1510,
      }}
    >
      <div
        style={{
          background: "var(--osd-accent)",
          color: palette.ink,
          display: "flex",
          flexDirection: "column",
          height: 378,
          justifyContent: "space-between",
          padding: 38,
        }}
      >
        <span
          style={{
            fontFamily: font.mono,
            fontSize: 21,
            letterSpacing: "0.16em",
          }}
        >
          CHAT
        </span>
        <div>
          <strong
            style={{
              display: "block",
              fontFamily: "var(--osd-font-display)",
              fontSize: 44,
              fontWeight: 400,
            }}
          >
            @agent
          </strong>
          <span
            style={{
              display: "block",
              fontSize: 34,
              lineHeight: 1.25,
              marginTop: 14,
            }}
          >
            Update the launch plan
          </span>
        </div>
        <span style={{ fontFamily: font.mono, fontSize: 23 }}>
          Slack · Discord · Teams
        </span>
      </div>
      <div
        style={{
          alignItems: "center",
          color: "var(--osd-accent)",
          display: "flex",
          flexDirection: "column",
          fontFamily: font.mono,
          gap: 12,
          justifyContent: "center",
        }}
      >
        <span style={{ fontSize: 64 }}>→</span>
        <span
          style={{
            fontSize: 20,
            letterSpacing: "0.14em",
            textAlign: "center",
          }}
        >
          AGENT
          <br />
          MUTATES
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <PrimitiveMutation label="Task" products="Linear · Jira" />
        <PrimitiveMutation
          label="Document"
          products="Google Docs · Notion"
        />
      </div>
    </div>
    <div
      style={{
        color: palette.muted,
        fontSize: 28,
        marginTop: 24,
        maxWidth: 1510,
      }}
    >
      Teams are already hacking this together with bots / integrations
    </div>
  </PageFrame>
);

const CategoryEmerges: Page = () => (
  <PageFrame title="Not a unique logical conclusion">
    <div
      style={{
        display: "grid",
        gap: 18,
        gridTemplateColumns: "repeat(3, 1fr)",
        maxWidth: 1510,
      }}
    >
      <CategoryCard active focus="People + Agent chat" name="Cave" />
      <CategoryCard focus="People + Agent chat" name="Buzz" />
      <CategoryCard focus="Local agentic workflow" name="Orca" />
    </div>
    <div
      style={{
        color: palette.stone,
        fontFamily: font.mono,
        fontSize: 18,
        marginTop: 18,
      }}
    >
      Sources: onorca.dev · buzz.xyz
    </div>
  </PageFrame>
);

const CaveTake: Page = () => (
  <PageFrame title="Cave puts agents inside team operations">
    <div
      style={{
        height: 500,
        maxWidth: 1510,
        position: "relative",
        width: "100%",
      }}
    >
      <svg
        aria-hidden="true"
        height="500"
        style={{ inset: 0, position: "absolute" }}
        viewBox="0 0 1510 500"
        width="1510"
      >
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="475"
          x2="475"
          y1="110"
          y2="170"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="1035"
          x2="1035"
          y1="110"
          y2="170"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="248"
          x2="248"
          y1="300"
          y2="360"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="755"
          x2="755"
          y1="300"
          y2="360"
        />
        <line
          stroke={palette.accentDeep}
          strokeWidth="2"
          x1="1262"
          x2="1262"
          y1="300"
          y2="360"
        />
      </svg>
      <div style={{ left: 225, position: "absolute", top: 0 }}>
        <DiagramNode height={110} label="People" width={500} />
      </div>
      <div style={{ left: 785, position: "absolute", top: 0 }}>
        <DiagramNode height={110} label="Caveman agent" width={500} />
      </div>
      <div
        style={{
          alignItems: "center",
          background: "var(--osd-accent)",
          color: palette.ink,
          display: "flex",
          gap: 18,
          height: 130,
          justifyContent: "center",
          left: 0,
          position: "absolute",
          top: 170,
          width: 1510,
        }}
      >
        <CaveMark size={48} />
        <strong
          style={{
            fontFamily: "var(--osd-font-display)",
            fontSize: 50,
            fontWeight: 400,
          }}
        >
          Cave chat surface
        </strong>
      </div>
      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(3, 1fr)",
          left: 0,
          position: "absolute",
          top: 360,
          width: 1510,
        }}
      >
        <SystemTile label="Secrets" />
        <SystemTile label="Tasks" />
        <SystemTile label="Scripts" />
      </div>
    </div>
  </PageFrame>
);

const TryCave: Page = () => (
  <div
    style={{
      ...fill,
      display: "grid",
      gap: 18,
      gridTemplateColumns: "1fr 1fr",
      padding: "104px 132px 116px",
    }}
  >
    <QrColumn qrSrc={getCaveQr} title="Try it out" />
    <QrColumn qrSrc={caveDemoQr} title="cave-demo" />
    <Footer />
  </div>
);

export const meta: SlideMeta = {
  title: "Collaboration Climbs the Stack",
  createdAt: "2026-07-23T05:56:22.454Z",
  theme: "cave",
};

export default [
  Cover,
  TeamIntro,
  ProcessAndPrimitiveComposition,
  PrimitivesCaptureIntent,
  HumanIntegrationLayer,
  PrimitiveUnbundling,
  FeatureBloat,
  AgentsCloseTheGap,
  HumanWorkMovesUp,
  ObjectivesBecomePrimitive,
  CategoryEmerges,
  CaveTake,
  TryCave,
] satisfies Page[];
