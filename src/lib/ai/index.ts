import type { AIProvider } from "./provider";
import { autoProvider } from "./status";

export type { AIProvider } from "./provider";

/**
 * Jedno miejsce wyboru dostawcy. Prawdziwe AI (OpenAI przez trasę /api/ai), gdy serwer je ma
 * i kod dostępu z Profilu się zgadza; w każdym innym razie udawane AI (tryb próbny).
 */
export function getProvider(): AIProvider {
  return autoProvider;
}
