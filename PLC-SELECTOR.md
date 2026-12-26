# Selector de PLC S7-1200 G2 (esborrany V1.3)

Primera fase: CPU Siemens 1212C i 1214C estàndard i mòduls locals G2. El selector llegeix els tres fitxers del catàleg (CPU, E/S i accessoris), no barreja generacions i no utilitza dades de bus desconegudes. El projecte guardat conserva la seva clau local i incorpora opcions de PLC en desar-lo; si és d'una versió anterior s'apliquen valors per defecte.

- DI de 24 V, DO PNP o relé segons CPU/configuració i AI/AO genèriques de tensió/corrent. Les SB push-pull requereixen opt-in explícit; no inclou F-IO, TC o RTD.
- Suma d'E/S directes de màquina, una DI i una DO per motor directe. Un G120C pressuposa un dispositiu PROFINET IO; no suma E/S cablejades llevat que l'usuari les introdueixi. Altres dispositius PROFINET s'indiquen manualment. Límit de 31 dispositius IO; submòduls, topologia, memòria i temps de cicle pendents de verificació.
- Combinacions multiconjunt de SM/SB; els CM1241 dedicats ocupen ranures laterals i consumeixen bus. CPU 1212C: 6 laterals i 1 placa; CPU 1214C: 10 laterals i 2 plaques; màxim 3 CM/CP. Bus 5 V limitat segons CPU.
- Reserva d'E/S arrodonida individualment. Per cada CPU minimitza ampliacions, després excedent d'E/S i consum de bus; compara les CPU amb menys ampliacions i després la CPU més petita. No afirma menor preu: les dades de preu són pendents. No calcula consum extern 24 V ni càrregues, coordinació, seguretat o compatibilitat de programació/TIA.
- En cas de cap candidat o error de catàleg, la llista de materials queda parcial i ho indica expressament. El candidat seleccionat s'inclou a la llista i CSV preliminars.

Fonts de validació (Siemens, 26-12-2026):
- [CPU 1212C](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/technical-specifications/cpu-1212c/general-specifications-and-features)
- [CPU 1214C](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/technical-specifications/cpu-1214c/general-specifications-and-features)
- [PROFINET IO](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_eses_20/communication/overview)
- [SM](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/ordering-information/signal-modules-sms)
- [SB](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/ordering-information/signal-boards-sbs)
- [CM1241 RS232/422/485](https://docs.tia.siemens.cloud/r/fail_safe_modules_manual_collection_enus_21/device-specific-information/s7-1200-fail-safe-modules/s7-1200-g2-programmable-logic-controller/technical-specifications/communication-interfaces/cm-1241-rs232/422/485)
- [Pressupost d'alimentació i validació TIA Portal](https://docs.tia.siemens.cloud/r/simatic_s7_1200_g2_manual_collection_enus_20/installation-and-wiring/providing-power-for-the-cpu)

Prova unitària: `node --test tests/plc-selector.test.js`. Exemple amb 26/18/4/2 i 3 drives: 1214C DC/DC/DC + SM1223 16/16 + SM1233 4/4; 245 mA de bus; la compatibilitat final del projecte es valida a TIA Portal.

Fases pendents: G1 (bus per referència), S7-1500 / ET 200, Schneider, Omron i optimització de cost amb preus verificats.
