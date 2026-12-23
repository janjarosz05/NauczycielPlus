/** Krok, do którego jeszcze daleko: mówi, co zrobić najpierw, i tam prowadzi. */
export function NotReady({ text, action, go, onGo }: { text: string; action: string; go?: boolean; onGo: () => void }) {
  return (
    <div className="space-y-3">
      <p className="text-[1.1rem] font-semibold">{text}</p>
      <button type="button" className={go ? "btn-go w-full" : "btn"} onClick={onGo}>
        {action}
      </button>
    </div>
  );
}
