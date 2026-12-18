# 🌡️ Termik

Aplikacja HTML dla dzieci do nauki odczytywania wskazań termometru (°C).

## Jak uruchomić

Otwórz `index.html` w przeglądarce. Nie trzeba niczego instalować ani budować, działa też bez internetu.

## Co jest w środku

- **Poznaj**: dziecko przesuwa słupek (palcem, myszką albo przyciskami + i −) i widzi temperaturę z opisem (mróz, zimno, ciepło, upał…).
- **Odczytaj**: termometr pokazuje temperaturę, dziecko wybiera jedną z 4 odpowiedzi. Po błędzie dostaje podpowiedź, jak liczyć kreski.
- **Ustaw**: dziecko ustawia słupek na podaną temperaturę i sprawdza.

Trzy poziomy trudności:

| Poziom | Zakres | Kreski co |
|---|---|---|
| 🐣 Łatwy | 0–50 °C | 10 |
| 🦊 Średni | −20–40 °C | 5 |
| 🦉 Trudny | −30–50 °C | 1 |

Gra trwa 10 rund, gwiazdki za dobre odpowiedzi za pierwszym razem zapisują się w przeglądarce (`localStorage`). Dźwięki są generowane w przeglądarce i można je wyłączyć.

## Pliki

- `index.html`: struktura ekranów
- `style.css`: wygląd
- `app.js`: logika gry i rysowanie termometru (SVG)
