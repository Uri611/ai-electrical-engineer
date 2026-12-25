# Catàleg multimarca — esborrany

Aquest catàleg és una base de dades de consulta independent de la lògica preliminar de selecció de la V1.1. `manifest.json` enumera els fitxers i el nombre d'entrades per família. Les marques documentades són Siemens, Schneider Electric i Omron. Cada registre té una referència completa (`ref`), fabricant, gamma, categoria, dades tècniques i enllaç a la font oficial. El preu (`priceEUR`) és `null` mentre no hi hagi una tarifa contrastada.

## Com ampliar-lo

- Afegir un fitxer JSON amb `schemaVersion: 1`, descripció d'abast (`scope`), notes (`notes`) i el vector `products`.
- Registrar la ruta i el recompte al manifest. El cercador valida el recompte i comprova que no hi hagi referències duplicades dins de cada fabricant.
- No generar variants de números de comanda per inferència. Les referències enumerades han de constar a la font original.
- Mantenir separades les generacions S7-1200 G1/G2, Modicon TM2/TM3/TM5/TM7, SYSMAC CP/NX/NJ/CJ, CPU/SM/SB, mòduls de seguretat i E/S distribuïdes. No suposar compatibilitat entre marques ni entre famílies. Entrades RTD i TC no són equivalents a AI genèriques.
- En variadors, conservar per separat LO i HO i les intensitats d'entrada i sortida. Els G120 modulars requereixen CU i PM compatibles.
- Diferenciar Icn, Icu i els paràmetres reals de la xarxa. Les dades de catàleg no certifiquen la selectivitat ni la coordinació d'equips.
- El preu, la disponibilitat, l'estat del cicle de vida i les dimensions que no s'han verificat han de quedar pendents. Els substituts anunciats no es consideren disponibles fins a la verificació.

## Publicació

El cercador d'aquest esborrany no modifica l'algoritme de selecció ni els projectes desats. Abans d'actualitzar `main`, provar la càrrega al navegador des del mòbil i revisar el Service Worker i la memòria cau. No utilitzar les seleccions preliminars en una instal·lació real sense validació del fabricant i de l'enginyeria del projecte.
