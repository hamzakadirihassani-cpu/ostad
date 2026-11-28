"use client";
import { useEffect } from "react";

/**
 * Marque la page « prête » une fois le JavaScript chargé. Avant, les boutons qui en dépendent sont
 * grisés : sur un téléphone lent, un toucher trop tôt était perdu sans rien afficher.
 */
export function ReadyFlag() {
  useEffect(() => { document.body.dataset.ready = "1"; }, []);
  return null;
}
