import "dotenv/config";
import { closeDatabase } from "../src/lib/db";
import {
  QUICK_DEMO_EMAIL,
  resetQuickDemoTemplate,
} from "../src/services/demo-service";

/**
 * Crée ou réinitialise le compte modèle de démonstration rapide.
 * Les comptes réels ne sont jamais touchés. Rejouable à volonté.
 */
async function main(): Promise<void> {
  try {
    const userId = await resetQuickDemoTemplate();
    console.log("✓ Compte démo rapide prêt (modèle isolé + données fictives).");
    console.log(`  Email technique : ${QUICK_DEMO_EMAIL} (id ${userId})`);
    console.log("  Aucun mot de passe : la connexion passe uniquement par l'API démo.");
  } finally {
    await closeDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("Seed démo impossible :", error instanceof Error ? error.message : error);
  process.exit(1);
});
