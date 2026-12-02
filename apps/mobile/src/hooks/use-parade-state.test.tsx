import { SAMPLE_COURSE } from "@onde/core/test/course";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { readEventStream } from "@/api/sse";
import { useParadeState } from "@/hooks/use-parade-state";
import { json, mockFetch, paradeAt } from "@/test/api";

jest.mock("@/api/sse", () => ({ readEventStream: jest.fn() }));

const stream = jest.mocked(readEventStream);
// What the stream sends, as the test decides.
let send: (data: string) => void = () => undefined;

beforeEach(() => {
  stream.mockImplementation((_path, onData) => {
    send = onData;
    return new Promise(() => undefined);
  });
});

afterEach(() => jest.restoreAllMocks());

describe("useParadeState", () => {
  it("shows the snapshot first and then what the stream sends", async () => {
    mockFetch(() => json(paradeAt(SAMPLE_COURSE, 400)));
    const { result } = await renderHook(() => useParadeState());

    await waitFor(() => expect(result.current.state?.positions.head?.metres).toBe(400));
    expect(result.current.connection).toBe("live");

    await act(async () => send(JSON.stringify(paradeAt(SAMPLE_COURSE, 650, Date.now() + 1000))));
    expect(result.current.state?.positions.head?.metres).toBe(650);
  });

  it("does not let an older snapshot undo a newer one", async () => {
    const now = Date.now();
    mockFetch(() => json(paradeAt(SAMPLE_COURSE, 400, now - 60_000)));
    const { result } = await renderHook(() => useParadeState());

    await act(async () => send(JSON.stringify(paradeAt(SAMPLE_COURSE, 650, now))));
    await waitFor(() => expect(result.current.state?.positions.head?.metres).toBe(650));
  });

  it("is live with no parade when there is no current one", async () => {
    mockFetch(() => json({ error: "No hay desfile." }, 404));
    const { result } = await renderHook(() => useParadeState());

    await waitFor(() => expect(result.current.connection).toBe("live"));
    expect(result.current.state).toBeNull();
  });

  it("is offline when the backend cannot be reached", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new TypeError("Network request failed"));
    const { result } = await renderHook(() => useParadeState());

    await waitFor(() => expect(result.current.connection).toBe("offline"));
  });
});
