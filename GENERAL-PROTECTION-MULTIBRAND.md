# Proteccions generals multimarques (400 V AC trifàsic)

Preselector preliminar, no estudi de curtcircuit, protecció de cables, selectivitat, coordinació de combinacions ni configuració de proteccions.

## API

- `settings(raw)` afegeix `manufacturer`, valor per defecte `Siemens`. Els projectes anteriors conserven el resultat.
- `manufacturers`: Siemens, Schneider Electric. Omron i qualsevol altre valor no suportat retornen un resultat pendent, mai una substitució silenciosa.
- `catalogFiles` segueix sent la llista de Siemens (867 referències; API anterior); `catalogFilesForManufacturer(manufacturer)` dona els fitxers i comptatges del fabricant triat; `schneiderCatalogFiles` conté 233 referències (141 iC60, 74 iID, 18 noves, de les quals 1 no seleccionable). Cada càrrega s'ha de mantenir independent per fabricant.
- `choice(data, config, context)` conserva les claus `breaker`, `breakerAlternatives`, `isolator`, `rcd`, `notes`, `missing`, `complete`, `settings`. Els productes tenen `manufacturer` i `ref` reals; no es transformen les referències.
- MCCB: `breakingCapacity415VacIcuKA`, `poles` numèric (3/4), `neutralProtection` com Siemens. MCB iC60: `breakingCapacityIcnKA`, `poles` cadena (3P/4P). RCCB iID: `poles` numèric 4, `trip` enum `instantaneous`.
- Vario: `ratedA` (Ith aire lliure), `enclosedThermalA` (Ithe), `ac23aCurrentA` (Ie AC-23 a 400 V), `ac23aKW`, `mount=front` (porta), `poles=3P`, `lockable=true`. La selecció comprova els tres calibres i kW. No ofereix neutre addicional ni muntatge al fons no documentat.

## Fonts del fabricant i límits

- iC60N/H, fitxer existent, 3P/4P, corbes B/C, Icn 6/10 kA a 400 V; no s'utilitza l'Icu com si fos Icn. Certificat AENOR publicat per Schneider: https://download.se.com/files?p_Doc_Ref=AENOR-iC60H-iC60N-Radinovo#page=3 i https://download.se.com/files?p_Doc_Ref=C_Licence_AENOR_iC60H_N_Radino#page=4 . Família iC60N/H amb referències espanyoles; no hi ha equivalències suposades per 3P+N o D.
- ComPacT NSX100/160N, unitats completes i TM-D, Icu 50 kA @415 VAC. Tretze referències: C10N3TM040/063/080/100, C16N3TM125/160, C10N4TM040/080/100, C16N4TM125, C10N6TM040/080/100. Exemple de font: https://www.se.com/nl/en/product/C10N3TM100/ ; neutre protegit: https://www.se.com/in/en/product/C10N4TM100/ ; neutre no protegit: https://www.se.com/nl/en/product/C10N6TM100/. No es proposa cap regulació Ir/Ii ni es fa servir un calibre ajustable suposat per compensar Iz.
- TeSys Vario porta i maneta negra bloquejable: VBF3, VBF4, VBF5 i VBF6. Fitxes individuals disponibles a `source.url`. Taula (referència / Ith / Ithe / Ie AC-23 a 400 V / kW AC-23A): VBF3 63/50/41,5/22; VBF4 80/63/57/30; VBF5 125/100/68,5/37; VBF6 175/140/83/45. VVD3 es conserva com a referència de catàleg no seleccionable perquè la fitxa espanyola diu maneta no enclavable i la del Regne Unit diu descatalogat. VVD4 també descatalogat en diversos mercats i sense Vario VVD5/6 verificats. No s'usen NSX NA històrics sense AC-23A documentat ni INS de muntatge directe sense intensitat tèrmica a interior del quadre confirmada. S'ha de comprovar poder condicional i protecció associada.
- iID tipus A, 4P, sis referències existents verificades individualment pel fabricant per confirmar resposta instantània i IΔn, sense crear duplicats: A9R21425/40/63 (30 mA) i A9R24425/40/63 (300 mA). La resta de variants segueixen visibles al catàleg però sense recomanació automàtica perquè no se n'han confirmat tipus exactes de resposta i estat. Tipus B i altres no disponibles en aquesta selecció Schneider. Vegeu `specSource` de cada referència. Cap diferencial sense declaració de disseny, sense neutre o amb variadors compartits; no incorpora protecció contra sobreintensitat i cal validar coordinació.
- Omron: no es disposa de magnetotèrmics/MCCB/RCCB/seccionadors generals compatibles i verificats en aquesta base; els relés i monitors no substitueixen aquestes proteccions.
- Els productes explícitament obsolets/històrics es bloquegen, les noves referències tenen pàgina o fitxa actual del fabricant. Estat comercial/estoc a Espanya i condicions finals d'ús s'han de verificar. No es pressuposen preus ni disponibilitat.

## Proves

`node --test tests/general-protection*.test.js`: 24/24 (18 originals i 6 noves, incloent resultats Siemens intactes; comprovació del selector real, pols/neutre, tensió/poder de tall, lifecycle, AC-23 i RCD compartit amb variadors).
