# V1.12.0 — Selector de xarxa i switches industrials

Catàleg: 19 referències noves de 24 V DC, en armari, RJ45, sense PoE: Siemens (11 SCALANCE XB/XC), Schneider (7 Modicon Networking) i Omron (W4S1-05D). Fonts i fitxes exactes a cada registre.

- Mode projecte: 1 connexió de la CPU amb Ethernet verificada, variadors amb xarxa (PROFINET / EtherNet/IP, no arribades directes o variadors cablejats), HMI Ethernet seleccionades per quantitat, altres dispositius físics PN/EIP declarats al PLC, equips addicionals i uplinks RJ45. Cal confirmar que cadascun és un dispositiu físic diferent a la mateixa estrella: les connexions lògiques no són necessàriament ports. Un switch configurat com a dispositiu PN IO podria necessitar un recurs de comunicació del PLC addicional, no un port propi.
- Mode manual: nombre total d'equips RJ45 d'una xarxa, perfil explícit i uplinks. Permet dimensionar una xarxa separada sense assumir una CPU candidata.
- Reserva = màxim (ports lliures mínims, percentatge dels ports ocupats arrodonit cap amunt). Preselecció d'un únic switch. Els ports de fibra i consola no es compten; en Siemens combo s'usa només el costat RJ45; no hi ha conversió de SFP a coure. Si es demana Gigabit, només es compten ports RJ45 10/100/1000.
- Perfil automàtic: PROFINET RT A/B, EtherNet/IP amb IGMP i perfil industrial documentats, o Ethernet TCP/IP. PROFINET gestionable exigeix classe B/diagnòstic. Mode EtherNet/IP unicast explícit admet W4S1-05D (té QoS però no IGMP); no és un junction EtherCAT. No presumeix que qualsevol switch Ethernet estàndard sigui apte per a totes les xarxes industrials. IRT, EtherCAT, redundància, PoE, fibra i combinacions PN/EIP no dimensionades.
- Consum a la font 24 V: dades del manual a 24 V o valors de màxim de fitxa, consum de catàleg en W / 24 arrodonit a mA quan correspongui; no inclou mòduls SFP, PoE, pics o càrregues transitòries. En pressupost de càrregues es compta el candidat una vegada; la fila manual Switches i comunicacions no es duplica. Un switch pendent deixa el consum pendent. Llista de material/CSV actualitzats sense duplicats quan es canvia la selecció.
- Els resultats no validen amplada de banda, multicast, firmware, cicles, latència, seguretat, muntatge, protecció o configuració.

Fonts primàries verificades 27-12-2026:

1. Siemens XB-000, manual 01/2025 A2B00077300-12: https://cache.industry.siemens.com/dl/files/069/109978069/att_1310407/v1/BA_SCALANCE-XB-000_78_es-ES.pdf?download=true ; fitxes exactes Siemens accessibles també des de distribuïdors que allotgen el PDF Siemens. Els màxims especificats als PDF per MLFB prevalen sobre el consum típic menor del manual.
2. Siemens XC-200, manual 01/2025 C79000-G8976-C442-15: https://cache.industry.siemens.com/dl/files/116/109978116/att_1310485/v1/BA_SCALANCE-XC-200_76_en-US.pdf ; https://sieportal.siemens.com/en-gb/products-services/10364533
3. Schneider Modicon Networking DIA6ED2140903EN: https://download.se.com/files?p_Doc_Ref=DIA6ED2140903EN&p_File_name=DIA6ED2140903EN.pdf ; taules d'MCSESU i MCSESM.
4. Omron W4S1-05D: https://www.ia.omron.com/products/family/3829/specification.html

Exemple de prova fictici, no instal·lació real: 1 CPU Siemens + tres G120C PN + una Weintek + un uplink = 6 RJ45 i reserva del 20% (2): SCALANCE XB008 6GK5008-0BA10-1AB2, 8 RJ45, 120 mA màxim segons fitxa.
