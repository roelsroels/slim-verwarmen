# Securitybeleid

## Ondersteunde versie

Beveiligingsmeldingen worden beoordeeld voor de actuele release **v1.0.0** en de huidige `main`-branch. Er is geen vaste ondersteuningstermijn toegezegd.

## Een kwetsbaarheid melden

Gebruik bij voorkeur [GitHub Private Vulnerability Reporting](https://github.com/roelsroels/slim-verwarmen/security/advisories/new) als deze functie voor de repository is ingeschakeld.

Als private melding niet beschikbaar is, deel dan geen reproduceerbare exploits, geheimen of persoonsgegevens in een openbare issue. Zoek eerst een privécontactmogelijkheid bij de repositorybeheerder.

## Reikwijdte

De tool toont **indicatieve** verwarmingskosten; hij bestuurt geen verwarmingsinstallatie. Instellingen worden in de browser opgeslagen; weer- en prijsgegevens komen van externe API's. GitHub CodeQL scant de JavaScript-broncode. Een aparte Deployment security-workflow controleert de live HTTPS-website, basis-HTTP-headers en het in HTML afgedwongen CSP-beleid. GitHub Pages ondersteunt niet dezelfde configureerbare responseheaders als een eigen Nginx-server. In de livecontroles bleken HSTS en `X-Content-Type-Options: nosniff` niet aanwezig; de workflow meldt deze hostingbeperkingen als waarschuwingen. Om die headers af te dwingen is een host of instelbare proxy nodig. Groene badges zijn geen beveiligingsgarantie.

## Containerbeveiliging

De productie-image gebruikt een op digest vastgezette, ondersteunde Nginx/Alpine-basis en neemt beschikbare pakketupdates mee tijdens de build. De Container security-workflow scant OS- en taalpakketten op pushes, pull requests, wekelijks en handmatig. HIGH- en CRITICAL-bevindingen met een beschikbare fix laten de workflow falen. Een groene scan geldt voor de gebouwde image met de gebruikte kwetsbaarhedendatabase; hij bewijst niet dat een draaiende deployment al is bijgewerkt. Daarvoor is een nieuwe build en deployment nodig.
