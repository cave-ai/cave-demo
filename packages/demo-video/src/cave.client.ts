import { Effect, Option, Ref, Schema } from "effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";

const IdSchema = Schema.Struct({ id: Schema.String });
const ChannelListSchema = Schema.Struct({
  data: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
});
const DocListSchema = Schema.Struct({ docs: Schema.Array(IdSchema) });
const DocContentSchema = Schema.Struct({ content: Schema.String, id: Schema.String });
const DraftListSchema = Schema.Struct({
  drafts: Schema.Array(
    Schema.Struct({
      author: Schema.Struct({ name: Schema.String }),
      id: Schema.String,
      state: Schema.String,
    })
  ),
});

/**
 * The parts of Cave's public REST API (\`/v1\`) the demos use, authenticated
 * as one person or bot. Responses are checked against small local schemas,
 * so the package doesn't depend on the monorepo.
 */
export const publicApi = ({ apiUrl, token }: { readonly apiUrl: string; readonly token: string }) =>
  Effect.gen(function* publicApiEffect() {
    const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
    const call = <A, I>(
      method: "DELETE" | "GET" | "POST",
      path: string,
      schema: Schema.Codec<A, I>,
      body?: unknown
    ) =>
      Effect.gen(function* callEffect() {
        const base = HttpClientRequest.make(method)(`${apiUrl}/v1${path}`).pipe(
          HttpClientRequest.setHeaders({ authorization: `Bearer ${token}` })
        );
        const request = body === undefined ? base : HttpClientRequest.bodyJsonUnsafe(base, body);
        const response = yield* http.execute(request);
        const json = yield* response.json;
        return yield* Schema.decodeUnknownEffect(schema)(json);
      }).pipe(Effect.mapError((cause) => new Error(`${method} /v1${path} failed.`, { cause })));
    const ignore = Schema.Unknown;
    return {
      chat: {
        createChannel: ({ payload }: { readonly payload: { readonly name: string; readonly type: string } }) =>
          call("POST", "/chat/channels", IdSchema, payload),
        joinChannel: ({ params }: { readonly params: { readonly channelId: string } }) =>
          call("POST", `/chat/channels/${params.channelId}/join`, ignore),
        listChannels: ({ query }: { readonly query: { readonly limit: number } }) =>
          call("GET", `/chat/channels?limit=${query.limit}`, ChannelListSchema),
        sendMessage: ({
          params,
          payload,
        }: {
          readonly params: { readonly channelId: string };
          readonly payload: { readonly content: string; readonly source?: string };
        }) => call("POST", `/chat/channels/${params.channelId}/messages`, ignore, payload),
      },
      docs: {
        create: ({ payload }: { readonly payload: { readonly content: string; readonly title: string } }) =>
          call("POST", "/docs", IdSchema, payload),
        delete: ({ params }: { readonly params: { readonly docId: string } }) =>
          call("DELETE", `/docs/${params.docId}`, ignore),
        getContent: ({ params }: { readonly params: { readonly docId: string } }) =>
          call("GET", `/docs/${params.docId}/content`, DocContentSchema),
        list: () => call("GET", "/docs", DocListSchema),
        listDrafts: ({ params }: { readonly params: { readonly docId: string } }) =>
          call("GET", `/docs/${params.docId}/drafts`, DraftListSchema),
      },
    };
  }).pipe(Effect.provide(FetchHttpClient.layer));

const JsonRpcResponseSchema = Schema.Struct({
  error: Schema.optional(Schema.Struct({ message: Schema.String })),
  result: Schema.optional(Schema.Unknown),
});

const ToolContentSchema = Schema.Struct({
  text: Schema.optional(Schema.String),
  type: Schema.String,
});

const ToolResultSchema = Schema.Struct({
  content: Schema.Array(ToolContentSchema),
  isError: Schema.optional(Schema.Boolean),
});

/**
 * A session on Cave's MCP endpoint, as the named MCP client. The client name
 * decides the badge on messages the bot sends (claude, gemini, codex…).
 */
export const mcpSession = ({
  apiUrl,
  clientName,
  token,
}: {
  readonly apiUrl: string;
  readonly clientName: string;
  readonly token: string;
}) =>
  Effect.gen(function* mcpSessionEffect() {
    const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
    const sessionId = yield* Ref.make<Option.Option<string>>(Option.none());
    const nextId = yield* Ref.make(1);
    const rpc = (body: Record<string, unknown>) =>
      Effect.gen(function* rpcEffect() {
        const session = yield* Ref.get(sessionId);
        const sessionHeader = Option.match(session, {
          onNone: () => ({}),
          onSome: (id) => ({ "mcp-session-id": id }),
        });
        const response = yield* http.execute(
          HttpClientRequest.post(`${apiUrl}/mcp`).pipe(
            HttpClientRequest.setHeaders({
              accept: "application/json, text/event-stream",
              authorization: `Bearer ${token}`,
              "mcp-protocol-version": "2025-03-26",
              ...sessionHeader,
            }),
            HttpClientRequest.bodyJsonUnsafe(body)
          )
        );
        const returned = response.headers["mcp-session-id"];
        if (returned !== undefined) {
          yield* Ref.set(sessionId, Option.some(returned));
        }
        const text = yield* response.text;
        return text.trim() === "" ? undefined : (JSON.parse(text) as unknown);
      });
    yield* rpc({
      id: 0,
      jsonrpc: "2.0",
      method: "initialize",
      params: {
        capabilities: {},
        clientInfo: { name: clientName, version: "1.0" },
        protocolVersion: "2025-03-26",
      },
    });
    yield* rpc({ jsonrpc: "2.0", method: "notifications/initialized" });

    /** Calls one Cave tool and returns its JSON result. */
    const callTool = (name: string, args: Record<string, unknown>) =>
      Effect.gen(function* callToolEffect() {
        const id = yield* Ref.getAndUpdate(nextId, (value) => value + 1);
        const response = yield* rpc({
          id,
          jsonrpc: "2.0",
          method: "tools/call",
          params: { arguments: args, name },
        }).pipe(Effect.flatMap(Schema.decodeUnknownEffect(JsonRpcResponseSchema)));
        if (response.error !== undefined) {
          return yield* Effect.fail(new Error(`${name}: ${response.error.message}`));
        }
        const result = yield* Schema.decodeUnknownEffect(ToolResultSchema)(response.result);
        const text = result.content.map((part) => part.text ?? "").join("");
        if (result.isError === true) {
          return yield* Effect.fail(new Error(`${name} as ${clientName}: ${text}`));
        }
        return yield* Effect.try({
          catch: () => new Error(`${name} returned text that isn't JSON: ${text.slice(0, 200)}`),
          try: (): unknown => JSON.parse(text),
        });
      });
    return { callTool };
  }).pipe(Effect.provide(FetchHttpClient.layer));
