# Testrapport — Creative Life Hub (fase J)

Datum: 14 december 2026. Getest met Chromium (Playwright) op een gesimuleerde iPhone 13, iPhone SE, een smal Android-scherm van 320 px en een desktop (1280 px). De productieversie (`npm run build` + `vite preview`) is getest, niet de ontwikkelserver.

## Resultaat in één oogopslag

| Testreeks | Wat | Resultaat |
|---|---|---|
| e2e.cjs | Fase B: app-schil, snel vastleggen, Home, offline, reduced motion | 23/23 |
| e2e-c.cjs | Fase C: lokale opslag, back-up, herstel, opslagstatus | 26/26 |
| e2e-c2.cjs | Instellingen in back-up en herstel | geslaagd |
| e2e-d.cjs | Fase D: My Second Brain | 24/24 |
| e2e-e.cjs | Fase E: Memory Studio | 31/31 |
| e2e-f.cjs | Fase F: Travel Studio | 31/31 |
| e2e-g.cjs | Fase G: Interior en Recipe Studio | 39/39 |
| e2e-h.cjs | Fase H: Learning, Entertainment, Life & Inspiration | 47/47 |
| e2e-i.cjs | Fase I: Personal AI (privacy en toestemming) | 47/47 |
| e2e-j.cjs | Fase J: audit van de hele app | 39/39 |
| tabs.cjs | Tabbladen passen op iPhone 13 en SE | geslaagd |

## Wat fase J controleert

**Toegankelijkheid (WCAG 2 A/AA, axe-core)**
- Alle 21 schermen zijn getest in vier weergaven: licht, donker, XL-tekst met compacte weergave, en een telefoon van 320 px. Er zijn geen overtredingen gevonden.
- Op geen enkel scherm hoeft de gebruiker zijwaarts te scrollen.
- Toetsenbord:
  - "Naar inhoud" is het eerste element bij Tab.
  - Er is overal een duidelijke focusrand.
  - Esc sluit een venster en de focus gaat terug naar de knop.
  - Elke knop heeft een naam.

**ADHD-vriendelijk**
- Home toont precies één "Volgende stap" en maximaal 3 prioriteiten. Een 4e wordt vriendelijk geweigerd.
- De parkeerplaats ("Later") gebruikt geen schuld- of te-laat-taal.
- Op geen enkel scherm staan woorden als *overdue*, *streak*, *hurry* of *missed*.
- Geluid, herinneringen en AI staan standaard uit en beweging volgt het apparaat. Er wordt nooit om meldingsrechten gevraagd.
- Er zijn geen badges of tellers in de menubalk.
- Lange lijsten tonen een knop "Toon meer" in plaats van eindeloos scrollen.
- Met "minder beweging" zijn er geen animaties.

**Snel vastleggen**
- Werkt vanuit 10 plekken. Het item komt in de studio waar je op dat moment bent.
- Ctrl/Cmd+Enter slaat op.
- Een concept blijft bewaard en wordt nooit overschreven door de eerste toetsaanslag.

**Offline**
- Na het eerste bezoek openen alle 21 schermen zonder internet.
- Vastleggen werkt offline en blijft bewaard na herladen.
- Een back-up downloaden werkt ook offline.

**Back-up**
- Een volledige back-up met 67 items uit alle studio's is teruggezet op een "nieuw apparaat". Daarna waren de gegevens en dagplanningen identiek.

**Installeerbaar (PWA)**
- Het manifest heeft een naam, standalone-weergave, iconen van 192 en 512 pixels en een maskable icoon.
- De service worker is actief.
- Een warme start toont Home in ongeveer 70 ms (lokaal gemeten).

**Personal AI (fase I)**
- Staat standaard uit.
- Er wordt niets verstuurd vóór bevestiging. Annuleren verstuurt niets.
- Alleen de gekozen notities gaan mee. De verstuurde tekst is precies wat je te zien kreeg.
- Alleen api.anthropic.com wordt benaderd.
- De API-sleutel staat nooit in een back-up.
- Offline is "Versturen" uitgeschakeld.

## In fase I en J gevonden en opgelost

