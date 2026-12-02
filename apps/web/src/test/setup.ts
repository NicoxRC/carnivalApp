import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { resetCourse } from "@/lib/hooks/useCourse";

afterEach(() => {
  cleanup();
  localStorage.clear();
  // The course is shared by the whole app: each test starts without one.
  resetCourse();
});
