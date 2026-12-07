# EGYF vizsga – online tesztfelület

Egységes Gyalogostiszti Felkészítés (EGYF) – szakasz fázis, írásbeli vizsga. Next.js (App Router) + Supabase (Postgres RPC) + Vercel.

## Működés
- **Belépés:** a vizsgázó csak a nevét adja meg.
- **Teszt:** 84 kérdésből véletlenszerűen 40 (kérdés- és válaszsorrend is véletlenszerű). Kérdéstípusok: egy helyes válasz, több helyes válasz, sorrendezés (+ 1 képes kérdés).
- **Pontozás:** egy helyes válaszos kérdés 1 pont; több helyes válasznál jó válaszonként 0,5 pont, téves jelölésenként −0,5 (kérdésenként min. 0); sorrendezés: hibátlan sorrend 1 pont.
- **Halasztás:** „Nem tudom – halasztás a végére” – a kérdés a sor végén újra előkerül; az összegzés listázza a megválaszolatlanokat.
- **Eredmény:** a befejezéskor jelenik meg a pontszám, a minősítés (**61%** az eredményességi szint) és a teljes kiértékelés/áttekintés a helyes megoldásokkal.
- **Mentés:** minden lépés automatikusan mentődik az adatbázisba (oldalfrissítés után a teszt folytatható).
- **Master felület:** `/master` – PIN-védett összesítés, részletes kiértékelés, kérdésstatisztika, **Excel (.xlsx)** és **PDF** export.

## Biztonság
A válaszkulcs és a pontozás az adatbázisban marad (`SECURITY DEFINER` RPC-k), a böngészőbe a teszt közben nem kerül helyes válasz. A táblák RLS-zártak, a böngésző csak az `egyf_*` függvényeket hívhatja. A master PIN hash-elve (bcrypt) van tárolva, hibás próbálkozásokra korlátozással (10 hiba / 10 perc).

## Telepítés
1. Supabase: `supabase/schema.sql`; a kérdésbank (`egyf_questions`) feltöltése és a master PIN beállítása a schema.sql végén leírtak szerint. A válaszkulcsot tartalmazó kérdésbank (`data/questions.json`, `supabase/seed.sql`) szándékosan nincs a repóban.
2. Környezeti változók (Vercel): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (lásd `.env.example`).
3. `npm install && npm run dev`

Forrás: a javított DOCX kérdésbank (a zöld kiemelésű válaszok a helyesek); a válaszkulcs csak az adatbázisban van.

Verzió: 1.0.0 · 2026-12-07
