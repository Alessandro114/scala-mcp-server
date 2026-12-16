# Changelog

## Unreleased (proposta 1.2.0, dopo il merge)
- Server remoto (trasporto HTTP) accanto allo stdio; `destructiveHint=false` esplicito sui 14 strumenti di lettura.
- Descrizioni degli strumenti allineate alle risposte vere; limite risposta 40.000 caratteri con elenco ridotto dichiarato.
- `sara_*`: la descrizione non promette piu l'accesso a "tutto il workspace".
- Test: 131 (vitest, copertura 100%).

## 1.1.0
- Migrazione a Score v1; 2 strumenti rimossi.
- `list_countries`: conteggi dei campi finanziari solo per FR, NO, LT, EE, LV, CO (paesi con licenza confermata).
- Cifre: 249M record, finanziari solo dove disponibili.
