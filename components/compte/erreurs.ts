// Messages d'erreur Supabase Auth en français
export function erreurFr(e: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!e) return "";
  const code = e.code ?? "";
  const msg = (e.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return "Confirmez d'abord votre adresse : ouvrez le lien reçu par e-mail.";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) return "Un compte existe déjà avec cet e-mail. Connectez-vous.";
  if (code === "weak_password" || msg.includes("password should")) return "Mot de passe trop faible : 8 caractères minimum.";
  if (code === "email_address_invalid" || msg.includes("invalid email") || msg.includes("is invalid")) return "Cette adresse e-mail n'est pas valide.";
  if (code.startsWith("over_") || e.status === 429 || msg.includes("rate limit")) return "Trop de tentatives. Patientez une minute puis réessayez.";
  if (code === "signup_disabled") return "Les inscriptions sont fermées pour le moment.";
  if (code === "provider_disabled" || msg.includes("provider is not enabled")) return "La connexion avec Google n'est pas encore activée.";
  if (msg.includes("fetch") || msg.includes("network")) return "Connexion impossible. Vérifiez votre réseau.";
  return "Une erreur est survenue. Réessayez.";
}
