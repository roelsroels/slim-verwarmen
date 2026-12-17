# Slim verwarmen

[![Tests](https://github.com/roelsroels/slim-verwarmen/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/roelsroels/slim-verwarmen/actions/workflows/tests.yml)
[![Container security](https://github.com/roelsroels/slim-verwarmen/actions/workflows/container-security.yml/badge.svg?branch=main)](https://github.com/roelsroels/slim-verwarmen/actions/workflows/container-security.yml)
[![GitHub Pages](https://github.com/roelsroels/slim-verwarmen/actions/workflows/github-pages.yml/badge.svg?branch=main)](https://github.com/roelsroels/slim-verwarmen/actions/workflows/github-pages.yml)
[![CodeQL](https://github.com/roelsroels/slim-verwarmen/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/roelsroels/slim-verwarmen/actions/workflows/codeql.yml)
[![Deployment security](https://github.com/roelsroels/slim-verwarmen/actions/workflows/deployment-security.yml/badge.svg?branch=main)](https://github.com/roelsroels/slim-verwarmen/actions/workflows/deployment-security.yml)
[![Release](https://img.shields.io/github/v/release/roelsroels/slim-verwarmen?label=release)](https://github.com/roelsroels/slim-verwarmen/releases/latest)
[![Security policy](https://img.shields.io/badge/security-policy-blue)](SECURITY.md)
[![Last commit](https://img.shields.io/github/last-commit/roelsroels/slim-verwarmen)](https://github.com/roelsroels/slim-verwarmen/commits/main)
[![Open issues](https://img.shields.io/github/issues/roelsroels/slim-verwarmen)](https://github.com/roelsroels/slim-verwarmen/issues)

**Live:** https://roelsroels.github.io/slim-verwarmen/

Een statische, eenvoudige webtool die de verwarmingskosten vergelijkt van:

- een configureerbare airco/warmtepomp;
- een configureerbare cv-ketel;
- de ruimte die je zelf opgeeft.

De pagina haalt de `all_in_with_vat`-prijsreeks op via de publieke EnergyZero API en de buitentemperatuur plus verwachting via Open-Meteo. Ruimte, locatie, voorkeurstemperatuur, brongegevens, vermogen, correcties, rendement en warmteverlies zijn instelbaar. Alle instellingen blijven alleen in de lokale browseropslag; er wordt geen Home Assistant-token gebruikt of opgeslagen.

Je kunt één of twee warmtebronnen actief maken. Met twee bronnen toont de tool de kostenvergelijking en mogelijke schakelmomenten. Met één bron verdwijnen de niet-relevante vergelijking en het omslagpunt, zodat alleen het kostenprofiel, de capaciteit en planning van die bron overblijven. De tool voorkomt dat beide bronnen tegelijk worden uitgezet.

De doorlopende 24-uursplanner vergelijkt per uur de kosten van airco, gas en — bij een hogere warmtevraag — hybride verwarmen. Verwachte schakelmomenten worden boven de tijdlijn en in een compacte lijst getoond, ook over middernacht. Zodra gepubliceerde stroomprijzen van morgen beschikbaar zijn in de prijs-snapshot, gebruikt de planner die samen met vandaag in één voorspelling. Tot die tijd toont de planner uitsluitend de beschikbare uren. Voor uren zonder een nieuwe gasprijs rekent de planner met het laatst bekende gastarief. De browser vernieuwt de beschikbare prijsgegevens en het weer iedere 15 minuten (en bij terugkeer naar het tabblad na een langere pauze).

## Lokaal openen

Serveer de map `dist/` met een eenvoudige statische webserver. Rechtstreeks openen als `file://` werkt voor de calculator, maar browsers kunnen dan externe API-aanvragen blokkeren.

De tijdlijn toont `Nu HH:mm` op de precieze positie binnen het uur. De markering vernieuwt iedere 15 seconden en direct wanneer je terugkeert naar het tabblad, zonder extra gegevensaanvragen. Op een smal scherm schuift de markering mee met de horizontale tijdlijn; die is ook met het toetsenbord te bedienen.

Controleer de planner met `node --test scripts/test-planner.mjs` en het publicatiebeleid met `node scripts/check-deployment.mjs --local` (Node.js 22+).

## Docker

```bash
docker compose up -d --build
```

Open daarna `http://<docker-host>:5080`. De container gebruikt Nginx, draait met een read-only bestandssysteem en heeft een ingebouwde healthcheck. Nginx proxy't alleen de publieke EnergyZero-prijsaanvraag via hetzelfde origin, zodat browsers deze niet door CORS blokkeren. De upstreamverbinding gebruikt expliciet HTTP/1.1, zoals de huidige EnergyZero/Envoy-endpoint vereist.

De basis is de ondersteunde Nginx stable/Alpine-image, vastgezet op een digest. De build neemt beschikbare Alpine-beveiligingsupdates mee. De [Container security-workflow](.github/workflows/container-security.yml) bouwt de productie-image bij pushes naar `main`, pull requests, wekelijks en handmatig. Trivy scant OS- en taalpakketten en laat de check falen bij HIGH- of CRITICAL-kwetsbaarheden met een beschikbare fix. Acties zijn vastgezet op commit-SHA's en de job gebruikt alleen leesrechten. De badge is geen algemene beveiligingsgarantie.

Een repositorywijziging werkt een draaiende container niet automatisch bij. Pas containerpatches toe met een nieuwe build en deployment:

```bash
docker compose build --pull slim-verwarmen
docker compose up -d --no-deps slim-verwarmen
```

Stoppen:

```bash
docker compose down
```

## GitHub Pages

De openbare Pages-versie staat op `https://roelsroels.github.io/slim-verwarmen/`. De workflow in `.github/workflows/github-pages.yml` publiceert `dist/` na iedere wijziging en vraagt iedere 15 minuten een update van statische prijs-snapshots van EnergyZero aan. De daadwerkelijke frequentie hangt af van GitHub Actions. Daardoor heeft de Pages-versie geen serverproxy of toegangssleutel nodig.

De voettekst toont de applicatieversie `1.0.0` en bij GitHub Pages apart het automatisch gegenereerde Actions-buildnummer (`Versie 1.0.0 (build N)`). Periodieke prijsupdates verhogen alleen het buildnummer, niet de releaseversie. Lokaal en in Docker staat `Versie 1.0.0`.

## Beveiliging

De [CodeQL-workflow](.github/workflows/codeql.yml) analyseert JavaScript op pushes, pull requests en wekelijks. De [Deployment security-workflow](.github/workflows/deployment-security.yml) controleert na iedere geslaagde Pages-deployment, dagelijks en handmatig de live website: HTTPS, HTML/JavaScript/CSS-MIME-types en een beperkend CSP- en referrerbeleid in de HTML. De HTTP-headers `Strict-Transport-Security` (HSTS) en `X-Content-Type-Options: nosniff` worden gecontroleerd. Hun afwezigheid wordt als zichtbare GitHub Actions-waarschuwing gerapporteerd, omdat GitHub Pages deze headers niet per repository laat configureren. Een aanwezige maar onjuiste `nosniff`-waarde laat de test wel falen. Bij pull requests valideert dezelfde workflow het bronbeleid, zonder de nog niet gepubliceerde site te testen. Het controleprogramma is lokaal te gebruiken met `node scripts/check-deployment.mjs --local`; de live controle draait met `node scripts/check-deployment.mjs` (Node.js 22+). De checks gebruiken een alleen-lezen GitHub-token en geen geheimen.

**GitHub Pages-beperking:** GitHub Pages biedt geen repositoryconfiguratie voor HTTP-headers zoals `Content-Security-Policy`, `Permissions-Policy` of `X-Frame-Options`. De livecontroles bevestigden dat `Strict-Transport-Security` (HSTS) en `X-Content-Type-Options: nosniff` niet in de Pages-response aanwezig zijn. Hiervoor is een host of edge-proxy met instelbare headers nodig. De toegevoegde CSP werkt via een HTML-`meta`-tag en beschermt niet tegen framing op dezelfde manier als een CSP-responseheader. De badge bevestigt uitsluitend dat de beschreven controles slagen en is geen algemene beveiligingsgarantie. Zie [SECURITY.md](SECURITY.md) voor meldingen. De Pages-deployment gebruikt uitsluitend de noodzakelijke publicatierechten.

## Rekenmethode

- Warmtepomp: `elektriciteitsprijs / geschatte COP`
- Cv-ketel: `gasprijs / (energie-inhoud gas × ketelrendement)`
- Warmtevraag: ingesteld oppervlak × warmteverlies, geschaald met het actuele temperatuurverschil, plus een tijdelijke opwarmcomponent.

De uitkomst is indicatief en geen energielabel- of installateursberekening.