- **"Naar inhoud"-link** bracht toetsenbordgebruikers terug naar Home. De link verplaatst nu alleen de focus.
- **Delete-knop in donkere modus** (systeemthema) had te weinig contrast. Er is nu één themakleur die in beide modi goed is.
- **Concept in snel vastleggen** kon bij heropenen geselecteerd zijn, waardoor de eerste toets het wiste. De cursor staat nu aan het eind van het concept.
- **Personal AI**:
  - Lange titels in de keuzelijst maakten de pagina te breed, waardoor de knop "Versturen" buiten beeld viel.
  - Het antwoord verscheen onder de vouw. Het wordt nu in beeld gebracht en krijgt focus.

## Bekende beperkingen

- **Getest in Chromium.** Safari op iPhone en Firefox zijn niet automatisch getest. Test op je eigen iPhone vooral de installatie ("Zet op beginscherm"), foto's toevoegen en offline gebruik.
- **Opslag op iPhone.** Safari kan gegevens van websites verwijderen die je ongeveer 7 dagen niet gebruikt. Op het beginscherm geïnstalleerde apps vallen daar meestal niet onder. Maak regelmatig een back-up; de app herinnert je daar rustig aan.
- **Vangnet bij sluiten.** Bewerkingen van bestaande items worden ook bewaard als het tabblad op hetzelfde moment sluit. Een gloednieuw item of een verwijdering op exact dat moment valt nog niet onder dat vangnet.
- **API-sleutel.** De sleutel voor Personal AI staat in de browseropslag van dit apparaat. Iedereen die dit apparaat en deze browser gebruikt, kan hem gebruiken. Met "Vergeet sleutel" haal je hem weg.
- **Testscripts.** De scripts in `tests/` verwijzen naar een tijdelijke map en testbestanden (foto's, pdf) uit deze sessie. Om ze elders te draaien moet je de paden en testbestanden aanpassen.
- **Bundelgrootte.**
  - De app zelf is ongeveer 385 kB JavaScript (ongeveer 112 kB gecomprimeerd). Die wordt offline bewaard.
  - De Anthropic-bibliotheek (ongeveer 450 kB) wordt alleen geladen als je echt iets naar Claude verstuurt, en staat niet in de offline cache.

## Zelf draaien

```bash
npm install
npm run build
npx vite preview --port 4173
```

Open daarna http://localhost:4173. Voor gebruik op je telefoon moet de app via HTTPS gehost worden, bijvoorbeeld op een gratis statische host. Dat is publiceren, en dat doen we alleen met jouw akkoord.

## Update: Nederlands + kleurenschema "Ease"

- **Taal**: de app volgt de taal van je apparaat (Nederlands → Nederlands). Kiezen kan in Instellingen → Uiterlijk → Taal (Apparaat / Nederlands / English). Datums en bedragen in Nederlandse notatie. Personal AI krijgt Nederlandse instructies en antwoordt in het Nederlands.
- **Kleuren**: saliegroen, lila, zachtroze en mauve. Contrast gecontroleerd (WCAG AA) in licht en donker. Nieuw app-icoon.
- **Tests**: nieuwe test `e2e-nl.cjs`: 20/20 geslaagd. Alle 21 schermen Nederlands, geen Engelse woorden over, axe A/AA, niet breder dan het scherm (ook bij 320 px en XL-tekst), en het wisselen van taal werkt. Alle bestaande Engelse tests slagen nog: 23, 26, 1, 24, 31, 31, 39, 47, 47, 39 en tabs.
- **Grenzen**: wat je zelf typt (titels, notities) wordt niet vertaald. Een paar zinnen zijn uit stukjes opgebouwd en kunnen iets stroef lezen.

## Update: Mijn Ritme (Life OS)

Nieuwe studio **🌤️ Mijn Ritme** met drie tabbladen:
- **Vandaag**:
  - één volgende stap
  - optionele check-in van hooguit 4 vragen (energie, stemming en focus in woorden, plus "Wat zou vandaag helpen?")
  - rustdag-knop
  - ochtend- en avondroutines (korte versie of overslaan per dag)
  - flexibele gewoontes, zonder reeksen en zonder achterstand
  - volgende stappen van je doelen
- **Terugblik**: week- en maandvragen, allemaal optioneel en automatisch bewaard. Eerdere terugblikken staan ingeklapt.
- **Inzichten**: alleen op verzoek, en alleen op basis van wat je zelf invulde. Er staat een disclaimer bij: geen oordeel, geen diagnose.
- **Rustige coaching**: alleen als Personal AI aanstaat. Je ziet eerst precies welke gegevens meegaan; die kun je weglaten, en er wordt niets verstuurd zonder dat je op Versturen drukt.
- Op Home staat een rustige check-in-link. Die kun je uitzetten in Instellingen.
- Alles wordt lokaal bewaard (IndexedDB) en zit in de back-up.

**Tests**
- `e2e-k.cjs`: 38/38 geslaagd.
- Alle bestaande tests slagen nog. Twee testscripts gebruiken nu een vaste datum (14 december), omdat ze "Op deze dag" en reisdatums controleren.

## Update: Mindful Moments

Nieuwe, aparte studio **🪷 Mindful Moments**:
- **9 sessies**, door mij geschreven voor deze app, in 7 soorten: ademhaling, meditatie, bodyscan, gronden, focus resetten, zelfcompassie en slapen.
- Lengtes 1–5, 5–10 en 10–20 min, alleen als filter, nooit als doel.
- **Volgen:**
  - ademgids: begint pas als je op Beginnen drukt, en pauzeren kan altijd
  - stap voor stap, in je eigen tempo, zonder timer
  - alles lezen, ook zonder geluid
- **Eigen audio**: je kunt een opname toevoegen met een stem die je fijn vindt.
  - Licentie of toestemming, stem en bron worden erbij bewaard.
  - Het bestand staat in IndexedDB en werkt offline.
  - Je ziet hoeveel opslag het gebruikt, en verwijderen kan, met ongedaan maken.
- **Speler**: afspelen/pauze, positie, resterende tijd, volume en de geschreven versie.
- **Zacht achtergrondgeluid**: optioneel en standaard uit. Het wordt op het apparaat zelf gemaakt; er wordt niets gedownload.
- Een korte melding (die je kunt wegklikken): alles is optioneel, stoppen mag altijd, het is geen behandeling.
- Geen reeksen, scores, herinneringen of meldingen. Op Home staat er niets over.

**Grens:** er zit geen ingesproken stem in de app. Ik kan geen echte menselijke stem opnemen, en de opdracht verbiedt nep- of AI-stemmen zonder licentie. De warme stem komt dus van een opname die je zelf toevoegt.

**Tests**
- `e2e-l.cjs`: 36/36 geslaagd, twee keer gedraaid.
- Alle andere suites slagen.
- Gerepareerd: een link in een melding had in donkere modus te weinig contrast, en knop-links zagen eruit als onderstreepte tekst.

## Update: Voorlezen met de stem van je telefoon

- In elke sessie staat een knop **🔈 Voorlezen**. Die gebruikt de computerstem van je eigen apparaat, en dat staat er eerlijk bij: het is geen opname.
- Het begint pas als jij drukt.
  - Tussen de stappen zit een rustige pauze; hoe lang hangt af van het soort sessie.
  - Je kunt pauzeren, verdergaan en stoppen.
  - Ga je weg uit de sessie, dan stopt het voorlezen meteen.
- Onder "Stem en tempo" (ingeklapt) kies je de stem, het spreektempo en de pauzelengte. Die keuze wordt onthouden.
- De warmste stemmen (verbeterd, premium of natural) staan bovenaan en hebben een ★. Er staat een tip bij om op de iPhone gratis een betere Nederlandse stem te downloaden.
- Bij je eigen audio zonder bestand kan de geschreven versie ook worden voorgelezen.

**Tests**
- `e2e-m.cjs`: 18/18 geslaagd. Daarbij is de stem gesimuleerd, want de testbrowser heeft geen echte stemmen.
- De andere suites slagen nog.

**Grens:** hoe de stem klinkt, hangt af van je telefoon. Op een echt toestel heb ik het niet beluisterd.
