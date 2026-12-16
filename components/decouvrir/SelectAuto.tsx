"use client";

// Liste déroulante de filtre : le formulaire repart dès qu'on change la valeur
export function SelectAuto({ name, defaut, options, libelle }: { name: string; defaut: string; options: { valeur: string; label: string }[]; libelle: string }) {
  return (
    <select name={name} defaultValue={defaut} aria-label={libelle} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {options.map((o) => <option key={o.valeur} value={o.valeur}>{o.label}</option>)}
    </select>
  );
}
