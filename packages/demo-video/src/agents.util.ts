/**
 * Placeholders in an `agent-call` step's arguments: `{channel}`, `{doc}`,
 * `{tribe}`, `{saved.<name>.<field>}` and `{secretEnv:<project>/<environment>}`.
 */
const PLACEHOLDER = /\{(?<name>[\w.:/-]+)\}/gu;

/** Every placeholder name used anywhere in the arguments, once each. */
export const placeholdersIn = ({ args }: { readonly args: unknown }): readonly string[] => {
  const names = new Set<string>();
  const visit = (value: unknown): void => {
    if (typeof value === "string") {
      for (const match of value.matchAll(PLACEHOLDER)) {
        names.add(match.groups?.name ?? "");
      }
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (typeof value === "object" && value !== null) {
      Object.values(value).forEach(visit);
    }
  };
  visit(args);
  return [...names].filter((name) => name !== "");
};

/** The arguments with each known placeholder filled in; unknown ones are left as written. */
export const fillArgs = ({
  args,
  values,
}: {
  readonly args: unknown;
  readonly values: Readonly<Record<string, string>>;
}): unknown => {
  if (typeof args === "string") {
    return args.replaceAll(PLACEHOLDER, (match, name: string) => values[name] ?? match);
  }
  if (Array.isArray(args)) {
    return args.map((value: unknown) => fillArgs({ args: value, values }));
  }
  if (typeof args === "object" && args !== null) {
    return Object.fromEntries(
      Object.entries(args).map(([key, value]) => [key, fillArgs({ args: value, values })])
    );
  }
  return args;
};

/** A tool result's top-level text and number fields, as `saved.<name>.<field>` values. */
export const savedValues = ({
  name,
  result,
}: {
  readonly name: string;
  readonly result: unknown;
}): Record<string, string> =>
  typeof result === "object" && result !== null
    ? Object.fromEntries(
        Object.entries(result)
          .filter(([, value]) => typeof value === "string" || typeof value === "number")
          .map(([field, value]) => [`saved.${name}.${field}`, String(value)])
      )
    : {};

/** Splits `secretEnv:<project>/<environment>` into its names, or undefined for other placeholders. */
export const secretEnvRef = ({ name }: { readonly name: string }) => {
  const match = /^secretEnv:(?<project>[^/]+)\/(?<environment>.+)$/u.exec(name);
  const project = match?.groups?.project;
  const environment = match?.groups?.environment;
  return project === undefined || environment === undefined ? undefined : { environment, project };
};
