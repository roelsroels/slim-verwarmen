# Slim verwarmen v1.0.0

De eerste officiële release van de statische verwarmingskostenplanner.

## Hoogtepunten

- Vergelijk indicatieve verwarmingskosten van airco/warmtepomp en cv-ketel op basis van instelbare profielen.
- Plan per uur een voordelige strategie: elektrisch, gas of hybride, met verwachte schakelmomenten.
- Doorlopende planning tot 24 uur vooruit zodra gepubliceerde elektriciteitsprijzen beschikbaar zijn, inclusief overgang naar de volgende dag.
- Actuele energieprijzen via EnergyZero en weersverwachting via Open-Meteo.
- Browseropslag voor locatie-, ruimte- en installatie-instellingen.
- GitHub Pages-publicatie met automatische vernieuwing van de prijssnapshot; optionele lokale Docker-hosting.
- Deploymentstatus en CodeQL-scan zichtbaar in de README; beveiligingsbeleid toegevoegd.

## Versienummer

De applicatieversie is **1.0.0**. De Pages-voettekst vermeldt daarnaast het afzonderlijke GitHub Actions-buildnummer. Nieuwe prijsdata veranderen het buildnummer maar niet de releaseversie.

## Gebruik

Webapp: https://roelsroels.github.io/slim-verwarmen/

De berekeningen zijn indicatief. Nog niet gepubliceerde energieprijzen worden niet als bekend gepresenteerd; de vooruitblik kan daarom korter dan 24 uur zijn.
