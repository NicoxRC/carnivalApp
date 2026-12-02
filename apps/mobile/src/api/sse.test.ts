import { createSseParser } from "@/api/sse";

function parse(chunks: string[]): string[] {
  const events: string[] = [];
  const push = createSseParser((data) => events.push(data));
  chunks.forEach(push);
  return events;
}

describe("createSseParser", () => {
  it("gives the data of each event, also when an event arrives in pieces", () => {
    expect(parse(['data: {"a":1}\n\n', 'data: {"a"', ':2}\n', "\n"])).toEqual(['{"a":1}', '{"a":2}']);
  });

  it("ignores comments, other fields and events without data", () => {
    expect(parse([": keep-alive\n\n", "event: state\nid: 3\ndata:x\r\n\r\n", "retry: 10\n\n"])).toEqual(["x"]);
  });
});
