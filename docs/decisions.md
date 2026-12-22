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

## 2026-12-06 · F-003 · Ankunft und automatische Tischfreigabe

- Das Team kann die Ankunft ab der gebuchten Uhrzeit und bis zum Ablauf der Zwei-Stunden-Frist bestätigen. Walk-ins gelten beim Erfassen als angekommen.
- Nach zwei tatsächlich verstrichenen Stunden ohne bestätigte Ankunft erscheint „Nicht erschienen“, und die App gibt noch blockierte Tische frei (BR-04). Eine frühere gebuchte Endzeit gibt die Tische bereits zu diesem Zeitpunkt frei, damit Anschlussbuchungen wie geplant beginnen können.
- Bereits beendete Telefon- und Google-Reservierungen wurden mit dem Status „Beendet · Ankunft unbekannt“ übernommen, weil damals keine Ankunft erfasst werden konnte. Ihre Tischzuweisungen bleiben erhalten.
- Die sichtbare Belegungsübersicht aktualisiert sich alle 15 Sekunden, damit das Team freie Plätze ohne manuelles Neuladen erkennt. Die manuelle Browserprüfung bestätigte sowohl die automatische Freigabe als auch diese Aktualisierung.
- Alle 16 automatisierten Tests waren erfolgreich, darunter vier zu BR-04 sowie die bisherigen Prüfungen für F-001 und F-002.

## 2026-12-14 · F-004 · Speisekarte je Standort

- Das Team pflegt jedes Gericht einmal und legt für Kreuzberg und Spandau getrennt fest, ob es auf der Karte erscheint. Ein Standortpreis überschreibt den Standardpreis nur am jeweiligen Standort. Wird der Standortpreis entfernt, gilt wieder der aktuelle Standardpreis (BR-03).
- Da Spandau baulich keine Grillgerichte anbieten kann, sperrt die App diesen Standort für die Kategorie „Grillgerichte“. Sie prüft die Einschränkung bei der Auswahl, beim Speichern und beim Anzeigen der Karte.
- Die manuelle Browserprüfung bestätigte das Anlegen und Bearbeiten von Gerichten, die standortabhängigen Preise, den Rückfall auf den Standardpreis und den Ausschluss von Grillgerichten in Spandau.
- Alle 22 automatisierten Tests bestanden, darunter sechs zur Speisekarte und 16 zu F-001 bis F-003. Auch die TypeScript-Prüfung war erfolgreich.
- Für den Produktionsbuild verwendet `npm run build` jetzt Webpack (`next build --webpack`). Turbopack konnte in der Prüfumgebung bei der CSS-Verarbeitung keinen lokalen Port öffnen. Mit Webpack lief der Build erfolgreich durch. Die Portbeschränkung besteht weiterhin. Der Entwicklungsserver (`npm run dev`) verwendet unverändert Turbopack.

## 22.12.2026 – F-005 Tischbestellungen und Abrechnung

- Eine Bestellung durchläuft Offen → Serviert → Bezahlt → Fertig. Wie freigegeben bedeutet „Fertig“, dass die bezahlte Bestellung abgeschlossen und archiviert ist. Sie bleibt über den Statusfilter einsehbar. Das Team kann die Zahlung so getrennt vom Abschluss dokumentieren.
- Beim Speichern prüft die App Tisch, Standort und alle Positionen gemeinsam gegen die aktuelle Standortkarte (BR-03). Bei geänderter Verfügbarkeit oder abweichendem Preis muss die Bedienung die Auswahl neu prüfen. Gespeichert werden der damalige Name, der gültige Einzelpreis in Cent und die Menge. Daraus ergibt sich auch nach Kartenänderungen der ursprüngliche Rechnungsbetrag.
- Bar- und Kartenzahlungen werden einmalig für die gesamte Bestellung erfasst. Mehrere Bestellungen pro Tisch bleiben getrennt. Service A und Service B sind fiktive Bedienungen.

### Prüfergebnisse zu F-005

- Alle 23 automatisierten Tests bestanden, einschließlich der 22 bisherigen Tests für F-001 bis F-004. Der neue Test prüfte unter anderem ungültige Statuswechsel und doppelte Zahlungen.
- Die Tests bestätigten die Einhaltung von BR-03. Der Server lehnte Bestellungen mit nicht verfügbaren Gerichten oder falschen Preisen vollständig ab. Für die Abrechnung galt der Standortpreis zum Bestellzeitpunkt, ohne Preisüberschreibung der Standardpreis. Spätere Änderungen an der Speisekarte ließen den Rechnungsbetrag unverändert.
- Die manuelle Browserprüfung von F-005 war erfolgreich. Auch der automatisierte Browserdurchlauf bestätigte den gesamten Ablauf von der Aufnahme bis zur Archivierung auf dem Desktop (1.280 Pixel Breite, Kartenzahlung) und mobil (375 Pixel Breite, Barzahlung). In beiden Fällen zeigte das Archiv für zwei Gerichte zu je 13,50 € den korrekten Gesamtbetrag von 27,00 € und die gewählte Zahlungsart.
- Der Produktionsbuild mit `npm run build` war erfolgreich.
