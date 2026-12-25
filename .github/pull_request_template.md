**Što:** <jednom ili dvjema rečenicama, što se mijenja, običnim jezikom>

**Zašto:** <koji problem rješava ili koju odluku provodi, opisano riječima>

**Rizik i provjera:** <što bi moglo poći krivo i kako je to provjereno>

<!-- Tri retka iznad pišu se za ljude: bez oznaka odluka, slotova i SHA-ova (ENGINEERING_SYSTEM §6). Strojni redci ostaju ispod, u bloku za agente. -->

<details>
<summary>Detalji za agente</summary>

## Engineering metadata

Agent: <claude|codex|chatgpt>:<slot>:<role>
Risk: <low|standard|critical>
Task: <ID ili kratki identifikator>

## Opseg

**Ulazi:**
- 

**Ne ulazi:**
- 

## Ugovor i priprema reviewa

`Invarijanta` i `Mjesta` obvezni su za critical (ENGINEERING_SYSTEM §14); ostala tri polja preflight traži za svaki risk (ORKESTRATOR §8).

Invarijanta: <što mora vrijediti>
Mjesta: <putanje na kojima vrijedi>
Stvarni pozivatelj: <datoteka i put poziva, ili još ne postoji>
Poznate granice: <granica jamstva i izvor odobrenja ako je ugovor sužen>
Što bi ovaj PR moglo oboriti na QA-i?: <konkretan scenarij>

## Dokaz

- [ ] u `IZVJEŠTAJ → Testovi` su stvarni rezultati za puni testirani SHA i primjenjivi lokalni/CI/staging dokazi; neizvedeno je izričito navedeno
- [ ] branch je provjeren prema aktualnom `main`
- [ ] nema tajni ni stvarnih osobnih podataka
- [ ] promjena ima acceptance criterion
- [ ] za vidljivu promjenu priložen je `Vizualni dokaz` prema `docs/SESSIONS.md` §6; inače je naveden konkretan razlog za n/a

## Review

Neovisni reviewer dodaje **zaseban komentar čija je prva neprazna linija `Agent-Review:`**:

```
Agent-Review: <runtime>:<slot>:reviewer
Review-Head: <sha>
Review-Verdict: PASS
```

QA nije uvjet za spajanje (D-332). Kad je zatražen za `critical` PR, kreće istodobno s reviewerom na istom headu i dodaje **zaseban komentar čija je prva neprazna linija `QA-Agent:`**. QA ne čita review prije vlastitog verdikta:

```
QA-Agent: <runtime>:<slot>:qa
QA-Head: <sha>
QA-Verdict: PASS
QA-Scope: <adversarialni scenariji>
```

## IZVJEŠTAJ

Napravljeno:
- 

Testovi:
- <puni testirani SHA; naredba/scenarij; rezultat; poveznica/putanja primarnog zapisa; lokalno, CI ili neovisna QA>
- Neizvedeno ili nedostaje: <navesti izričito; zeleni CI nije dokaz zasebne lokalne probe>

Vizualni smjer: papir i grafit (D-188; `docs/design/DESIGN-SYSTEM.md`), osim nove izričite vlasnikove odluke.
Vizualni dokaz (`docs/SESSIONS.md` §6.5; bez vidljive promjene n/a uz razlog):
- Ugovor i odobrena referenca: <poveznica, verzija, ekran/stanje>
- Izvedba: <puni testirani SHA, checkout/build, ruta/uloga/stanje, tema, hr/en, viewport/DPR i browser/OS>
- Slike: <original i actual jedan uz drugi; diff/overlay ako postoji>
- Usporedba i odstupanja: <regija, očekivano, opaženo, ispravak ili odobrenje>
- Interakcije i pristupačnost: <stvarni rezultat>; Neizvedeno: <nedostajući dokaz i sljedeći korak>

Otvoreno ili blokira: ništa

Treba Daniel: ništa

</details>
