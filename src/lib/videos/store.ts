"use client";

import { createCollection, newId } from "../collection";
import type { TeacherProfile, Video } from "../types";

const videos = createCollection<Video>("np.videos", (raw) => ({
  title: "Nowy filmik",
  subject: "",
  level: "",
  topic: "",
  context: "",
  stage: "storyboard",
  createdAt: 0,
  updatedAt: 0,
  ...raw,
  storyboard: Array.isArray(raw.storyboard) ? raw.storyboard : [],
  scenes: Array.isArray(raw.scenes) ? raw.scenes : [],
}));

export const useVideos = () => videos.useAll();
export const useVideo = (id: string) => videos.useOne(id);
export const updateVideo = videos.update;
export const deleteVideo = videos.remove;

export function createVideo(profile: TeacherProfile): Video {
  const now = Date.now();
  return videos.add({
    id: newId(),
    title: "Nowy filmik",
    subject: profile.subject,
    level: profile.level,
    topic: "",
    context: "",
    stage: "storyboard",
    storyboard: [],
    scenes: [],
    createdAt: now,
    updatedAt: now,
  });
}
