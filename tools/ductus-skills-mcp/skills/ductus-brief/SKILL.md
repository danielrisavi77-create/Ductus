---
name: "ductus-brief"
description: "Kratki vlasnički pregled Ductusa za mobitel: otvorene odluke iz Owner queuea po roku, stanje PR-ova (orch:status), orkestrator i RAM. Aktiviraj na 'brief', 'što moram odlučiti', 'status Ductusa', 'owner queue'."
---

# Ductus brief (vlasnik, s mobitela)

Daniel je vlasnik Ductusa. Orkestrator i sesije vode razvoj; ovaj skill mu na jednom ekranu kaže što samo on mora napraviti i je li sve živo. Samo čita, ništa ne mijenja.

## Fiksni podaci

- Računalo <RACUNALO-ORKESTRATORA>, Desktop Commander deviceId `<DC-DEVICE-ID>`, zadani DC shell `cmd.exe`.
- Repo `D:\Ductus`, GitHub `danielrisavi77-create/Ductus`, `gh` je prijavljen kao Daniel.
- Pomoćna mapa `%USERPROFILE%\.claude\rc\` (tu je i `orkestrator.ps1` iz skilla orkestrator-restart).

## Postupak

1. Učitaj DC alate jednim ToolSearch pozivom: `select:mcp__Remote_Desktop_Commander__start_process,mcp__Remote_Desktop_Commander__read_process_output,mcp__Remote_Desktop_Commander__read_file,mcp__Remote_Desktop_Commander__write_file`.
2. Pokreni paralelno (sva tri poziva u istom koraku):
   - `read_file` na `D:\Ductus\STATE.md` (cijela datoteka, ~65 redaka).
   - `cmd.exe`: `cd /d D:\Ductus && pnpm -s orch:status > "%USERPROFILE%\.claude\rc\status-out.txt" 2>&1`
   - `cmd.exe`: `powershell -NoProfile -ExecutionPolicy Bypass -File "%USERPROFILE%\.claude\rc\orkestrator.ps1" -Action status`
3. Pročitaj `status-out.txt` s `read_file` (orch:status traje 10 do 30 s; ako datoteka još nema redaka s `#`, pričekaj i ponovi). Prvi red s `[WARN] The "pnpm" field` ignoriraj.
4. Iz `STATE.md`, odjeljak "Owner queue": uzmi samo otvorene stavke (`- [ ]`). Za svaku izvuci oznaku (Q-n ili opis), jednu rečenicu što se traži i `Rok:` ako postoji. Izračunaj dane do roka prema današnjem datumu.
5. Složi odgovor, najviše oko 15 redaka, bez uvoda:
   - **Tvoje odluke:** prvo prešle i one s rokom u 3 dana (označi "PREKORAČENO" ili "za N dana"), zatim ostale s rokom po datumu, a stavke bez roka samo brojem ("još N bez roka"). Za svaku: oznaka, rok, što točno treba ("poslati paket FPZG-u", "otvoriti račune").
   - **PR-ovi:** jedan red po PR-u iz orch:status: broj, risk, review, QA, gate. Istakni FAIL (npr. QA FAIL) i PR-ove kojima su gate success, review PASS i QA PASS (ili QA nije potreban): za njih reci da orkestrator odlučuje je li potreban tvoj "Spoji n" (D-97) i da to javlja u 10:31 i 17:29.
   - **Orkestrator i računalo:** stanje iz orkestrator.ps1 (RADI_SPOJENA itd.) i slobodni RAM. Ispod 2 GB predloži skill ductus-ocisti-ram; ako je orkestrator ugasen, predloži orkestrator-restart.
6. Završi jednom rečenicom: najvažnija stvar danas.

## Pravila

- STATE.md je pregled; status zadatka je u Linearu, a verdikti na GitHubu. Ništa ne označavaj gotovim i ne tvrdi da je PR spreman za spajanje samo po zelenom CI-ju.
- `pnpm orch:health` ne pokreći rutinski: traje više od minute i većinom ispisuje PASS retke za worktreeove. Samo ako Daniel traži, i tada mu pokaži samo WARN i FAIL retke (preusmjeri u datoteku kao u koraku 2).
- Ako Daniel pita za pojedinosti DAN tiketa, koristi Linear alate (ToolSearch `+Linear`), ne pogađaj.
- Bez dugih crtica u odgovoru; hrvatski.