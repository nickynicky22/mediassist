import { render, screen } from "@testing-library/react";
import * as axe from "axe-core";
import { describe, expect, it } from "vitest";
import { UrgencyNotice } from "./UrgencyNotice";

describe("UrgencyNotice", () => {
  it("ne rend rien pour une question sans urgence", () => {
    const { container } = render(<UrgencyNotice urgency="none" />);
    expect(container.innerHTML).toBe("");
  });

  it("annonce une urgence vitale comme une alerte avec les numéros", () => {
    render(<UrgencyNotice urgency="emergency" numbers={["185", "112"]} />);

    expect(screen.getByRole("alert")).not.toBeNull();
    expect(screen.getByText("185")).not.toBeNull();
  });

  it("utilise un statut, pas une alerte, pour une consultation", () => {
    render(<UrgencyNotice urgency="consultation" />);
    expect(screen.getByRole("status")).not.toBeNull();
  });

  it("ne présente aucune violation d'accessibilité détectable", async () => {
    const { container } = render(<UrgencyNotice urgency="urgent" numbers={["185"]} />);

    const results = await axe.run(container, {
      rules: {
        // Le contraste réel dépend du CSS compilé, absent de jsdom.
        "color-contrast": { enabled: false },
      },
    });

    expect(results.violations).toEqual([]);
  });
});
