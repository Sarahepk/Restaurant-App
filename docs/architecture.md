# Architektur für Bella Vista

- **Next.js mit App Router und TypeScript** bündelt Seiten und serverseitige Logik in einem Projekt. TypeScript prüft Datentypen bereits während der Entwicklung.
- **Tailwind CSS mit PostCSS** liefert die Basis für die Oberfläche. Die Gestaltungsrichtung wird mit dem ersten Feature in `docs/decisions.md` festgehalten.
- **Prisma 7 und SQLite** speichern Daten lokal ohne eigenen Datenbankserver. Die Standarddatei ist `prisma/dev.db`. Das erste Feature mit Datenbankbedarf legt das fachliche Schema und die erste Migration an.
- **npm** installiert mit `npm ci` die im Lockfile festgehaltenen Versionen.

## Lokal starten

1. `npm ci` ausführen.
2. `npm run dev` starten.
3. [localhost:3000](http://localhost:3000) öffnen.

Die Standardadresse der Datenbank steht in `prisma.config.ts`. Für eine andere lokale Datei kann `.env.example` nach `.env` kopiert und `DATABASE_URL` angepasst werden. Sobald das erste Datenmodell vorliegt, werden Änderungen mit `npx prisma migrate dev` als Migration gespeichert.

Die Konfiguration orientiert sich an der [Prisma-Dokumentation für SQLite](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/sqlite) und der [Tailwind-Dokumentation für PostCSS](https://tailwindcss.com/docs/installation/using-postcss).
