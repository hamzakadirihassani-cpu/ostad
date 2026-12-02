/**
 * Identité publique du site. À la mise en ligne sur le domaine : définir SITE_URL (ex. https://ostad.ma)
 * dans Netlify → Environment variables, et compléter les informations légales ci-dessous.
 */
export const SITE_URL = (process.env.SITE_URL ?? "https://oustadia.netlify.app").replace(/\/$/, "");

/** Mentions légales : à compléter avant l'ouverture (ce qui est entre crochets s'affiche tel quel). */
export const LEGAL = {
  owner: process.env.OSTAD_LEGAL_OWNER ?? "[Raison sociale ou nom de l'éditeur]",
  form: process.env.OSTAD_LEGAL_FORM ?? "[Forme juridique : SARL, auto-entrepreneur…]",
  address: process.env.OSTAD_LEGAL_ADDRESS ?? "[Adresse du siège]",
  ids: process.env.OSTAD_LEGAL_IDS ?? "[RC, ICE, IF]",
  email: process.env.OSTAD_CONTACT_EMAIL ?? "[adresse e-mail de contact]",
  cndp: process.env.OSTAD_CNDP ?? "[numéro de récépissé ou d'autorisation CNDP]",
  host: "Netlify, Inc. — 101 2nd Street, San Francisco, CA 94105, États-Unis",
};
