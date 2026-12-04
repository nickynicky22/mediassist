import { describe, expect, it } from "vitest";
import {
  confirmationError,
  emailError,
  hasErrors,
  newPasswordError,
  requiredError,
  usernameError,
} from "./validation";

describe("emailError", () => {
  it("refuse un champ vide", () => {
    expect(emailError("")).toBe("Indiquez votre adresse email.");
  });

  it("refuse une adresse sans domaine", () => {
    expect(emailError("awa@")).toBe("Cette adresse email n'est pas valide.");
  });

  it("refuse une adresse trop longue", () => {
    const long = `${"a".repeat(186)}@x.io`;
    expect(emailError(long)).toBe("190 caractères maximum.");
  });

  it("accepte une adresse plausible, espaces compris", () => {
    expect(emailError("  awa.diallo@example.ci  ")).toBeNull();
  });
});

describe("usernameError", () => {
  it("exige deux caractères", () => {
    expect(usernameError(" A ")).toBe("2 caractères minimum.");
  });

  it("borne à 60 caractères", () => {
    expect(usernameError("a".repeat(61))).toBe("60 caractères maximum.");
  });
});

describe("newPasswordError", () => {
  it("exige douze caractères", () => {
    expect(newPasswordError("Court2026!")).toBe("12 caractères minimum.");
  });

  it("accepte un mot de passe long", () => {
    expect(newPasswordError("Capture2026!Medi")).toBeNull();
  });
});

describe("confirmationError", () => {
  it("signale une confirmation absente", () => {
    expect(confirmationError("abcdefghijkl", "")).toBe("Répétez le mot de passe.");
  });

  it("signale une différence", () => {
    expect(confirmationError("abcdefghijkl", "abcdefghijkm")).toBe(
      "Les deux mots de passe ne correspondent pas.",
    );
  });
});

describe("hasErrors", () => {
  it("ignore les entrées vides ou nulles", () => {
    expect(hasErrors({ email: null, username: undefined, password: "" })).toBe(false);
  });

  it("détecte une erreur", () => {
    expect(hasErrors({ email: "Indiquez votre adresse email." })).toBe(true);
  });
});

describe("requiredError", () => {
  it("accepte un message personnalisé", () => {
    expect(requiredError("", "Champ requis.")).toBe("Champ requis.");
  });

  it("ne signale rien quand une valeur est présente", () => {
    expect(requiredError("oui")).toBeNull();
  });
});
