# Sklep internetowy — aplikacja backendowa

REST API sklepu internetowego: Node.js (ES Modules), Express.js 5 i relacyjna baza SQLite (`better-sqlite3`).

## Uruchomienie

1. Zainstaluj zależności (Node.js w wersji LTS):
   ```bash
   npm install
   ```
2. Skopiuj `.env.example` do `.env` i uzupełnij:
   - `JWT_SECRET`: dowolny długi losowy tekst (wymagany);
   - `SEED_EMPLOYEE_PASSWORD`, `SEED_CLIENT_PASSWORD`: hasła kont demonstracyjnych;
   - `LLM_API_KEY`: klucz Google Gemini z <https://aistudio.google.com/apikey> (tylko dla opisu SEO).
3. Utwórz bazę danych i konta `pracownik` (PRACOWNIK) i `jan_kowalski` (KLIENT):
   ```bash
   npm run seed
   ```
   Tabele oraz dane słownikowe (kategorie, stany zamówienia, role) są tworzone automatycznie, także przy starcie serwera.
4. Uruchom serwer (port z `PORT`, domyślnie 3000):
   ```bash
   npm start
   ```
5. Dodaj przykładowe produkty przez `POST /init` jako pracownik (opis w sekcji D3).

Testy automatyczne działają na osobnej bazie w pamięci i nie wymagają `.env` ani klucza API:
```bash
npm test
```

## Struktura projektu

```text
src/
  routes/        adresy endpointów i uprawnienia
  controllers/   obsługa żądań HTTP (odczyt parametrów, kod odpowiedzi)
  services/      logika biznesowa i walidacja
  repositories/  zapytania SQL
  middleware/    uwierzytelnianie (JWT) i obsługa błędów
  clients/       komunikacja z modelem językowym
  db/            tworzenie tabel, dane słownikowe, seed
tests/           testy wykonujące prawdziwe żądania HTTP
examples/        przykładowe pliki produktów dla POST /init
```

## Endpointy

| Metoda i adres | Opis | Dostęp |
|---|---|---|
| `POST /login` | logowanie, zwraca token JWT | wszyscy |
| `GET /products`, `GET /products/:id` | lista produktów / jeden produkt | wszyscy |
| `POST /products` | dodanie produktu | PRACOWNIK |
| `PATCH /products/:id` | zmiana wybranych pól produktu | PRACOWNIK |
| `POST /products/:id/seo-description` | propozycja opisu SEO (D1) | PRACOWNIK |
| `POST /init` | dodanie produktów z JSON lub CSV (D3) | PRACOWNIK |
| `GET /categories` | lista kategorii | wszyscy |
| `GET /order-statuses` | lista stanów zamówienia | wszyscy |
| `GET /orders?status=id&username=nazwa` | lista zamówień (filtry opcjonalne) | KLIENT (tylko własne), PRACOWNIK |
| `GET /orders/:id` | zamówienie z pozycjami | KLIENT (tylko własne), PRACOWNIK |
| `POST /orders` | złożenie zamówienia | KLIENT |
| `PATCH /orders/:id/status` | zmiana stanu zamówienia | PRACOWNIK |
| `POST /orders/:id/opinions` | dodanie opinii (D4) | KLIENT (tylko do własnego zamówienia) |
| `GET /orders/:id/opinions` | opinia zamówienia (D4) | KLIENT (tylko własne), PRACOWNIK |

Błędy są zwracane w formacie Problem Details (RFC 9457), a przy błędach walidacji z polem `field`:
```json
{ "type": "about:blank", "title": "Unprocessable Entity", "status": 422,
  "detail": "Cena jednostkowa produktu musi być liczbą większą od zera.", "field": "unitPrice" }
```

## Zamówienia

- Cena pozycji jest kopiowana z bazy w chwili złożenia zamówienia, a nie przyjmowana od klienta. Późniejsza zmiana ceny produktu nie zmienia zamówienia ani jego wartości `totalPrice`.
- Zamówienie z pozycjami zapisywane jest w jednej transakcji.
- Nowe zamówienie ma stan NIEZATWIERDZONE, a nazwa użytkownika pochodzi z tokenu.
- Dozwolone zmiany stanu: NIEZATWIERDZONE → ZATWIERDZONE / ANULOWANE oraz ZATWIERDZONE → ZREALIZOWANE / ANULOWANE. Inne zmiany dają `409`. Datę zatwierdzenia ustawia serwer.

