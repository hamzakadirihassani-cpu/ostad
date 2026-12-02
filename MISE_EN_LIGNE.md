# Mise en ligne d'Ostad sur un nom de domaine

État au 2026-12-02. Le site tourne sur Netlify (`oustadia.netlify.app` en production, `test-voix--oustadia.netlify.app` pour les essais).

## 1. Prêt dans le code
- Adresse du site pilotée par `SITE_URL` : liens canoniques, partage (WhatsApp, Facebook : titre, description, image), `robots.txt` et `sitemap.xml` (lus à chaque requête, ils suivent le domaine sans rebuild).
- Pages publiques : accueil, abonnements (prix validés, offre de lancement 590 DH), connexion, confidentialité (mise à jour : IA et voix via Google Gemini), **mentions légales**, **conditions d'utilisation et de vente** (projet à faire valider).
- Page 404 et page d'erreur lisibles (fr/ar) ; formulaires en erreur → message, jamais de fichier téléchargé.
- Redirections construites à partir du domaine demandé (aucune adresse écrite en dur).

## 2. À faire par le propriétaire (dans l'ordre)
1. **Acheter le domaine.** `.ma` chez un bureau d'enregistrement agréé par l'ANRT, ou `.com`. Conseil : prendre aussi la version `www`.
2. **Crédits Netlify.** Les crédits gratuits sont épuisés jusqu'au 21 décembre : la production ne peut pas être mise à jour avant, sauf en ajoutant du crédit (Netlify → Team → Billing).
3. **Brancher le domaine** (Netlify → site *oustadia* → Domain management → *Add a domain*, puis le définir comme domaine principal). Chez le bureau d'enregistrement, soit déléguer les serveurs de noms à Netlify DNS, soit créer :
   - domaine nu (`exemple.ma`) : enregistrement **ALIAS / ANAME** vers `apex-loadbalancer.netlify.com`, ou à défaut **A** vers `75.2.60.5` ;
   - `www` : **CNAME** vers `oustadia.netlify.app`.
   Source : docs.netlify.com, « Configure external DNS for a custom domain ».
4. **HTTPS** : une fois le DNS vérifié, contrôler dans Domain management → HTTPS que le certificat est actif.
5. **Variables Netlify** (Site configuration → Environment variables) :
   - `SITE_URL` = `https://votre-domaine` (obligatoire)
   - `OSTAD_CONTACT_EMAIL`, `OSTAD_LEGAL_OWNER`, `OSTAD_LEGAL_FORM`, `OSTAD_LEGAL_ADDRESS`, `OSTAD_LEGAL_IDS` (RC, ICE, IF), `OSTAD_CNDP` : affichés dans les mentions légales (sinon des crochets « à compléter » s'affichent)
   - `GEMINI_API_KEY` : nouvelle clé (voir 3.), `OSTAD_ADMIN_TOKEN` : facultatif
6. **Adresse e-mail** de contact sur le domaine (ex. contact@…).

## 3. Sécurité — avant l'ouverture
- **Révoquer et remplacer** le jeton Netlify et la clé Gemini : ils ont été communiqués en clair pendant le développement.

## 4. Avant d'encaisser le premier dirham
- **CNDP** : déclaration (ou autorisation) du traitement — données d'enfants (loi 09-08).
- **Juriste** : valider confidentialité, conditions de vente, mentions légales.
- **Gemini payant** (ou autre fournisseur) : l'offre gratuite permet à Google d'utiliser les contenus envoyés ; la page confidentialité l'indique pendant la phase de test.
- **Paiement en ligne** : pas encore branché (boutons « Paiement bientôt disponible »).

## 5. Ce que je fais dès que le domaine est connu
- Redirection permanente `oustadia.netlify.app` → domaine, `SITE_URL` vérifié.
- Publication en production, puis contrôle : HTTPS, robots/sitemap, partage, parcours complet, micro, téléphone (E2E sur le domaine).
