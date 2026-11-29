---
name: "orkestrator-restart"
description: "Provjera i ponovno pokretanje Ductus orkestrator sesije na <RACUNALO-ORKESTRATORA> preko Desktop Commandera kad zaglavi, ugasi se ili izgubi vezu s mobitelom. Aktiviraj na 'orkestrator je pao', 'nastavi orkestratora', 'restartaj orkestrator', 'status orkestratora'."
---

# Orkestrator restart (Ductus)

Daniel vodi Ductus kroz dugu Claude Code orkestrator sesiju na svom računalu i prati je s mobitela (Claude app, Code tab, Remote Control). Kad se sesija sruši (najčešće zbog manjka RAM-a), zaglavi ili izgubi vezu, ovaj skill je vraća bez da on sjedne za računalo.

## Fiksni podaci

- Računalo: <RACUNALO-ORKESTRATORA>, Desktop Commander deviceId `<DC-DEVICE-ID>` (korisnik Daniel). Drugo računalo <DRUGO-RACUNALO> nije za ovo.
- Repo: `D:\Ductus` (stari); radna mapa orkestratora je `D:\Ductura`
- Transkripti: `%USERPROFILE%\.claude\projects\D--Ductura\<id>.jsonl`
- Orkestrator razgovor (zadano): `<ORKESTRATOR-RAZGOVOR-ID>` (od 21. 11. 2026., radna mapa `D:\Ductura`, pokretati iz nje; stari `<STARI-RAZGOVOR-ID>` NE nastavljati). Remote veza: zadnji `bridge_status` u transkriptu
- U appu se zove "Orekstrator 11.10" ili "Handoff-orkestrator M0 tiketi" (isti razgovor). `<POKRETAC-ID>` je samo naslov pokretača bez poruka: NIKAD ga ne nastavljaj.
- Pomoćna skripta na računalu: `%USERPROFILE%\.claude\rc\orkestrator.ps1`, izlaz i u `orkestrator-out.txt` u istoj mapi.

## Postupak

1. Učitaj Desktop Commander alate jednim ToolSearch pozivom: `select:mcp__Remote_Desktop_Commander__start_process,mcp__Remote_Desktop_Commander__read_process_output,mcp__Remote_Desktop_Commander__read_file,mcp__Remote_Desktop_Commander__write_file`.
2. Status (uvijek prvo):
   `powershell -NoProfile -ExecutionPolicy Bypass -File "%USERPROFILE%\.claude\rc\orkestrator.ps1" -Action status` sa `shell: cmd.exe` i gornjim deviceId.
   Stanja: `RADI_SPOJENA`, `RADI_NIJE_SPOJENA`, `RADI_VEZA_NEPOZNATA`, `UGASENA`.
3. Odluka:
   - `UGASENA` ili `RADI_NIJE_SPOJENA`: restart.
   - `RADI_SPOJENA`: restart SAMO ako Daniel kaže da je zaglavila ili izričito traži restart. Inače mu javi da radi i daj link.
   - `RADI_VEZA_NEPOZNATA`: pogledaj zadnjih 6 redaka transkripta (`read_file` s `offset: -6`) prije odluke.
4. Restart:
   `powershell -NoProfile -ExecutionPolicy Bypass -File "%USERPROFILE%\.claude\rc\orkestrator.ps1" -Action restart`
   Traje do oko 45 s. DC vraća output samo prve 3 s, zato nakon toga čitaj `%USERPROFILE%\.claude\rc\orkestrator-out.txt` s `read_file` (ponovi par puta dok datoteka ne sadrži `STANJE:`). Uspjeh je red `SPOJENO na Remote Control nakon restarta.` i `STANJE: RADI_SPOJENA`.
5. Javi Danielu kratko: stanje, link, slobodni RAM. Ako je RAM ispod 2 GB, reci da će se vjerojatno opet srušiti i da zatvori Claude desktop app ili druge teške programe.

## Ako orkestrator više nije taj razgovor

Ako je Daniel napravio handoff na novi razgovor ili transkript zadanog ID-a nije mijenjan satima, a on kaže da orkestrator radi: nađi najnoviji veliki transkript (`Get-ChildItem` u mapi transkripata, sortiraj po LastWriteTime, uzmi one veće od 5 MB), potvrdi s Danielom po zadnjoj poruci i pokreni skriptu s `-SessionId <novi-id>`. Predloži mu da zadani ID u ovom skillu ažurira.

## Ako skripta nedostaje

Ručno, istim redoslijedom: (1) nađi `claude.exe` čiji CommandLine sadrži ID sesije, ubij njegov roditeljski PowerShell prozor s `taskkill /PID <parent> /T /F` samo ako i roditelj u naredbi ima ID, inače samo taj claude proces; (2) `Start-Process powershell.exe -WorkingDirectory 'D:\Ductura' -ArgumentList '-NoExit','-ExecutionPolicy','Bypass','-Command','claude --resume <id> --remote-control'`; (3) nakon 20 do 30 s `read_file` transkripta s `offset: -6` i traži `"subtype":"bridge_status"` s novim timestampom.

## Zamke (naučene na teži način)

- Nikad ne pokreći drugi proces nad istim razgovorom dok prvi radi: sudaraju se. Uvijek prvo status.
- Ako Daniel arhivira ili zatvori stavku u appu, veza puca (`Remote Control disconnected ... code 4090`). Reci mu da staru, nespojenu stavku arhivira, a ne onu koja radi.
- `/resume` iz mobilnog appa ne radi (samo u terminalu); zato ovaj skill pokreće resume na računalu.
- Ne koristi `Get-Content -Tail` nad transkriptom od 300+ MB u dugim pipelineovima: presporo, DC izgubi output. Za kraj datoteke koristi `read_file` s negativnim offsetom.
- Na <RACUNALO-ORKESTRATORA> zadani DC shell je cmd: složene PowerShell naredbe s navodnicima i pipeovima piši u .ps1 datoteku pa pokreni s `-File`.
- Watchdog s automatskim pokretanjem (Task Scheduler) blokira sigurnosna provjera kao trajnu promjenu; ne pokušavaj ga zaobići, to Daniel pokreće sam.
- `taskkill /T` na orkestratoru gasi i sve njegove podprocese (nadzor, podagente). Nakon restarta Danielu reci da orkestratoru napiše "Pokreni nadzor" ako treba.