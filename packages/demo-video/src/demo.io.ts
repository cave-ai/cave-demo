import { Effect, FileSystem, Path, Schema } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { DemoSpecSchema, RecordingLogSchema } from "./demo.schema.ts";

/** Reads a JSON file and checks it against a schema, naming the file on failure. */
export const readJsonFile = <A, I>({
  file,
  schema,
}: {
  readonly file: string;
  readonly schema: Schema.Codec<A, I>;
}) =>
  Effect.gen(function* readJsonFileEffect() {
    const fs = yield* FileSystem.FileSystem;
    const text = yield* fs.readFileString(file);
    const json = yield* Effect.try({
      catch: (cause) => new Error(`${file} is not valid JSON.`, { cause }),
      try: (): unknown => JSON.parse(text),
    });
    return yield* Schema.decodeUnknownEffect(schema)(json).pipe(
      Effect.mapError(
        (cause) => new Error(`${file} doesn't match the expected shape: ${cause.message}`)
      )
    );
  });

/** The demo spec, plus the folder it lives in (paths in it are relative to that). */
export const readSpec = ({ file }: { readonly file: string }) =>
  Effect.gen(function* readSpecEffect() {
    const path = yield* Path.Path;
    const spec = yield* readJsonFile({ file, schema: DemoSpecSchema });
    return { dir: path.dirname(path.resolve(file)), spec };
  });

/** The recorder's log for a demo. */
export const readRecordingLog = ({ file }: { readonly file: string }) =>
  readJsonFile({ file, schema: RecordingLogSchema });

/** Runs a command to completion with its output on the terminal; fails on a non-zero exit. */
export const runCommand = ({
  args,
  command,
  env,
}: {
  readonly args: readonly string[];
  readonly command: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}) =>
  Effect.gen(function* runCommandEffect() {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const exitCode = yield* spawner.exitCode(
      ChildProcess.make(command, args, {
        env: { ...process.env, ...env },
        stderr: "inherit",
        stdin: "ignore",
        stdout: "inherit",
      })
    );
    if (Number(exitCode) !== 0) {
      return yield* Effect.fail(new Error(`${command} exited with ${exitCode}.`));
    }
  });
