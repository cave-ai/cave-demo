/** Hosts treated as local. The seed writes rows directly, so it refuses anything else. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/** True when a database or API URL points at this machine (`*.localhost` counts). */
export const isLocalUrl = ({ url }: { readonly url: string }) => {
  if (!URL.canParse(url)) {
    return false;
  }
  const host = new URL(url).hostname.replaceAll(/^\[|\]$/gu, "").toLowerCase();
  return LOCAL_HOSTS.has(host) || host.startsWith("127.") || host.endsWith(".localhost");
};

/** Fixed row ids for a seeded teammate, so re-running the seed updates them in place. */
export const demoRowIds = ({ key }: { readonly key: string }) => ({
  apiKey: `demo_apikey_${key}`,
  member: `demo_member_${key}`,
  user: `demo_user_${key}`,
});

/**
 * A teammate's local API key. Deterministic, so the seed is idempotent and a
 * recording can be re-run without new secrets; only valid against a local
 * database the seed wrote.
 */
export const demoApiKey = ({ key }: { readonly key: string }) => `cave_sk_demo_${key}_local_0001`;

/** The SHA-256 hex digest Cave stores for an API key. */
export const sha256Hex = async ({ value }: { readonly value: string }) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

/** A seeded teammate's email, on the reserved example domain. */
export const demoEmail = ({ key }: { readonly key: string }) => `${key}@example.com`;

/**
 * Replaces the body of a section: everything after the heading line starting
 * with `from`, up to (not including) the line starting with `to`. The heading
 * stays. Used to revise a draft against the doc as it is now, so the revision
 * keeps edits other drafts already applied.
 */
export const replaceSection = ({
  content,
  from,
  to,
  with: replacement,
}: {
  readonly content: string;
  readonly from: string;
  readonly to: string;
  readonly with: string;
}) => {
  const heading = content.indexOf(from);
  if (heading === -1) {
    return null;
  }
  const lineEnd = content.indexOf("\n", heading);
  const start = lineEnd === -1 ? content.length : lineEnd + 1;
  const end = content.indexOf(to, start);
  const tail = end === -1 ? "" : content.slice(end);
  const body = `\n${replacement.trim()}\n${tail === "" ? "" : "\n"}`;
  return `${content.slice(0, start)}${body}${tail}`;
};

/** Fills `{name}` placeholders in a path, e.g. a take's start path `/chat/{channel}`. */
export const fillTemplate = ({
  template,
  values,
}: {
  readonly template: string;
  readonly values: Readonly<Record<string, string>>;
}) => template.replaceAll(/\{(?<name>[\w.]+)\}/gu, (match, name: string) => values[name] ?? match);

/** A doc's comment channel: `chnl_doc_` and the doc id without its `doc_` prefix. */
export const docCommentChannelId = ({ docId }: { readonly docId: string }) =>
  `chnl_doc_${docId.replace(/^doc_/u, "")}`;

/** The chat message that carries a submitted draft, whose thread holds its discussion. */
export const draftMessageId = ({ draftId }: { readonly draftId: string }) => `msg_${draftId}`;
