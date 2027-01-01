# Naš planetek

Učna igra iz geografije in zgodovine za 7., 8. in 9. razred osnovne šole, integrirana v platformo **Otok znanja (Poucno)**.

## Arhitektura

- **Vprašanja:** Streže enotni **Poucno `.NET 10` backend** (`GET /nas-planetek/{questions,country-guess,history}` ter učiteljeve zbirke preko `postMessage`).
- **Zemljevidi in ocenjevanje:** GeoJSON oblike (`europe.geo.json`, `us-states.geo.json`, zgodovinski prerezi 1914–1944) so vključene statično v `frontend/ui/api/`, ocenjevanje pa teče lokalno v brskalniku (`poucnoClient.ts`).
- **Statični izvoz za Otok znanja:** Iz korenske mape združenega projekta zaženi `./build_nas_planetek.sh`, ki izvozi statični paket v `frontend/public/games/nas_planetek/`.

## Zgodovinski kviz

Način **Zgodovina** ponuja datirane prereze zemljevida (1914, 1917, 1921, 1939, 1941, 1944), okupacijska območja in približen potek fronte. Učni cilji, viri in dva primera so opisani v [docs/zgodovina-zemljevidi.md](docs/zgodovina-zemljevidi.md), izvor podatkov o zemljevidih pa v [frontend/ui/api/history/README.md](frontend/ui/api/history/README.md).
