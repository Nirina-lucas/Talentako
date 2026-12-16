"use client";
import { useFormStatus } from "react-dom";

// Bouton d'envoi d'un formulaire : tourne pendant l'action
export function BoutonEnvoi({ children, className = "btn btn-accent", confirmer }: { children: React.ReactNode; className?: string; confirmer?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`${className}${pending ? " charge" : ""}`}
      disabled={pending}
      onClick={confirmer ? (e) => { if (!window.confirm(confirmer)) e.preventDefault(); } : undefined}
    >
      {children}
    </button>
  );
}
