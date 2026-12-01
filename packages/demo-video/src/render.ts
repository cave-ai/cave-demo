import { Console, Effect, FileSystem, Path } from "effect";
import { cameraKeysForTake, cameraPath, zoompanExpressions } from "./camera.util.ts";
import { CAMERA_SAMPLE_FRAMES, CAMERA_SMOOTH_SECONDS, FPS } from "./demo.constant.ts";
import { readRecordingLog, readSpec, runCommand } from "./demo.io.ts";
import { contentMaskSvg, desktopSvg, endCardSvg } from "./desktop.util.ts";
import { renderPlan } from "./render-graph.util.ts";
import { layOutTakes, withSpecDirections } from "./timeline.util.ts";

const WINDOW_COLOURS = { browser: "#1f2421", terminal: "#242625" } as const;
const MENU_CLOCK = "Tue 1 Dec  9:41 AM";

/**
 * Fonts in `assets/fonts` are made visible to the SVG renderer through a
 * fontconfig file, so the end card and window titles use the demo's fonts.
 */
const fontconfigFor = ({
  fontsDir,
  workDir,
}: {
  readonly fontsDir: string;
  readonly workDir: string;
}) =>
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>
  <dir>${fontsDir}</dir>
  <cachedir>${workDir}/fontconfig-cache</cachedir>
</fontconfig>
`;

/**
 * Renders the silent master from a spec and the recorder's log: each take cut
 * to its paced stretches, shown in a window on a desktop, crossfaded into the
 * next, filmed by the smoothed camera, and closed with the end card.
 */
export const renderDemo = ({
  assetsDir,
  logFile,
  outFile,
  seconds,
  specFile,
}: {
  readonly assetsDir: string;
  /** Stop after this many seconds, for a quick preview. */
  readonly seconds?: number;
  readonly logFile: string;
  readonly outFile: string;
  readonly specFile: string;
}) =>
  Effect.gen(function* renderDemoEffect() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { spec } = yield* readSpec({ file: specFile });
    const log = yield* readRecordingLog({ file: logFile });
    const logDir = path.dirname(path.resolve(logFile));
    const workDir = path.join(path.dirname(path.resolve(outFile)), ".render");
    yield* fs.makeDirectory(workDir, { recursive: true });

    const ordered = spec.takes.flatMap((take) => {
      const takeLog = log.takes.find((candidate) => candidate.take === take.id);
      return takeLog === undefined ? [] : [{ log: withSpecDirections({ take, takeLog }), take }];
    });
    if (ordered.length === 0) {
      return yield* Effect.fail(new Error(`${logFile} has no takes from ${specFile}.`));
    }
    const { end, warps } = layOutTakes({ takes: ordered.map(({ log: takeLog }) => takeLog) });
    const keys = ordered.flatMap(({ log: takeLog }, index) => {
      const warp = warps[index];
      return warp === undefined ? [] : cameraKeysForTake({ steps: takeLog.steps, warp });
    });
    const cameraFrames = cameraPath({
      fps: FPS,
      frames: Math.ceil(end * FPS),
      keys: keys.toSorted((a, b) => a.t - b.t),
      smoothSeconds: CAMERA_SMOOTH_SECONDS,
    });
    const camera = zoompanExpressions({
      every: CAMERA_SAMPLE_FRAMES,
      path: cameraFrames,
    });

    const writeDesktop = ({
      index,
      take,
      takeLog,
    }: {
      readonly index: number;
      readonly take: (typeof ordered)[number]["take"];
      readonly takeLog: (typeof ordered)[number]["log"];
    }) =>
      Effect.gen(function* writeDesktopEffect() {
        const desktop = path.join(workDir, `desktop-${take.id}.svg`);
        yield* fs.writeFileString(
          desktop,
          desktopSvg({
            app: take.window.app,
            barColor: WINDOW_COLOURS[take.source],
            clock: MENU_CLOCK,
            title: take.window.title,
          })
        );
        const warp = warps[index];
        return {
          desktop,
          file: path.resolve(logDir, takeLog.file),
          outEnd: warp?.outEnd ?? 0,
          outStart: warp?.outStart ?? 0,
          segments: warp?.segments ?? [],
          source: take.source,
        };
      });
    const takes = yield* Effect.all(
      ordered.map(({ log: takeLog, take }, index) => writeDesktop({ index, take, takeLog }))
    );
    const mask = path.join(workDir, "mask.svg");
    yield* fs.writeFileString(mask, contentMaskSvg());
    const iconFile = path.join(assetsDir, "icon.png");
    const iconDataUri = (yield* fs.exists(iconFile))
      ? `data:image/png;base64,${Buffer.from(yield* fs.readFile(iconFile)).toString("base64")}`
      : undefined;
    const endCard = path.join(workDir, "end-card.svg");
    yield* fs.writeFileString(
      endCard,
      endCardSvg({ iconDataUri, subtitle: spec.endCard.subtitle, title: spec.endCard.title })
    );

    const plan = renderPlan({ camera, endCard, mask, takes });
    const graph = path.join(workDir, "graph.txt");
    yield* fs.writeFileString(graph, plan.filter);
    const fontsDir = path.resolve(assetsDir, "fonts");
    const fontconfig = path.join(workDir, "fonts.conf");
    yield* fs.writeFileString(fontconfig, fontconfigFor({ fontsDir, workDir }));

    yield* Console.log(
      `Rendering ${ordered.length} takes, ${plan.total.toFixed(1)} s, to ${path.relative(process.cwd(), outFile)}`
    );
    yield* runCommand({
      args: [
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-stats",
        "-y",
        ...plan.inputs,
        "-filter_complex_script",
        graph,
        "-map",
        `[${plan.output}]`,
        ...(seconds === undefined ? [] : ["-t", String(seconds)]),
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(FPS),
        "-movflags",
        "+faststart",
        path.resolve(outFile),
      ],
      command: "ffmpeg",
      env: { FONTCONFIG_FILE: fontconfig },
    });
    return { duration: seconds ?? plan.total, outFile };
  });
