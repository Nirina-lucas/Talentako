"use client";
import { useRef, useState } from "react";

// Galerie de la fiche œuvre : grande photo, vignettes (ordinateur) ou points et glissement au doigt (mobile)
export function Galerie({ images, titre }: { images: string[]; titre: string }) {
  const [i, setI] = useState(0);
  const depart = useRef<number | null>(null);
  const n = images.length;
  const aller = (k: number) => setI(((k % n) + n) % n);

  if (n === 0) {
    return <div className="grande vide-photo" role="img" aria-label={titre}><span>Pas encore de photo</span></div>;
  }
  return (
    <div className="galerie-o">
      <div
        className="grande"
        role="img"
        aria-label={titre}
        style={{ backgroundImage: `url("${images[i]}")` }}
        onTouchStart={(e) => { depart.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (depart.current == null) return;
          const dx = e.changedTouches[0].clientX - depart.current;
          if (Math.abs(dx) > 40) aller(i + (dx < 0 ? 1 : -1));
          depart.current = null;
        }}
      >
        {n > 1 ? (
          <div className="points">
            {images.map((_, k) => <i key={k} className={k === i ? "on" : undefined} />)}
          </div>
        ) : null}
      </div>
      {n > 1 ? (
        <div className="vignettes">
          {images.map((src, k) => (
            <button key={src + k} type="button" className={k === i ? "on" : undefined} style={{ backgroundImage: `url("${src}")` }} onClick={() => aller(k)} aria-label={`Photo ${k + 1}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
