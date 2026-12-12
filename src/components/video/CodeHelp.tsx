import { COMMON_HELP, SCENE_KIND_LIST, SCENE_KINDS, type SceneKind } from "@/lib/animation/scene";

/** Ściąga języka scen: polecenia dla bieżącego rodzaju sceny i polecenia wspólne. */
export function CodeHelp({ kind }: { kind?: SceneKind }) {
  const info = kind ? SCENE_KINDS[kind] : undefined;
  const rows = [...(info?.help ?? []), ...COMMON_HELP];
  return (
    <details className="rounded-md border border-border bg-background p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Ściąga: język scen{info ? ` (${info.label.toLowerCase()})` : ""}
      </summary>
      <table className="mt-2 w-full text-left text-xs">
        <tbody>
          {rows.map(([code, what]) => (
            <tr key={code} className="border-t border-border align-top">
              <td className="whitespace-nowrap py-1 pr-3 font-mono">{code}</td>
              <td className="py-1 text-muted">{what}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">
        Rodzaje scen:{" "}
        {SCENE_KIND_LIST.map((k) => (
          <span key={k.kind} className="mr-2 inline-block">
            <span className="font-mono">{k.code}</span> ({k.label.toLowerCase()})
          </span>
        ))}
      </p>
    </details>
  );
}
