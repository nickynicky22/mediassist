import { answerFromCorpus, corpusTopics } from "../src/lib/local-knowledge";
import { BLOCKED_PATTERNS, guardLocalAnswer } from "../src/lib/safety-guard";

const POSOLOGY = BLOCKED_PATTERNS.find(([flag]) => flag === "posology")?.[1];

function hasPosology(text: string): boolean {
  return POSOLOGY ? POSOLOGY.test(text) : false;
}

describe("réponse locale fondée sur le corpus", () => {
  it("répond à une question générale sur le paludisme avec la fiche d'OMS", () => {
    const result = answerFromCorpus("Qu'est-ce que le paludisme ?");

    expect(result).not.toBeNull();
    expect(result?.answer.summary.toLowerCase()).toContain("paludisme");
    expect(result?.answer.sections.length).toBeGreaterThan(0);
    expect(result?.answer.sections.map((section) => section.content).join(" ")).toMatch(
      /moustique|Plasmodium/,
    );
    expect(result?.citations).toEqual([{ sourceId: "1", label: "S1" }]);
  });

  it("choisit la fiche la plus proche de la question posée", () => {
    const symptoms = answerFromCorpus("Quels sont les symptômes du paludisme ?");
    expect(symptoms?.answer.summary).toContain("symptômes");

    const prevention = answerFromCorpus("Comment prévenir le paludisme ?");
    expect(prevention?.answer.summary).toContain("prévention");

    const treatment = answerFromCorpus("Comment traite-t-on le paludisme ?");
    expect(treatment?.answer.summary).toContain("diagnostic");
  });

  it("ne répond pas quand aucune fiche ne correspond", () => {
    expect(answerFromCorpus("Quelle est la capitale du Japon ?")).toBeNull();
    expect(answerFromCorpus("")).toBeNull();
  });

  it("expose les sujets couverts par le corpus", () => {
    const topics = corpusTopics();
    expect(topics).toContain("Paludisme");
    expect(topics.length).toBeGreaterThan(1);
  });
});

describe("garde-fou anti-posologie du chemin local", () => {
  it("retire toute section contenant une posologie", () => {
    const guarded = guardLocalAnswer({
      summary: "Diarrhée : réhydratation",
      sections: [
        {
          title: "Réhydrater",
          content: "Donnez souvent à boire une solution de réhydratation orale.",
        },
        {
          title: "Zinc",
          content: "L'OMS recommande 20 mg de zinc par jour pendant 10 à 14 jours.",
        },
      ],
    });

    expect(guarded.answer).not.toBeNull();
    expect(guarded.answer?.sections).toHaveLength(1);
    expect(guarded.answer?.sections[0]?.title).toBe("Réhydrater");
    expect(guarded.flags).toContain("posology");
    const output = JSON.stringify(guarded.answer);
    expect(output).not.toContain("20 mg");
    expect(hasPosology(output)).toBe(false);
  });

  it("refuse la réponse entière quand tout le contenu est bloqué", () => {
    const guarded = guardLocalAnswer({
      summary: "Traitement",
      sections: [{ title: "Dose", content: "Prenez 500 mg de paracétamol toutes les 6 heures." }],
    });

    expect(guarded.answer).toBeNull();
    expect(guarded.flags).toEqual(expect.arrayContaining(["posology", "output_blocked"]));
  });

  it("ne laisse jamais passer de posologie depuis le corpus, quelle que soit la fiche", () => {
    const questions = [
      "Qu'est-ce que le paludisme ?",
      "Comment prévenir le paludisme ?",
      "Que recommande l'OMS contre la diarrhée avec du zinc ?",
      "Quels sont les signes de la tuberculose ?",
      "Comment se transmet la dengue ?",
      "Qu'est-ce que l'anémie ?",
    ];

    for (const question of questions) {
      const result = answerFromCorpus(question);
      if (!result) continue;
      const output = JSON.stringify(result.answer);
      expect(hasPosology(output)).toBe(false);
    }
  });
});