```bash
curl -X POST http://localhost:3000/orders -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "email": "jan@example.com", "phone": "600700800",
        "items": [ { "productId": 1, "quantity": 2 }, { "productId": 2, "quantity": 1 } ] }'

curl -X PATCH http://localhost:3000/orders/1/status -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{ "statusId": 2 }'
```

## D1 — opis SEO z modelu językowego

`POST /products/:id/seo-description` wysyła dane produktu z bazy do modelu (domyślnie Google Gemini przez API zgodne z OpenAI) i zwraca `{ productId, seoDescription }`.

- Model musi zwrócić JSON `{"html": "..."}`. Serwer to sprawdza, a HTML oczyszcza biblioteką `sanitize-html`. Zostają tylko tagi `h2, h3, p, ul, ol, li, strong, em, br`, bez atrybutów.
- Opis **nie jest zapisywany** w bazie. Aby go użyć, klient wysyła go przez `PATCH /products/:id`.
- Błąd lub niepoprawna odpowiedź modelu dają `502`, a brak klucza API daje `503`. Klucz jest tylko w `.env` na serwerze.

## D2 — logowanie i uprawnienia (JWT)

```bash
curl -X POST http://localhost:3000/login -H "Content-Type: application/json" \
  -d '{ "username": "pracownik", "password": "<hasło z .env>" }'
# → { "token": "eyJ...", "user": { "id": 1, "username": "pracownik", "role": "PRACOWNIK" } }
```

- Token jest ważny 1 godzinę i przesyła się go w nagłówku `Authorization: Bearer <token>`.
- Hasła są przechowywane jako hashe bcrypt.
- `401`: brak tokenu, token niepoprawny lub wygasły.
- `403`: zła rola albo cudze zamówienie.

## D3 — inicjalizacja produktów (`POST /init`)

Przyjmuje tablicę JSON (`Content-Type: application/json`) lub plik CSV (`Content-Type: text/csv`) z nagłówkiem `name,description,unitPrice,unitWeight,categoryId`.

### Pokaz importu jedną komendą

Przygotowanie, jeśli w bazie są już produkty (usuwa bazę i tworzy ją od nowa z kontami):

```bash
rm -rf data && npm run seed && npm start
```

W **drugim terminalu**, w katalogu projektu, uruchom poniższą komendę. Loguje się jako `pracownik` (hasło czyta z `SEED_EMPLOYEE_PASSWORD` w `.env`) i wysyła plik [examples/products.csv](examples/products.csv):

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/login -H "Content-Type: application/json" -d "{\"username\":\"pracownik\",\"password\":\"$(grep ^SEED_EMPLOYEE_PASSWORD= .env | cut -d= -f2-)\"}" | node -pe 'JSON.parse(require("fs").readFileSync(0)).token') && curl -X POST http://localhost:3000/init -H "Authorization: Bearer $TOKEN" -H "Content-Type: text/csv" --data-binary @examples/products.csv
```

Wynik: `{"inserted":6}`. Ponowne uruchomienie tej samej komendy zwraca `409`, bo produkty już są w bazie. Dodane produkty pokazuje `curl http://localhost:3000/products`.

Plik jest wysyłany w ciele żądania, a format serwer rozpoznaje po nagłówku `Content-Type`. Opcja `--data-binary` wysyła plik bez zmian, a zwykłe `-d` usunęłoby znaki nowej linii.

### Zasady

- `409`: w bazie są już produkty.
- Każdy produkt jest walidowany jak w `POST /products`. Przy pierwszym błędzie lub duplikacie nazwy zwracane jest `422` i **nie jest dodawany żaden produkt**.
- Wszystkie produkty zapisywane są w jednej transakcji.

## D4 — opinie do zamówień

`POST /orders/:id/opinions` z ciałem `{ "rating": 5, "content": "Szybka wysyłka" }`:

- `rating`: liczba całkowita 1–5; `content`: niepusty tekst. Datę ustawia serwer.
- Opinię można dodać tylko do zamówienia ZREALIZOWANEGO lub ANULOWANEGO i tylko jedną (inaczej `409`).
- Dodaje ją tylko klient, który złożył zamówienie. Pracownik widzi wszystkie opinie.
- `GET /orders/:id/opinions` zwraca opinię albo `404`, jeśli jej nie ma.
