[English](README.md) | **Français**

# edits-mcp-bridge

Un petit pont Node.js stdio vers HTTP (un proxy MCP) qui permet à Claude Code d'utiliser le serveur MCP local intégré à Edits by Instagram, l'appli de montage vidéo de Meta pour Mac, et qui corrige l'erreur « tools fetch failed ».

## Le problème

L'appli de bureau Edits (version 455 quand je l'ai testée) embarque un serveur MCP local (Model Context Protocol, le standard qui permet à une IA d'utiliser les outils d'une appli) sur `http://127.0.0.1:19501/mcp`. Un jeton le protège, et on l'active dans Réglages > Automation > Enable Automation Server.

Branché directement dans Claude Code 2.1.277 (`claude mcp add --transport http …`), il répond `Connected · tools fetch failed`. Edits répond avec `resultType: "complete"`, un format de réponse MCP plus récent, mais sans les champs de cache `ttlMs` et `cacheScope` que Claude Code exige alors. Du coup `tools/list` est refusé et aucun outil n'apparaît.

## Ce que fait le pont

`pont.mjs` (« pont » en français, d'où le nom du fichier) tient en un seul fichier, Node seul, sans dépendance. Il se place entre Claude Code (stdio) et Edits (HTTP) et fait deux choses :

- **Il retire `resultType`** de chaque réponse, ce qui suffit pour que Claude Code accepte la liste d'outils.
- **Il envoie `notifications/tools/list_changed`** après un outil de navigation (`newProject`, `openProject`, `closeProject`, `importMcomp`, `duplicateProject`, `duplicateViaMcomp`, `deleteProject`). La liste d'outils suit l'écran : 32 outils sur l'accueil, 274 une fois un projet ouvert (schéma `2026.10.19-1`).

Tout le reste passe sans être touché.

## Prérequis

- Un Mac avec l'appli Edits installée, connectée à votre compte Instagram, avec le serveur Automation activé.
- Node.js 18 ou plus récent.
- Claude Code.

## Installation

1. Ouvrez Edits, allez dans Réglages > Automation, activez le serveur Automation et copiez le jeton.
2. Téléchargez `pont.mjs` où vous voulez sur votre Mac.
3. Enregistrez-le en passant le jeton dans une variable d'environnement (remplacez le chemin et le jeton) :

```bash
claude mcp add --scope user -e EDITS_MCP_TOKEN=your-token edits -- node /path/to/pont.mjs
```

4. Vérifiez : `claude mcp get edits` doit afficher `Connected`. Les outils apparaissent à la session suivante.

Si vous régénérez le jeton dans Edits, enregistrez de nouveau le pont avec le nouveau.

## Configuration

| Variable | Obligatoire | Rôle |
|---|---|---|
| `EDITS_MCP_TOKEN` | oui | Le jeton affiché dans Edits > Réglages > Automation. Jamais écrit dans le code. |
| `EDITS_MCP_URL` | non | L'adresse du serveur d'Edits. Par défaut `http://127.0.0.1:19501/mcp`. |

Le pont lit d'abord l'environnement. Si le jeton manque, il cherche aussi un fichier `.env` à côté de `pont.mjs`, puis dans le dossier courant (un `.env.example` est fourni). Une variable déjà définie n'est jamais écrasée. Gardez le `.env` hors du gestionnaire de versions.

## Ce que ça vous donne

Une fois connecté, Claude peut piloter Edits : couper et recadrer des plans, repérer silences et changements de plan, transcrire, poser des sous-titres automatiques, appliquer filtres, transitions et courbes de vitesse, placer du texte, fabriquer une planche contact pour vérifier l'image, et exporter. Edits a des centaines d'outils, et la liste est bien plus longue avec un projet ouvert que sur l'accueil.

## Les limites que j'ai rencontrées

Mon verdict après plusieurs vrais reels : **Edits par MCP est bon pour analyser et dégrossir un montage, pas pour une identité graphique précise.**

Ce qui marche bien :

- repérer les silences, les changements de plan et les battements ;
- transcrire au mot ;
- poser des sous-titres automatiques ;
- dérusher par coupes multiples en une fois ;
- faire des planches contact ;
- recadrer automatiquement en 9:16 ;
- les transitions, filtres et courbes de vitesse, bons au rendu.

Ce qui gêne :

- un projet qui utilise une police importée ne s'exporte pas en `.mcomp` ;
- un texte ne mélange pas deux polices, et la pastille surligne toute la ligne, pas un mot ;
- `addMusicTrack` répond « ajouté » mais ne pose rien ;
- il n'y a pas d'échange XML avec Premiere Pro ;
- le bac à sable ne lit que `~/Movies` : copiez-y d'abord vos rushs.

Donc pour un reel rapide aux styles natifs d'Instagram, ou un montage que vous reprendrez à la main, Edits convient. Pour un rendu précis et des règles de montage vérifiées par le code, j'utilise autre chose.

## Dépannage

- **`Edits unreachable` à chaque appel** : Edits est fermé, ou le serveur Automation est coupé.
- **`Edits HTTP 401`** : le jeton est faux ou a été régénéré.
- **`EDITS_MCP_TOKEN is not set`** : la variable n'est pas arrivée jusqu'au pont. Passez-la avec `-e`, ou mettez-la dans un `.env`.

## Avertissement

Cet outil n'est pas officiel. Il n'est ni affilié à Meta ou Instagram, ni approuvé, ni soutenu par eux. « Edits » et « Instagram » appartiennent à leurs propriétaires. Je l'ai testé sur macOS avec l'appli Edits version 455 et Claude Code 2.1.277 en novembre 2026 ; une mise à jour de l'un ou de l'autre peut changer ce qu'il faut.

## Licence

MIT, voir [LICENSE](LICENSE).
