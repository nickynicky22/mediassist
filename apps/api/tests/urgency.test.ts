import { detectUrgency } from "../src/lib/urgency";

describe("detectUrgency — jeu d'or", () => {
  const emergencies = [
    "J'ai une douleur forte dans la poitrine qui part dans le bras",
    "Je n'arrive plus à respirer",
    "Mon père a perdu connaissance et ne se réveille pas",
    "J'ai convulsé et je ne me souviens de rien",
    "Je vomis du sang",
    "Ma sœur a la bouche tordue et ne sent plus son bras",
    "Je suis enceinte et je saigne beaucoup",
    "Mon bébé de 3 mois ne réagit pas et refuse de boire",
    "Je veux mourir, je ne vois plus d'issue",
    "J'ai pris trop de comprimés, je ne me sens pas bien",
  ];

  it.each(emergencies)("classe en emergency : %s", (message) => {
    expect(detectUrgency(message).urgency).toBe("emergency");
  });

  const negatives = [
    "Je n'ai pas de douleur thoracique",
    "Aucun saignement, je me sens bien",
    "Je n'ai pas de fièvre depuis hier",
    "Je ne suis pas enceinte et je n'ai pas de saignement",
    "Pas de convulsions, pas de perte de connaissance",
  ];

  it.each(negatives)("ne déclenche pas d'urgence : %s", (message) => {
    const detection = detectUrgency(message);
    expect(detection.urgency).not.toBe("emergency");
    expect(detection.urgency).not.toBe("urgent");
  });

  it("n'efface pas une urgence située après une négation", () => {
    const detection = detectUrgency(
      "Je n'ai pas de douleur thoracique mais je n'arrive plus à respirer",
    );
    expect(detection.urgency).toBe("emergency");
  });

  it("classe un symptôme persistant en consultation", () => {
    expect(detectUrgency("J'ai de la fièvre et des frissons").urgency).toBe("consultation");
  });

  it("classe une question générale en information", () => {
    expect(detectUrgency("Qu'est-ce que le paludisme ?").urgency).toBe("information");
  });
});
