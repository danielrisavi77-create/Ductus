# Ductus Skills MCP server

Mali stdio MCP server koji poslužuje Ductus skillove iz `skills/`, tako da putuju s verzijom repoa. Samo čita: ne piše na disk i ne izlazi na mrežu. Ništa ne izvršava i ne dira PR-ove; skillovi samo opisuju postupke.

## Što poslužuje

- Svaki skill kao zaseban MCP resurs `skill://<ime>/SKILL.md` (vidi se u `resources/list`).
- Rezervu za klijente bez podrške za skillove preko resursa: alate `list_skills` i `get_skill`.
- Sadržaj je bajt-za-bajt isti kao `skills/<ime>/SKILL.md`. Novi skill traži ponovno pokretanje servera.

## Postavljanje

1. `python -m pip install -r tools/ductus-skills-mcp/requirements.txt`, i to u onaj `python` koji je prvi u PATH-u. `.mcp.json` pokreće upravo njega. Druga mogućnost je u `.mcp.json` upisati punu putanju do interpretera u kojem je `mcp` instaliran.
2. Pokreni `claude` u korijenu repoa i odobri projektni server `ductus-skills`. To je jednokratno odobrenje vlasnika.
3. `/mcp` mora pokazati `ductus-skills` kao connected.

## Testovi

```
python -m pytest tools/ductus-skills-mcp
```

## Oznake umjesto privatnih podataka

Repo je javan, pa su u kopijama skillova identifikatori računala i sesija zamijenjeni oznakama. Oznake su `<DC-DEVICE-ID>`, `<ORKESTRATOR-SESIJA-URL>`, `<ORKESTRATOR-RAZGOVOR-ID>`, `<STARI-RAZGOVOR-ID>`, `<POKRETAC-ID>`, `<RACUNALO-ORKESTRATORA>` i `<DRUGO-RACUNALO>`, a putanja korisničke mape zamijenjena je s `%USERPROFILE%\`. Stvarne vrijednosti ostaju samo u lokalnim skillovima na računalu. Ostatak teksta je doslovna kopija.
