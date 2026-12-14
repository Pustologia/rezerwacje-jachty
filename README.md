# Rezerwacje jachtów – MVP

System rezerwacji jachtów dla czarterów z Portu Bocianie Gniazdo (Ryn): strona dla klienta (mobile-first) i panel armatora działający na telefonie jako aplikacja (PWA).

## Co jest w MVP

**Klient**
- Wyszukiwarka: tydzień w sezonie (sobota–sobota) albo dowolne dni poza sezonem, liczba osób.
- Flota z filtrami, karta jachtu z cennikiem i kalendarzem wolnych terminów (cena przy każdym dniu).
- Formularz rezerwacji: dodatki, dane, akceptacja warunków, pełna cena przed rezerwacją.
- Rezerwacja trzyma termin jako **opcję 48 h**; potem automatycznie wraca do puli.
- Strona „Moja rezerwacja” (link z maila, bez hasła): status, płatności, umowa PDF.

**Panel armatora** (`/admin`, instalowany na telefonie: „Dodaj do ekranu głównego”)
- Plan dnia: odbiory, zwroty, opcje czekające na wpłatę.
- Kalendarz floty ze statusami: niepotwierdzona / potwierdzona / opłacona / blokada serwisowa.
- Rezerwacja: zmiana statusu, jachtu i terminu (system nie pozwoli na kolizję), przeliczenie ceny, przedłużenie opcji, mail do klienta o zmianie, historia zmian, księgowanie wpłat.
- Ręczne rezerwacje (np. telefoniczne) i blokady serwisowe.
- Karta klienta: historia rejsów, liczba sezonów (rabat stałego klienta liczy się sam), notatki, patent, zgody.
- Raporty: przychód, obłożenie sezonu per typ, średnia długość rejsu, co klienci wyszukują (także terminy bez wyników).
- Poczta: podgląd wszystkich wysłanych maili.
- Role: właściciel (wszystko) i pracownik bazy (bez raportów).

**Fundamenty**
- Ochrona przed podwójną rezerwacją w bazie: ograniczenie `EXCLUDE` w PostgreSQL na (jacht, zakres nocy); dzień zwrotu jest wolny dla kolejnego czarteru.
- Reguły terminów i ceny liczone po stronie serwera (klient nie może ich obejść).
- Cennik: 10 okresów, cena za każdą noc wg okresu, dopłata za krótki czarter, rabaty sumowane z limitem (10%, kursanci 15%, długie weekendy 5%).
- Płatności: warstwa `PaymentProvider` gotowa pod Przelewy24 / PayU / Stripe; dziś przelew tradycyjny + księgowanie w panelu.
- Maile przez dowolny SMTP (np. Brevo); bez SMTP trafiają tylko do zakładki „Poczta”.

## Placeholdery i założenia do potwierdzenia

| Co | Stan |
|---|---|
| Zaliczka | 30% (ustawienie `advancePercent`) – placeholder |
| Termin dopłaty, zasady rezygnacji, treść umowy i OWU | `[PLACEHOLDER]` w umowie PDF i mailach |
| Dopłata za czarter do 4 dób | 20% – placeholder (dziś 5–60% ustalane indywidualnie) |
| Okresy cenowe 2027 | z cennika 2026, granice w sezonie przesunięte na soboty 2027 (19.06, 26.06, 14.08, 28.08) |
| Oferta online | 3 typy (`prisma/fleet.ts`): Antila 24.4 VIP 2017–2019 (8 szt.), Antila 27 VIP 2013–2015 (10 szt.), Antila 30 VIP 2020–2021 (4 szt.); pozostałe typy seed ukrywa |
| Nazwy egzemplarzy | kolejne litery: „Antila 27 A…J” |
| Kaucja | 1000 zł (24.4); 1500 zł (27, 30) |
| Sprzątanie > 9 m | Antila 30 |
| Ceny dodatków spoza cennika (pościel, ponton, SUP, skiper) | „do ustalenia” |
| Dane firmy (nazwa, NIP, konto, telefon) | zmienne `COMPANY_*` |

## Strony jachtów i przydział egzemplarzy

- Każdy typ ma ten sam układ: zdjęcie, liczba osób na wierzchu, jedno zdanie „dla kogo”, 4 kluczowe dane, wyposażenie, opis w sekcjach **Na wodzie / Kokpit i pokład / Wnętrze**, tabela 13 parametrów, warunki, cennik. Treści i parametry: `prisma/fleet.ts`, zdjęcia: `public/jachty/`.
- Klient rezerwuje **typ**, a system sam wybiera egzemplarz metodą „dopasuj ciasno” (`src/lib/domain/allocation.ts`): rezerwacja trafia na jacht, do którego najlepiej przylega, żeby wolne terminy zostawały w całości na innych. Admin może potem przenieść rezerwację na inny egzemplarz.
- Kalendarz floty grupuje egzemplarze po typie i pokazuje, ile jachtów danego typu jest wolnych każdej nocy.

## Uruchomienie lokalne

Wymagania: Node 22, PostgreSQL 16.

```bash
cp .env.example .env          # ustaw DATABASE_URL (SESSION_SECRET opcjonalny)
npm install
npx prisma migrate deploy
npm run db:seed                # flota, cennik 2027, dodatki, konto admina
npm run db:demo                # (opcjonalnie) przykładowe rezerwacje do pokazania
npm run dev
```

Panel: http://localhost:3000/admin, login `admin@example.com` / `zmien-to-haslo` (zmień przez `SEED_ADMIN_EMAIL` i `SEED_ADMIN_PASSWORD` przed seedem na produkcji).

Testy: `npm test` (logika), a z bazą testową: `TEST_DATABASE_URL=postgresql://.../jachty_test npm test`.

## Podgląd w internecie (Vercel + Neon, za darmo)

1. vercel.com → zaloguj się przez GitHub → Add New → Project → wybierz `rezerwacje-jachty` (gałąź do podglądu ustawisz w Settings → Git).
2. Przed „Deploy” dodaj zmienne (Production i Preview): `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (hasło admina – ustawiane przy każdym wdrożeniu, tak się je zmienia), `DEMO_DATA=1` (przykładowe rezerwacje). `SESSION_SECRET` jest opcjonalny: bez niego klucz sesji generuje się sam w bazie.
3. Po pierwszym wdrożeniu: zakładka Storage → Create Database → Neon (Postgres) → Connect (ustawia `DATABASE_URL`) → Deployments → Redeploy.

Build sam uruchamia migracje, dane startowe i (z `DEMO_DATA=1`) dane demo – skrypt `scripts/prepare-db.mjs`.

## Zadania cykliczne

`GET /api/cron/codziennie` z nagłówkiem `Authorization: Bearer $CRON_SECRET`:
- co godzinę: wygasza opcje bez wpłaty,
- rano z `?podsumowanie=1`: mail do biura z planem dnia.

## Zmienne środowiskowe

Zobacz `.env.example`. Dodatkowo: `SMTP_URL`, `MAIL_FROM`, `ADMIN_NOTIFY_EMAIL`, `APP_URL`, `COMPANY_NAME`, `COMPANY_LEGAL`, `COMPANY_PHONE`, `COMPANY_EMAIL`, `COMPANY_BANK`, `PAYMENT_PROVIDER`.

## Technologia

Next.js 16 (App Router, Server Actions), React 19, Tailwind 4, Prisma 6 + PostgreSQL, pdfkit (umowa), nodemailer, Vitest.
