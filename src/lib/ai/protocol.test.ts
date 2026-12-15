import { describe, expect, it } from "vitest";
import { profileForMaterial, toAiProfile } from "./protocol";

const PROFILE = { subject: "historia", level: "liceum, klasa 2", style: "przystepny" as const, taskTypes: [], notes: "" };

describe("profileForMaterial", () => {
  it("przedmiot i klasa z materiału wygrywają z profilem (nauczyciel kilku przedmiotów)", () => {
    const p = profileForMaterial(PROFILE, { subject: "WOS", level: "liceum, klasa 3" });
    expect(p.subject).toBe("WOS");
    expect(p.level).toBe("liceum, klasa 3");
    expect(toAiProfile(p)).toEqual({ ...PROFILE, subject: "WOS", level: "liceum, klasa 3" });
  });

  it("puste albo same spacje w materiale zostawiają wartość z profilu", () => {
    expect(profileForMaterial(PROFILE, { subject: "  ", level: "" })).toEqual(PROFILE);
    expect(profileForMaterial(PROFILE, {})).toEqual(PROFILE);
  });

  it("nie zmienia profilu, z którego korzysta", () => {
    profileForMaterial(PROFILE, { subject: "przedsiębiorczość" });
    expect(PROFILE.subject).toBe("historia");
  });
});
