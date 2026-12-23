import type { ReactNode } from "react";

/** Część profilu: nagłówek, najwyżej jedno zdanie i pola. `id` jest kotwicą dla spisu po lewej. */
export function ProfilePart({
  id,
  title,
  lead,
  testId,
  children,
}: {
  id: string;
  title: string;
  lead?: ReactNode;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="profile-part" aria-labelledby={`${id}-heading`} data-testid={testId}>
      <h2 id={`${id}-heading`}>{title}</h2>
      {lead && <p className="profile-lead">{lead}</p>}
      {children}
    </section>
  );
}
