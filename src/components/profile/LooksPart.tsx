"use client";

import { Fold } from "@/components/Fold";
import { OwnThemes } from "@/components/looks/OwnThemes";
import { SheetStylePicker } from "@/components/looks/SheetStylePicker";
import { ThemePicker } from "@/components/looks/ThemePicker";
import { ProfilePart } from "@/components/profile/ProfilePart";
import { plural } from "@/lib/pl";
import { usePresentations } from "@/lib/presentations/store";
import { profileOwnThemes } from "@/lib/profile";
import { themeOf, type OwnTheme } from "@/lib/themes";
import type { TeacherProfile } from "@/lib/types";
import { useVideos } from "@/lib/videos/store";
import { useVideosShown } from "@/lib/videos/visible";

interface Props {
  p: TeacherProfile;
  update: (patch: Partial<TeacherProfile>) => void;
  onStoreThemes: (list: OwnTheme[], removed?: string) => void;
}

export function LooksPart({ p, update, onStoreThemes }: Props) {
  const presentations = usePresentations();
  const videos = useVideos();
  const videosShown = useVideosShown();
  const own = profileOwnThemes(p);
  const usage = (id: string) => presentations.filter((x) => x.theme === id).length + videos.filter((x) => x.theme === id).length;
  const count = p.ownThemes.length;

  return (
    <ProfilePart
      id="wyglad"
      title="Jak wyglądają Twoje materiały"
      lead="Tak będą wyglądać nowe materiały. Przy każdym możesz potem wybrać inaczej."
      testId="looks"
    >
      <ThemePicker
        label={videosShown ? "Motyw prezentacji i filmików" : "Motyw prezentacji"}
        value={p.theme}
        own={own}
        onChange={(theme) => update({ theme })}
      />
      <Fold
        title="Własne motywy"
        hint={count > 0 ? `${count} ${plural(count, "motyw", "motywy", "motywów")}` : "z kolorów szkoły albo przedmiotu"}
        testId="own-themes-fold"
      >
        <OwnThemes themes={p.ownThemes} startFrom={themeOf(p.theme, own)} defaultId={p.theme} usage={usage} onStore={onStoreThemes} />
      </Fold>
      <SheetStylePicker label="Styl wydruku klasówek" value={p.sheetStyle} onChange={(sheetStyle) => update({ sheetStyle })} />
    </ProfilePart>
  );
}
