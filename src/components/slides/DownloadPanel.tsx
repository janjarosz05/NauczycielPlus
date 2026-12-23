"use client";

import { useRouter } from "next/navigation";
import { Fold } from "@/components/Fold";
import { ThemePicker } from "@/components/looks/ThemePicker";
import { newId } from "@/lib/collection";
import { plural } from "@/lib/pl";
import * as ops from "@/lib/presentations/ops";
import type { Theme } from "@/lib/themes";
import type { Presentation } from "@/lib/types";
import { videoFromPresentation } from "@/lib/videos/fromPresentation";
import { addVideo } from "@/lib/videos/store";
import { NotReady } from "./NotReady";
import type { useDownload } from "./useDownload";
import type { Up } from "./useSlideRequests";

interface Props {
  p: Presentation;
  up: Up;
  theme: Theme;
  own: readonly Theme[];
  download: ReturnType<typeof useDownload>;
  onSlidesStep: () => void;
}

/** Krok 3: co trafi do pliku, pobranie, wygląd i filmik z tych samych slajdów. */
export function DownloadPanel({ p, up, theme, own, download, onSlidesStep }: Props) {
  const router = useRouter();
  const s = ops.summary(p);
  const left = s.pending + s.missing;
  const ownLooks = ops.deck(p).some(({ slide }) => {
    const { looks, extras } = slide.draft;
    return !!extras?.length || Object.keys(looks ?? {}).length > 0;
  });

  function makeVideo() {
    // Filmik jest osobnym materiałem: poprawki w nim nie zmieniają prezentacji i odwrotnie.
    const video = addVideo(videoFromPresentation({ ...p, theme: theme.id }, newId, Date.now()));
    router.push(`/filmiki/${video.id}`);
  }

  return (
    <div className="space-y-4">
      {s.kept === 0 ? (
        <NotReady go text="Najpierw zaakceptuj choć jeden slajd." action="Przejdź do slajdów" onGo={onSlidesStep} />
      ) : (
        <>
          <p className="text-[1.1rem]">
            Do pliku trafi slajd tytułowy i {s.kept}{" "}
            {plural(s.kept, "zaakceptowany slajd", "zaakceptowane slajdy", "zaakceptowanych slajdów")}, z notatkami dla Ciebie.
          </p>
          {left > 0 && (
            <p className="font-semibold text-warn">
              {left} {plural(left, "slajd bez decyzji nie trafi", "slajdy bez decyzji nie trafią", "slajdów bez decyzji nie trafi")} do pliku.
            </p>
          )}
          <button type="button" className="btn-go w-full" disabled={download.running} onClick={download.run}>
            {download.running ? "Tworzę plik…" : "Pobierz PowerPoint (PPTX)"}
          </button>
        </>
      )}
      {download.error && (
        <p className="text-danger" role="alert">
          {download.error}
        </p>
      )}

      <div>
        <Fold title="Wygląd prezentacji" hint={`w motywie „${theme.name}”`} testId="settings-look">
          <div className="deck-looks">
            <ThemePicker
              label="Motyw"
              value={theme.id}
              own={own}
              onChange={(id) => up((x) => ({ ...x, theme: id }))}
              note="Treść slajdów zostaje ta sama. Własne motywy ułożysz w profilu."
            />
          </div>
        </Fold>
        <Fold title="Filmik z tych slajdów" hint="te same slajdy w ruchu" testId="deck-video">
          <p>
            Daty i etapy pojawiają się po kolei, a przy pytaniu jest czas do namysłu. Filmik składa aplikacja, bez AI. Najpierw go
            obejrzysz, a potem zapiszesz jako plik wideo (na razie bez dźwięku).
            {ownLooks && " Własne ramki, strzałki i kolory z edytora slajdu zostają w prezentacji, do filmiku nie przechodzą."}
          </p>
          <button type="button" className="btn" disabled={s.kept === 0} onClick={makeVideo}>
            Zrób filmik z tej prezentacji
          </button>
        </Fold>
      </div>
    </div>
  );
}
