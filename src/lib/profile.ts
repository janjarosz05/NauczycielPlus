"use client";

import type { TeacherProfile } from "./types";
import { createLocalStore, useLocalStore } from "./store";

export const DEFAULT_PROFILE: TeacherProfile = {
  name: "",
  subject: "",
  level: "",
  style: "przystepny",
  taskTypes: ["zamkniete", "otwarte"],
  notes: "",
};

const profileStore = createLocalStore<TeacherProfile>("np.profile", DEFAULT_PROFILE, (raw) => ({
  ...DEFAULT_PROFILE,
  ...(raw as Partial<TeacherProfile>),
}));

export function useProfile() {
  return useLocalStore(profileStore);
}
