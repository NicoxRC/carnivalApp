import { fetch } from "expo/fetch";

import { apiUrl } from "@/api/client";

// React Native has no EventSource: the backend's Server-Sent Events are read
// from a streamed response instead. Only `data:` lines matter to the app.

/**
 * Turns the chunks of an event stream into the data of each event. A chunk may
 * end in the middle of a line or of an event: the rest waits for the next one.
 */
export function createSseParser(onData: (data: string) => void) {
  let buffer = "";
  let data: string[] = [];

  return (chunk: string) => {
    buffer += chunk;
    let newline: number;
    while ((newline = buffer.search(/\r\n|\r|\n/)) !== -1) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + (buffer.startsWith("\r\n", newline) ? 2 : 1));
      if (line === "") {
        if (data.length > 0) onData(data.join("\n"));
        data = [];
      } else if (line.startsWith("data:")) {
        data.push(line.slice(line.startsWith("data: ") ? 6 : 5));
      }
    }
  };
}

/**
 * Reads the stream at `path` until it ends, fails or `signal` aborts it.
 * Resolves when the server closes it; rejects when it cannot be read.
 */
export async function readEventStream(path: string, onData: (data: string) => void, signal: AbortSignal) {
  const response = await fetch(apiUrl(path), { headers: { Accept: "text/event-stream" }, signal });
  if (!response.ok || !response.body) throw new Error(`The stream answered ${response.status}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const push = createSseParser(onData);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    push(decoder.decode(value, { stream: true }));
  }
}
