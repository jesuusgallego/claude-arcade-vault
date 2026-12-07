"use client";

import { useEffect } from "react";

/**
 * Añade `.in` a cada `.reveal` de la página cuando entra en el viewport.
 * Los elementos ya visibles al montar se marcan en la primera notificación
 * del observer. No renderiza nada.
 */
export function RevealObserver() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal:not(.in)");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
