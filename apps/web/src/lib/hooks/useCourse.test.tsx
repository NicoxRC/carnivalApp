import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useCourse, useCourseById } from "@/lib/hooks/useCourse";
import { json, mockFetch } from "@/test/api";
import { SAMPLE_COURSE_API } from "@onde/core/test/course";

const OTHER_API = { ...SAMPLE_COURSE_API, id: "d4", name: "Senda del 4" };

describe("useCourse", () => {
  it("reads the course once for every component that asks", async () => {
    const calls = mockFetch(() => json(SAMPLE_COURSE_API));

    const first = renderHook(() => useCourse());
    const second = renderHook(() => useCourse());

    await waitFor(() => expect(first.result.current.course?.id).toBe(SAMPLE_COURSE_API.id));
    expect(second.result.current.course?.id).toBe(SAMPLE_COURSE_API.id);
    expect(calls.filter((c) => c.path === "/api/course")).toHaveLength(1);
  });

  it("reads it again when the current parade walks another course", async () => {
    let answer = SAMPLE_COURSE_API;
    mockFetch(() => json(answer));
    const { result, rerender } = renderHook(({ id }) => useCourse(id), {
      initialProps: { id: SAMPLE_COURSE_API.id as string },
    });
    await waitFor(() => expect(result.current.course?.id).toBe(SAMPLE_COURSE_API.id));

    // The parade of the 3rd is over: the live state now names the 4th's course.
    answer = OTHER_API;
    rerender({ id: "d4" });

    await waitFor(() => expect(result.current.course?.name).toBe("Senda del 4"));
  });

  it("without network and without a copy it says so, and can retry", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let up = false;
    mockFetch(() => (up ? json(SAMPLE_COURSE_API) : json({ error: "Error interno." }, 500)));
    const { result } = renderHook(() => useCourse());

    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.course).toBeNull();

    up = true;
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.course?.id).toBe(SAMPLE_COURSE_API.id));
    expect(result.current.failed).toBe(false);
  });

  it("a failed refresh keeps the course already shown", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    let up = true;
    mockFetch(() => (up ? json(SAMPLE_COURSE_API) : json({ error: "Error interno." }, 500)));
    const { result } = renderHook(() => useCourse());
    await waitFor(() => expect(result.current.course).not.toBeNull());

    up = false;
    await act(async () => result.current.retry());

    expect(result.current.course?.id).toBe(SAMPLE_COURSE_API.id);
    expect(result.current.failed).toBe(false);
  });
});

describe("useCourseById", () => {
  it("reads each course once, even if several parades walk it", async () => {
    const calls = mockFetch(() => json(OTHER_API));

    const first = renderHook(() => useCourseById("d4"));
    const second = renderHook(() => useCourseById("d4"));

    await waitFor(() => expect(first.result.current.course?.name).toBe("Senda del 4"));
    await waitFor(() => expect(second.result.current.course?.name).toBe("Senda del 4"));
    expect(calls.map((c) => c.path)).toEqual(["/api/courses/d4"]);
  });

  it("a course that does not exist fails without breaking anything", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mockFetch(() => json({ error: "No existe esa senda." }, 404));

    const { result } = renderHook(() => useCourseById("nowhere"));

    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.course).toBeNull();
  });
});
