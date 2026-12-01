# Sklep internetowy — Aplikacja backendowa (Zadanie 3)

Aplikacja serwerowa udostępniająca REST API dla sklepu internetowego, napisana w Node.js (ES Modules) z wykorzystaniem Express.js oraz relacyjnej bazy danych SQLite (`better-sqlite3`).

## Wymagania

- Node.js (zalecana wersja LTS, np. 20.x lub 22.x)
- npm

## Instalacja i konfiguracja

1. Zainstaluj zależności:
   ```bash
   npm install
   ```

2. Skopiuj plik `.env.example` do `.env` (opcjonalnie dostosuj zmienne):
   ```bash
   cp .env.example .env
   ```

3. (Opcjonalnie) Wypełnij bazę przykładowymi produktami i zamówieniem:
   ```bash
   npm run seed
   ```
   > Uwaga: Struktura bazy danych oraz dane słownikowe (kategorie i stany zamówienia) są tworzone automatycznie przy starcie serwera lub uruchomieniu skryptu `seed`.

## Uruchomienie aplikacji

- Tryb produkcyjny:
  ```bash
  npm start
  ```
- Tryb deweloperski (z automatycznym przeładowaniem):
  ```bash
  npm run dev
  ```

Serwer domyślnie nasłuchuje na porcie `3000` (konfigurowalne przez zmienną `PORT` w `.env`).

## Testy automatyczne

Testy wykonują rzeczywiste żądania HTTP do aplikacji działającej na odizolowanej bazie danych w pamięci (`:memory:`):

```bash
npm test
```

## Dostępne endpointy API

### Produkty
- `GET /products` — lista wszystkich produktów
- `GET /products/:id` — szczegóły produktu
- `POST /products` — dodanie nowego produktu
- `PATCH /products/:id` — częściowa aktualizacja produktu

### Kategorie
- `GET /categories` — lista wszystkich kategorii

### Zamówienia
- `GET /orders` — lista zamówień (opcjonalne filtry: `?status=<id>&username=<nazwa>`)
- `GET /orders/:id` — szczegóły zamówienia wraz z pozycjami
- `POST /orders` — utworzenie nowego zamówienia (atomowo z pozycjami)
- `PATCH /orders/:id/status` — zmiana stanu zamówienia (`NIEZATWIERDZONE` -> `ZATWIERDZONE`/`ANULOWANE`, `ZATWIERDZONE` -> `ZREALIZOWANE`/`ANULOWANE`)

### Stany zamówienia
- `GET /order-statuses` — lista wszystkich stanów zamówienia
