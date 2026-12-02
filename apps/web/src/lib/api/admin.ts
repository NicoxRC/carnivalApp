import { bool, list, num, numOrNull, obj, oneOf, oneOfOrNull, str } from "@onde/core/api/parse";
import { parseCourse } from "@onde/core/api/course";
import { POSTS, ROLES, type Course, type Role, type TeamUser } from "@onde/core/types";

export function parseTeamUser(v: unknown): TeamUser {
  const o = obj(v, "the user");
  return {
    id: str(o, "id"),
    email: str(o, "email"),
    name: str(o, "name"),
    roles: list(o.roles, "roles").map((role) => oneOf(ROLES, { role }, "role") as Role),
    post: oneOfOrNull(POSTS, o, "post"),
    active: bool(o, "active"),
    lastSignalAt: numOrNull(o, "lastSignalAt"),
    createdAt: num(o, "createdAt"),
  };
}

export function parseTeam(json: unknown): TeamUser[] {
  return list(json, "the users").map(parseTeamUser);
}

export interface CourseSummary {
  id: string;
  name: string;
  official: boolean;
  lengthMetres: number;
  waypointCount: number;
  // The parades that walk it.
  paradeIds: string[];
  // A parade already walked it: its line cannot change any more.
  locked: boolean;
}

function courseSummary(v: unknown): CourseSummary {
  const o = obj(v, "courses[]");
  return {
    id: str(o, "id"),
    name: str(o, "name"),
    official: bool(o, "official"),
    lengthMetres: num(o, "lengthM"),
    waypointCount: num(o, "waypointCount"),
    paradeIds: list(o.paradeIds, "paradeIds").map((id) => str({ id }, "id")),
    locked: bool(o, "locked"),
  };
}

export function parseCourseSummaries(json: unknown): CourseSummary[] {
  return list(obj(json, "the courses").courses, "courses").map(courseSummary);
}

export interface AdminCourse {
  course: Course;
  paradeIds: string[];
  locked: boolean;
}

export function parseAdminCourse(json: unknown): AdminCourse {
  const o = obj(json, "the course");
  return {
    course: parseCourse(json),
    paradeIds: list(o.paradeIds, "paradeIds").map((id) => str({ id }, "id")),
    locked: bool(o, "locked"),
  };
}
