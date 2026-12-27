# V1.11.0 — Selector de seguretat de màquina

Preselecció de maquinari; no verifica ni determina PLr/SIL, no valida una funció, no genera esquemes o paràmetres i no afirma conformitat normativa. Els requisits són declarats a partir d'una avaluació de riscos. No comptem els canals de PLC normal com a seguretat i no assumim agrupació de dispositius.

- Relés: deu referències de 24 V DC amb sortida de seguretat NO instantània i rearme manual/EDM: Siemens 3SK1111/1121 amb relés, Schneider XPSUAF/AK i Omron G9SE-201/401. Dues entrades NC o parell OSSD PNP de sensor tipus 4 quan correspongui; exactitud de sensor, polsos, sincronisme, circuit, rearme, diagnòstic i càrrega pendents. Una fila representa funcions independents idèntiques, no una cadena d'emergències. No s'inclouen sortides retardades, components d'expansió o relés auxiliars com a substitutes.
- Controladors configurables: Siemens 3SK2 (10/20 F-DI i 2/4 F-DQ de doble canal), Schneider Modicon MCM XPSMCMCP0802 (8 F-DI i 2 parells OSSD), Omron G9SP (10/20 F-DI físics i 4/8/16 canals F-DQ PNP físics, segons model). La unitat de sortida és explícita i no convertim entre arquitectures. No pressuposem ampliacions ni agrupació; cada unitat base és un candidat, no un sistema.
- PLC F: famílies Siemens S7-1200 G2 i S7-1500, CPU F documentades com a alternatives no afegides a materials. En G2, cota inferior de SM 1226 F-DI 4x / F-DQ 2x; quatre F-DI físics corresponen a màxim dos parells 1oo2. No es compten les dues DI normals integrades. No s'optimitzen conjuntament E/S normals i F, slot, bus, llicències, comunicació o temps; el selector PLC estàndard queda pendent i no s'afegeix una CPU equivocada.
- Fonts: el consum complet de 24 V de seguretat es declara a l'apartat de seguretat; si falta no es tanca el pressupost. La fila Relés i seguretat anterior no es duplica. Mode total continua sent declaració de totes les càrregues.
- La llista de materials/CSV conté només candidats del mode relé/controlador i sempre s'identifica com a parcial; falta comprovar sensors, contactors, STO, accessoris, connexions, programari i el sistema efectiu.

Fonts primàries (consultades 27-12-2026):

- Siemens SIRIUS: https://sieportal.siemens.com/en-eg/products-services/10143262 i https://sieportal.siemens.com/en-tw/products-services/10121742?tree=CatalogTree
- Schneider XPSUAF: https://www.se.com/es/es/download/document/EIO0000003469/ ; XPSUAK: https://www.se.com/es/es/download/document/EIO0000003480/
- Schneider MCM catàleg: https://download.se.com/files?p_Doc_Ref=DIA3ED2140901EN&p_File_name=Modicon+MCM+Modular+Safety+Controller+Catalog.pdf#page=20
- Omron G9SE: https://industrial.omron.eu/en/products/g9se ; instruccions: https://files.omron.eu/downloads/latest/manual/en/4022078-4_g9se_instruction_instruction_manual_en.pdf?v=2
- Omron G9SP: https://industrial.omron.eu/en/products/g9sp-n
- Siemens F-SM G2: https://docs.tia.siemens.cloud/r/fail_safe_modules_manual_collection_enus_21/device-specific-information/s7-1200-fail-safe-modules/s7-1200-g2-f-io/sm-1226-f-di-4x/f-dq-2x-2a-ppm/di-2x-24vdc/properties

Aquestes dades no substitueixen manuals exactes, l'avaluació i la validació professional del projecte.
