# Entscheidungen

## 2026-11-27 · F-001 · Reservierungen

- Die Oberfläche nutzt warme Cremeflächen, Tannengrün für Aktionen, Instrument Serif für Titel und DM Sans für Bedienelemente. Die Tagesübersicht gliedert Buchungen nach Standort und bleibt auch auf schmalen Bildschirmen lesbar.
- Das Team trägt Ankunft und Ende pro Reservierung in Berliner Ortszeit ein. Beide Zeiten liegen am selben Kalendertag. Ein Tisch kann unmittelbar ab der Endzeit wieder vergeben werden. Eine Reservierung kann mehrere Tische desselben Standorts belegen, wenn deren Plätze für die Gruppe ausreichen.
- Telefon- und Google-Reservierungen werden manuell erfasst. Ein optionaler Gastname dient der Wiedererkennung in der Übersicht.
- Die erste Migration richtet beide Standorte mit fiktiven Tischen und Kapazitäten für die lokale Nutzung ein. Die tatsächlichen Tischpläne sind noch offen.
- Die Datenbank prüft Tischzuweisungen beim Speichern erneut, damit auch zwei gleichzeitig abgeschickte Buchungen denselben Tisch nicht für überschneidende Zeiten vergeben können.
- Alle fünf automatisierten Reservierungstests und die TypeScript-Prüfung waren erfolgreich. Im Probelauf ließen sich Buchungen für beide Standorte speichern und wiederfinden. Eine überlappende Buchung wurde abgewiesen.

## 2026-12-04 · F-002 · Spontangäste

- Die Belegungsübersicht zeigt pro Standort die zur angezeigten Berliner Uhrzeit freien und belegten Tische sowie die freien Sitzplätze. Sie lädt nach dem Speichern neu und kann direkt aktualisiert werden.
- Ein Walk-in beginnt beim Speichern zur aktuellen Berliner Ortszeit und kann ohne Gastnamen erfasst werden. Das Team trägt das geplante Ende ein, damit der Doppelbuchungsschutz auch spätere Reservierungen berücksichtigt.
- Das Team hat die mobile Ansicht manuell im Browser geprüft und bestätigt, dass alle Funktionen von F-002 funktionieren. Alle elf automatisierten Tests und die TypeScript-Prüfung waren erfolgreich.
