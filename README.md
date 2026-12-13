# Grant DEVELOP: decont și memoriu

Aplicație web care completează automat **Decontul de cheltuieli** și **Memoriul justificativ (Grant DEVELOP, Universitatea de Vest din Timișoara)** pornind de la facturi, chitanțe și dovezi de plată.

Funcționează în browser, pe calculator și pe telefon. Nu are nevoie de cont și nu trimite actele nicăieri: totul se procesează local, în browser.

## Ce face
- **Importă acte:** PDF (cu text sau scanate), poze, Word `.docx`, arhive `.zip`, e-Factura XML.
- **Extrage** felul actului, emitentul, numărul, data, suma și moneda (citire automată + OCR pentru scanări). Fiecare rând se poate corecta.
- **Convertește EUR / USD în lei** la cursul BNR din ziua actului (dacă e zi nelucrătoare, ultimul curs publicat). Cursurile 2025–2026 sunt incluse; pentru alte date se poate importa XML-ul anual de la [curs.bnr.ro](https://curs.bnr.ro/files/xml/years/nbrfxrates2026.xml) sau se scrie cursul manual.
- **Completează Decontul** (față + borderou, total în cifre și în litere).
- **Completează Memoriul justificativ** pe șablonul oficial și redactează **Avizul de oportunitate** (maximum o pagină).
- **Descarcă** ambele documente în format Word `.docx`.

Șablonul memoriului se ia de pe [pagina UVT pentru cercetători](https://uvt.ro/cercetare/cercetare-si-inovare/anunturi-si-resurse-pentru-cercetatorii-din-uvt/). Când apare o versiune nouă, se încarcă în aplicație cu butonul „Încarcă memoriul nou”.

## Cum se folosește
Deschide `index.html` (sau linkul GitHub Pages al proiectului) și urmează pașii: **Acte → Borderou → Date personale → Memoriu și aviz → Descarcă**.

## Avizul de oportunitate: fără AI sau cu AI
- **Fără AI:** butonul „Completează automat” scrie avizul după un model fix, din datele introduse.
- **Cu AI (opțional):** în secțiunea Aviz, deschide „Scrie avizul cu AI folosind cheia ta Anthropic” și lipește o cheie API proprie (de la [console.anthropic.com](https://console.anthropic.com/settings/keys)). Apoi „Redactează cu AI” cere textul de la Claude.
  - Cheia se păstrează **doar în browserul tău** (localStorage) și se trimite numai la `api.anthropic.com`. Nu ajunge în acest repository și nu o vede nimeni altcineva.
  - Costul (câțiva cenți pe aviz) se plătește din contul Anthropic al cheii. Fiecare utilizator are nevoie de cheia lui.
  - Nu salva cheia pe un calculator public; o ștergi oricând cu „Șterge cheia”.

## Structura
| Fișier | Rol |
|---|---|
| `index.html` | aplicația completă, într-un singur fișier (generată) |
| `src/index.html` | interfața |
| `src/core.js` | cursuri BNR, numere în litere, citirea actelor, completarea șabloanelor `.docx` |
| `src/templates.json` | șabloanele Word (Decont, Memoriu) pregătite pentru completare |
| `src/rates.txt` | cursuri BNR EUR/USD 2025–2026 |
| `src/prep_templates.py` | pregătește `templates.json` din fișierele `.docx` originale |
| `src/build_standalone.py` | generează `index.html` într-un singur fișier |

Regenerare după modificări: `python3 src/build_standalone.py index.html`

## Extindere
Documentele sunt definite în `DOCS` din `src/core.js`; un tip nou de document (declarație, ofertă) se adaugă cu un șablon în `templates.json` și o funcție care îi completează câmpurile.
