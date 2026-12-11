import { after } from "next/server";
import { anonymousRequestId, captureServerEvent, classifyUserAgent } from "../serverAnalytics";
import { hostedMcpQaAttribution } from "./qa-attribution";

const RPC_METHODS = new Set([
  "initialize", "ping", "tools/list", "tools/call", "resources/list", "resources/read",
  "resources/templates/list", "resources/subscribe", "resources/unsubscribe",
  "prompts/list", "prompts/get", "completion/complete", "logging/setLevel",
  "notifications/initialized", "notifications/cancelled", "notifications/progress",
  "notifications/roots/list_changed",
]);

// The SDK owns parsing, request size limits and responses. Observe only the first
// 8 KiB as it reads. Look at the envelope only for a rejected, complete request.
export function observeRpcRequest(request: Request) {
  let prefix: Uint8Array | undefined;
  let length = 0;
  let complete = false;
  const limit = 8192;
  const stream = request.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      length += chunk.byteLength;
      if (length <= limit) {
        prefix ??= new Uint8Array(limit);
        prefix.set(chunk, length - chunk.byteLength);
      } else {
        prefix = undefined;
      }
      controller.enqueue(chunk);
    },
    flush() { complete = true; },
  }));
  const observed = stream ? new Request(request, { body: stream, duplex: "half" } as RequestInit) : request;
  function method(): string {
    if (!complete || !prefix) return "unavailable";
    try {
      const message = JSON.parse(new TextDecoder().decode(prefix.subarray(0, length)));
      if (Array.isArray(message)) return "batch";
      return RPC_METHODS.has(message?.method) ? message.method : "other";
    } catch { return "unavailable"; }
  }
  return { request: observed, method };
}

function rejectionReason(status: number, message: string) {
  if (status === 406) return "accept_header";
  if (status === 415) return "content_type";
  if (status === 413) return "body_too_large";
  if (status === 429) return "rate_limited";
  if (message.startsWith("Bad Request: Unsupported protocol version:")) return "unsupported_protocol_version";
  if (message === "Parse error: Invalid JSON") return "invalid_json";
  if (message === "Parse error: Invalid JSON-RPC message") return "invalid_rpc_envelope";
  if (message.startsWith("Invalid Request: Batch must not exceed")) return "batch_limit";
  if (message === "Invalid Request: Only one initialization request is allowed") return "batched_initialize";
  if (message === "Parse error") return "sdk_parse_error";
  return "other";
}

export async function recordTransportRejection(request: Request, response: Response, method: string) {
  // Only the locally generated SDK response is examined. Its error messages can
  // echo caller input (e.g. the protocol version), so emit only the fixed reason.
  let message = "";
  if (response.status === 400) {
    try {
      const envelope = await response.clone().json();
      if (typeof envelope?.error?.message === "string") message = envelope.error.message;
    } catch { /* Non-JSON SDK error responses retain the "other" category. */ }
  }
  const event = {
    event: "mcp_transport_rejected",
    distinctId: anonymousRequestId(request),
    properties: {
      status: response.status,
      reason: rejectionReason(response.status, message),
      rpc_method: method,
      client_family: classifyUserAgent(request.headers.get("user-agent")),
      ...hostedMcpQaAttribution(request),
    },
  };
  after(() => captureServerEvent(event));
}
