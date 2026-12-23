"use client";

import { Fold } from "@/components/Fold";
import { useVideos } from "@/lib/videos/store";
import { useVideosSwitch } from "@/lib/videos/visible";

export function VideosPart() {
  const videos = useVideos();
  const [videosOn, setVideosOn] = useVideosSwitch();
  const hasVideo = videos.length > 0;

  return (
    <section id="filmiki" className="profile-part profile-part-fold" aria-label="Filmiki">
      <Fold title="Filmiki" hint={hasVideo ? "widoczne, bo masz już filmik" : videosOn ? "włączone" : "ukryte"} testId="profile-videos">
        <p className="profile-lead">Krótka animacja ze scenami, zapisywana do MP4. Klasówki i prezentacje działają bez niej.</p>
        <label className="profile-check">
          <input type="checkbox" checked={videosOn || hasVideo} disabled={hasVideo} onChange={(e) => setVideosOn(e.target.checked)} />
          Pokazuj filmiki w menu i na stronie startowej
        </label>
        {hasVideo && <p className="profile-lead">Masz już filmik, więc zostają widoczne, żeby nie zniknął z menu.</p>}
      </Fold>
    </section>
  );
}
