# V1.22.0 — Accessoris de quadre

L'apartat Quadre elèctric permet declarar grups de relés d'interfície i, a cada
regleta de borns, ponts i marcatge. La preselecció és manual: no s'infereix el
nombre de relés, els potencials dels ponts ni el cablejat. La confirmació
de l'usuari indica revisió preliminar, no certificació.

## Relés de maniobra de 24 V DC

10 models (8 noves referències i 2 Omron existents). Cada referència és el conjunt
complet quan el fabricant l'ofereix amb sòcol; el Siemens és un conjunt integrat.
S'afegeixen a la llista de materials i a la zona de maniobra. El consum nominal
de totes les bobines simultànies es calcula per a la font, sense assumir les
càrregues de contactes ni el consum d'E/S de control. En mode consum total, el
total introduït **ja** les ha d'incloure; en mode desglossat no s'han de duplicar
en files manuals. Verificar tolerància de tensió, corrent d'engegada, temperatura,
reserva, dissipació, protecció de bobina i característiques de càrrega (AC-15,
DC-13, vida útil, corrent mínim i càrrega inductiva); el corrent tèrmic de
contacte no és la intensitat nominal de maniobra per a qualsevol càrrega.
No s'utilitzen com a relés de seguretat. No s'assignen E/S automàticament.

Fonts i cotes per referència: `catalog/panel-accessories.json` i
`catalog/cabinet-aux-dimensions.json`. Famílies:
[Weidmüller TERMSERIES](https://eshop.weidmueller.com/en/trp-24vdc-1co/p/2618000000),
[Phoenix PLC-INTERFACE](https://www.phoenixcontact.com/en-gb/products/relay-module-plc-rpt-24dc21-2900299),
[Siemens 3RQ4](https://sieportal.siemens.com/en-ww/products-services/detail/3RQ4018-2AB00),
[Schneider Harmony RSL](https://www.se.com/es/es/product/RSL1PRBU/),
[Omron G2RV-ST](https://www.ia.omron.com/products/family/3868/specification.html).
No s'assumeix estoc ni preu.

## Ponts i marcatge sobre borns

12 referències de ponts sencers de 2/3/10 pols, amb compatibilitat explícita:
Weidmüller A2C 2.5 i A2C 4 i Phoenix Contact PT 2,5 (gris/blau) i PT 4.
Les etiquetes DEK 5/5 MC NE WS es compten individualment, ZB 5 en tires de
10 índexs; no s'apliquen mínims d'embalatge o compra. Es limiten als borns
expressament enumerats al catàleg. Les quantitats es declaren per regleta:
grups adjacents i disjunts de borns del mateix potencial. No s'accepten més
pols que borns físics, ponts tallats, superposats, encadenats, PE o multilevel.
Altres combinacions queden pendents de verificació. Els ponts i les etiquetes
no ocupen un carril independent; es mantenen a la llista de materials i export.
Confirmar la geometria de muntatge, corrent admissible i aïllament de cada pont,
posició, tipus d'etiquetatge i identificació abans de muntar.

Fonts:
- [Accessoris A2C 2.5](https://eshop.weidmueller.com/en/a2c-2-5/p/1521850000/relations/accessories)
- [Accessoris A2C 4](https://eshop.weidmueller.com/en/a2c-4/p/2051180000/relations/accessories)
- [Marcador DEK](https://eshop.weidmueller.com/en/dek-55-mc-ne-ws/p/1609801044)
- [PT 2,5 grau de pas](https://www.phoenixcontact.com/en-gb/products/feed-through-terminal-block-pt-25-3209510)
- [PT 2,5 BU blau](https://www.phoenixcontact.com/en-gb/products/feed-through-terminal-block-pt-25-bu-3209523)
- [PT 4](https://www.phoenixcontact.com/en-gb/products/feed-through-terminal-block-pt-4-3211757)
- [Tira ZB 5](https://www.phoenixcontact.com/en-gb/products/terminal-marking-zb-5-unbedruckt-1050004)
- [CLIPLINE 2019, taules de marcatge](https://www.phoenixcontact.com/assets/2018/interactive_ed/101_141803/epaper/CAT_3_2019_EN_LoRes.pdf#page=154)

Sense declaració expressa, no s'afegeix cap quantitat. Els projectes existents
conserven la configuració anterior; no s'escriuen dades durant el càlcul.
