import seed from "../../../../apps/backend/seed/course.json";

import { measureCourse, type CourseDefinition } from "../course";

// The sample course `just seed` loads, measured with turf: what the backend
// would send for it, give or take the ±2 m the parity fixture allows.
export const SAMPLE_COURSE = measureCourse(seed as CourseDefinition);

// The same course as `GET /api/course` sends it.
export const SAMPLE_COURSE_API = {
  id: SAMPLE_COURSE.id,
  name: SAMPLE_COURSE.name,
  official: SAMPLE_COURSE.official,
  warning: SAMPLE_COURSE.warning ?? null,
  lengthM: SAMPLE_COURSE.lengthMetres,
  waypoints: SAMPLE_COURSE.waypoints,
  maxUserOffsetM: 600,
  geojson: SAMPLE_COURSE.geojson,
};
