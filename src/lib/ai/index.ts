import { mockProvider } from "./mock";
import type { AIProvider } from "./provider";

export type { AIProvider } from "./provider";

/** Jedno miejsce wyboru dostawcy. W kroku 4 podmienimy tu mock na prawdziwy model. */
export function getProvider(): AIProvider {
  return mockProvider;
}
