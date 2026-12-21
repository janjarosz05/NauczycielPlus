"use client";

import { createCollection, newId } from "../collection";
import type { SceneProposal, StoryboardItem, TeacherProfile, Video } from "../types";

/** Starsze sceny nie mają `forItem`: uzupełnia go z punktu scenariusza o tym samym id. */
function withForItem(scene: SceneProposal, storyboard: StoryboardItem[]): SceneProposal {
  if (scene.forItem) return scene;
  const item = storyboard.find((o) => o.id === scene.itemId);
  return item ? { ...scene, forItem: { kind: item.kind, title: item.title, goal: item.goal } } : scene;
}

const videos = createCollection<Video>("np.videos", (raw) => {
  const storyboard = Array.isArray(raw.storyboard) ? raw.storyboard : [];
  return {
    title: "Nowy filmik",
    subject: "",
    level: "",
    topic: "",
    context: "",
    stage: "storyboard",
    createdAt: 0,
    updatedAt: 0,
    ...raw,
    storyboard,
    scenes: Array.isArray(raw.scenes) ? raw.scenes.map((s) => withForItem(s, storyboard)) : [],
  };
});

export const useVideos = () => videos.useAll();
export const useVideo = (id: string) => videos.useOne(id);
export const updateVideo = videos.update;
export const deleteVideo = videos.remove;
export const copyVideo = videos.copy;
/** Zapisuje gotowy filmik, np. złożony z prezentacji (fromPresentation.ts). */
export const addVideo = videos.add;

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
