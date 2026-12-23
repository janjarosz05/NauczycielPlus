import type { SlideDraft } from "@/lib/types";
import { SlidePreview } from "./SlidePreview";

/** Na telefonie blat jest schowany, a o slajdzie nie wolno decydować w ciemno: mały podgląd nad decyzjami. */
export function PhonePreview({ draft }: { draft: SlideDraft }) {
  return (
    <div className="lg:hidden" data-testid="slide-phone-preview">
      <SlidePreview draft={draft} />
    </div>
  );
}
