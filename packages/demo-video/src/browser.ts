import { Effect, Schema, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

const EnvelopeSchema = Schema.Struct({
  data: Schema.optional(Schema.Unknown),
  error: Schema.optional(Schema.NullOr(Schema.String)),
  success: Schema.Boolean,
});

const collect = <E>(stream: Stream.Stream<Uint8Array, E>) =>
  stream.pipe(
    Stream.decodeText(),
    Stream.runFold(
      () => "",
      (output, chunk) => output + chunk
    )
  );

/**
 * One agent-browser session, driven with `--json`. `run` returns the command's
 * data; `evaluate` runs a page script and returns its result.
 */
export const makeBrowser = ({
  args = [],
  session,
  timeoutMs = 60_000,
}: {
  readonly args?: readonly string[];
  readonly session: string;
  readonly timeoutMs?: number;
}) =>
  Effect.gen(function* makeBrowserEffect() {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const run = (command: readonly string[]): Effect.Effect<unknown, Error> =>
      Effect.scoped(
        Effect.gen(function* runEffect() {
          const handle = yield* spawner.spawn(
            ChildProcess.make(
              "agent-browser",
              ["--session", session, "--json", ...args, ...command],
              {
                env: { ...process.env, AGENT_BROWSER_SESSION: session },
                stderr: "pipe",
                stdin: "ignore",
                stdout: "pipe",
              }
            )
          );
          const [exitCode, stdout, stderr] = yield* Effect.all(
            [handle.exitCode, collect(handle.stdout), collect(handle.stderr)],
            { concurrency: "unbounded" }
          );
          const envelope = yield* Effect.try({
            catch: () =>
              new Error(
                `agent-browser ${command[0]} returned no JSON (exit ${exitCode}): ${stderr.trim() || stdout.trim()}`
              ),
            try: (): unknown => JSON.parse(stdout),
          }).pipe(Effect.flatMap(Schema.decodeUnknownEffect(EnvelopeSchema)));
          if (!envelope.success) {
            return yield* Effect.fail(
              new Error(
                `agent-browser ${command.join(" ").slice(0, 120)}: ${envelope.error ?? "failed"}`
              )
            );
          }
          return envelope.data;
        })
      ).pipe(
        Effect.timeoutOrElse({
          duration: timeoutMs,
          orElse: () =>
            Effect.fail(new Error(`agent-browser ${command[0]} timed out after ${timeoutMs} ms.`)),
        }),
        Effect.mapError((cause) => (cause instanceof Error ? cause : new Error(String(cause))))
      );

    const ResultSchema = Schema.Struct({ result: Schema.Unknown });
    /** Runs a script in the page and returns what it evaluates to. */
    const evaluate = (script: string) =>
      run(["eval", script]).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(ResultSchema)),
        Effect.map(({ result }) => result),
        Effect.mapError((cause) => (cause instanceof Error ? cause : new Error(String(cause))))
      );

    return { evaluate, run, session };
  });

export type Browser = Effect.Success<ReturnType<typeof makeBrowser>>;
