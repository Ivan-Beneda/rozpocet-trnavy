# Koľko išlo na dopravu v Trnave?

Pri porovnaní plnenia rozpočtu rozhoduje základ. V [rozklade dopravy za rok 2025](https://ivan-beneda.vezen.chatgpt.site/play/rozpocet-trnavy/?lang=sk&view=changes&year=2025&group=programme&focus=transport) nechaj vybrané bežné a kapitálové výdavky.

| Fáza | Suma v exporte |
| --- | ---: |
| Schválené | 11 707 198,00 € |
| Upravené | 14 235 526,85 € |
| Skutočnosť | 12 635 963,00 € |

1. Pri voľbe **Schválené → Upravené** dávajú zvýšenia 2 813 440,83 € a zníženia −285 111,98 €. Čistá zmena je +2 528 328,85 €. Kontrolný rozdiel je nula.
2. Voľba **Upravené → Skutočnosť** ukazuje −1 599 563,85 €. Z toho skupina `K / 04 / 710` tvorí −1 556 255,45 €. Detail odčítava 7 118 968,00 € od 5 562 712,55 €.
3. Pri **Schválené → Skutočnosť** je rozdiel +928 765,00 €. Najviac k nemu prispeli bežné transfery v ekonomickej oblasti.
4. Výber otvor cez **Vývoj kategórie** v ročnom prehľade. Klávesy ← a → posúvajú zameranie. Home a End preskočia na prvý a posledný rok so záznamom. Na výber roka použi Enter.

![Výdavky na dopravu a príslušné skupiny](preview.webp)

## Čo znamená kľúč v CSV

Vyber pri doprave kapitálovú skupinu 710. Tlačidlo **Všetky skupiny CSV** stiahne všetkých osem skupín vrátane dvoch s nulovým rozdielom v kroku Upravené → Skutočnosť. Stĺpec **Kľúč skupiny** spája detail a export.

| Časť `V/K/04/710/transport` | Význam |
| --- | --- |
| V | Výdavky |
| K | Kapitálové výdavky |
| 04 | Ekonomická oblasť podľa funkčnej klasifikácie |
| 710 | Obstarávanie kapitálových aktív, v aplikácii skrátené na Obstaranie majetku |
| transport | Program Doprava |

Suma spája 76 zdrojových riadkov. Z názvu skupiny sa nedá určiť konkrétny dodávateľ, faktúra ani príčina odchýlky. V [súhrne](../web/budget.json) nie sú pôvodné názvy položiek ani ich identifikátory. Ak za rok chýbajú záznamy, rozhranie to uvedie výslovne. Skutočnosť budúcich období zostáva v CSV prázdna.

## Kontrola inej úrovne údajov

V časti **Programy v správe 2025** zvoľ skutočnosť a bežné aj kapitálové výdavky. Vyber **Odpadové hospodárstvo** a skontroluj [stranu 132](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=132). Súčet exportu je 6 216 308,12 €. Správa uvádza celkovú sumu 6 258 261 €. Rozdiel po zaokrúhlení exportu je −41 953 €. Samostatne zaokrúhlené čiastky v správe by spolu vyšli o jedno euro vyššie. Preto porovnanie používa priamo jej spoločný súčet.

Správa sa môže vzťahovať aj na ďalšie organizácie. Rozdiel medzi zdrojmi sám osebe nedokazuje chybu ani úsporu. Pri samostatnom porovnaní na [strane 35](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=35) sú bežné výdavky za samotné mesto o 48 467,07 € vyššie ako v exporte. Príčina nie je potvrdená. Rozdiel sa nepriraďuje jednotlivým programom.

![Kontrola súm na desiatich stranách správy](report.webp)

**Tlačiť** v okne porovnania vytlačí zvolenú fázu pre všetkých desať programov. Tlač z rozkladu obsahuje všetky skupiny výberu, vrátane skupín na ďalších stranách. Tlačidlom **Zdieľať** vytvoríš odkaz na výber, fázu a označenú skupinu. Pri zablokovanej schránke skopíruj adresu z poľa ručne.

## Podklady a hranice použitia

Podklady boli overené 28. decembra 2026. Snímka otvorených údajov je z 12. decembra 2026. Údaje z roku 2026 sú priebežné a roky 2027 a 2028 obsahujú plány.

- [Mesto Trnava, Programový rozpočet](https://opendata.trnava.sk/sk/dataset/programovy-rozpocet) uvádza denné aktualizácie a poslednú úpravu katalógu 14. októbra 2026. Zdroj je spracovaný, zoskupený a preložený pod licenciou [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Agregátor](../aggregate.py) počíta v centoch.
- [Záverečný účet mesta](https://www.trnava.sk/stranka/zaverecny-ucet-mesta) odkazuje na [správu za rok 2025](https://www.trnava.sk/content/files/transparentnost/zaverecnyucet2025_hodnotiaca%20sprava2025.pdf#page=1). Strany 1 a 2 uvádzajú zasadnutie z 28. apríla 2026 a uznesenie č. 1008/2026. V metadátach PDF ostalo slovo *Návrh*. [Kontrolný skript](../tests/report_check.py) overí zhodu súboru a všetkých 90 hodnôt z [porovnávacej tabuľky](../web/programmes.js).
- [Vysvetlivky MF SR](https://mfsr.sk/sk/financie/verejne-financie/regulacny-komplex-pravnych-noriem-metodickych-postupov-z-oblasti-rozpoctoveho-procesu/rozpoctova-klasifikacia/metodicke-usmernenie-mf-sr-vysvetlivky-k-ekonomickej-klasifikacii-rozpoctovej-klasifikacie/) spresňujú ekonomickú klasifikáciu. Pomenovania sú v používateľskom rozhraní zámerne kratšie.
- [Dizajn manuál Trnavy](https://www.trnava.sk/content/files/podstr/Dizajn_Manual_TT_2025.pdf#page=14) je podkladom pre kráľovskú modrú a zlatú. [Pravidlá ONS pre grafy](https://service-manual.ons.gov.uk/data-visualisation/chart-types/bar-charts) a [osi](https://service-manual.ons.gov.uk/data-visualisation/guidance/axes-and-gridlines) viedli k spoločnej mierke so stredom v nule. Každú hodnotu možno [čítať aj bez grafu](https://www.w3.org/WAI/tutorials/images/complex/). Výber skupiny a kroku funguje [bez ťahania prvkov](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html).

Nezávislá štúdia v portfóliu Ivana Benedu s asistenciou AI. Mesto ju neprevádzkuje. [Podrobnosti, licencie písiem a overenie](../README.md).
