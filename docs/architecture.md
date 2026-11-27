# Architektur für Bella Vista

- **Next.js mit App Router und TypeScript** bündelt Seiten und serverseitige Logik in einem Projekt. TypeScript prüft Datentypen bereits während der Entwicklung.
- **Tailwind CSS mit PostCSS** liefert die Basis für die Oberfläche. Die Gestaltungsrichtung steht in `docs/decisions.md`.
- **Prisma 7 und SQLite** speichern Daten lokal ohne eigenen Datenbankserver. Die Standarddatei ist `prisma/dev.db`. Die erste Migration legt die Reservierungstabellen und Beispieltische für beide Standorte an.
- **npm** installiert mit `npm ci` die im Lockfile festgehaltenen Versionen.

## Lokal starten

1. `npm ci` ausführen.
2. `npx prisma migrate dev` und `npx prisma generate` ausführen.
3. `npm run dev` starten.
4. [localhost:3000](http://localhost:3000) öffnen.

Die Standardadresse der Datenbank steht in `prisma.config.ts`. Für eine andere lokale Datei kann `.env.example` nach `.env` kopiert und `DATABASE_URL` angepasst werden. Änderungen am Datenmodell werden mit `npx prisma migrate dev` als Migration gespeichert.

Die Konfiguration orientiert sich an der [Prisma-Dokumentation für SQLite](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/sqlite) und der [Tailwind-Dokumentation für PostCSS](https://tailwindcss.com/docs/installation/using-postcss).

`npm test` führt die Reservierungstests mit einer separaten, temporären Datenbank aus.
