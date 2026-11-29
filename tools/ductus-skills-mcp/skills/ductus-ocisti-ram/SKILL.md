---
name: "ductus-ocisti-ram"
description: "Mjeri i oslobađa RAM na <RACUNALO-ORKESTRATORA> da se Ductus orkestrator ne sruši: siročad od testova i dev servera gasi sam, ostalo uz potvrdu. Aktiviraj na 'očisti ram', 'malo memorije', 'računalo je sporo', 'orkestrator pada zbog memorije'."
---

# Ductus: očisti RAM

Orkestrator je već padao jer je računalu ponestalo memorije (16 GB). Ovaj skill mjeri tko jede RAM i oslobađa ga bez da ugasi nešto o čemu ovisi rad ili pristup računalu.

## Fiksni podaci

- <RACUNALO-ORKESTRATORA>, DC deviceId `<DC-DEVICE-ID>`, zadani shell `cmd.exe`. Složene PowerShell naredbe piši u `.ps1` u `%USERPROFILE%\.claude\rc\` pa pokreni s `-File`, izlaz u datoteku, čitaj s `read_file`.
- Pragovi: ispod 2 GB slobodno je kritično, 2 do 4 GB upozorenje, iznad 4 GB u redu.

## NIKAD ne gasi

- Desktop Commander: svaki proces čiji CommandLine sadrži `desktop-commander` i njihove `cmd.exe` roditelje. Bez njih gubimo pristup računalu s mobitela.
- Orkestrator: `claude.exe` čiji CommandLine sadrži `<ORKESTRATOR-RAZGOVOR-ID>` (aktualni ID iz skilla ductus-vlasnik) i njegov PowerShell prozor.
- Nadzor orkestratora: `node ... nadzor.mjs` (iz `%USERPROFILE%\.claude\ductus-predlosci\`).
- Druge žive Claude Code sesije (`claude.exe` s `--resume`, `--remote-control` ili radnim direktorijem u `D:\Ductus`).
- Antivirus (`asw*`, Avast), sistemske procese (`svchost`, `Memory Compression`, `explorer`, `SearchIndexer` i sl.).
- Lokalni Postgres i Docker/WSL (`vmmem`, `com.docker*`, `postgres`): na njima mogu ovisiti testovi sesija. Samo uz potvrdu, i tek nakon što orkestratoru napomeneš da ih neće biti.

## Postupak

1. Izmjeri: slobodni i ukupni RAM, top 20 procesa po WorkingSet, zbroj po imenu procesa (npr. "opera: 12 procesa, 2,1 GB") i popis `node.exe`, `chrome.exe`, `msedge.exe` s CommandLineom, roditeljem i vremenom pokretanja.
2. Razvrstaj:
   - **Siročad (gasi sam, bez pitanja):** procesi čiji CommandLine sadrži `D:\Ductus` (uključivo `.claude\worktrees\`) i jedno od `vitest`, `playwright`, `next dev`, `next-server`, `--headless`, `ms-playwright`, A roditeljski proces više ne postoji. Gasi s `Stop-Process -Id <pid> -Force`.
   - **Kandidati uz potvrdu:** Claude desktop app (`AnthropicClaude\...\claude.exe`, oko 1,5 GB ukupno; ne treba za orkestrator ni za mobitel), preglednik (Opera, Chrome, Edge; kartice se obično vrate pri ponovnom otvaranju), `copilotapp`, te Ductus test/dev procesi koji JOŠ imaju roditelja (možda ih koristi živa sesija).
3. Javi Danielu na jednom ekranu: slobodno prije, što je ugaseno samo (i koliko MB), i kandidate s procjenom uštede, numerirane. Pitaj koje da ugasi ("1 i 3", "sve").
4. Za potvrđene aplikacije prvo nježno (`(Get-Process -Id X).CloseMainWindow()`), nakon 10 s `Stop-Process -Force` za ostatke. Za Claude desktop app i preglednik gasi cijelu grupu po imenu procesa i putanji, ne pojedine PID-ove.
5. Ponovno izmjeri i javi: slobodno prije i poslije.

## Napomene

- Ako je i nakon čišćenja ispod 2 GB, glavni potrošač su vjerojatno paralelni podagenti orkestratora. Predloži Danielu da orkestratoru napiše da smanji broj paralelnih sesija ili workera; sam ne diraj njegove procese.
- Agent worktreeovi u `D:\Ductus\.claude\worktrees\` troše disk, ne RAM; čisti ih orkestrator (`pnpm orch:clean`), ne ovaj skill.
- Ništa ne instaliraj i ne mijenjaj postavke sustava (pagefile, startup); samo gasi procese.