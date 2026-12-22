# Backlog für Bella Vista

Die Phasen 1 bis 3 folgen den Prioritäten P1 bis P3 der [SPEC.md](../SPEC.md). „Offen“ in der Spalte Phase bedeutet, dass die Einordnung noch aussteht. Die Verweise F-01 bis F-12 in der Spalte Name beziehen sich auf die funktionalen Anforderungen der SPEC.

| ID | Name | Phase | Status | BR/Entitäten |
| --- | --- | --- | --- | --- |
| F-001 | Reservierung erfassen und Tische zuweisen – Standort und Herkunft (Telefon oder Google) erfassen, passende Tische ohne Doppelbuchung zuweisen und die Reservierung in der gemeinsamen Übersicht wiederfinden (F-01, F-02, F-05) | 1 | fertig | Keine BR. E1 Standort, E2 Tisch, E3 Reservierung, E4 Gast/Kunde (optional) |
| F-002 | Spontangäste platzieren – freie Tische je Standort mobil prüfen, Walk-in erfassen, Tische ohne Doppelbuchung zuweisen und die neue Belegung einsehen (F-02 bis F-05) | 1 | fertig | Keine BR. E1 Standort, E2 Tisch, E3 Reservierung, E4 Gast/Kunde (optional) |
| F-003 | Reservierungen zum Termin abwickeln – Ankunft erfassen oder bei Nichterscheinen nach zwei Stunden die automatische Tischfreigabe in der Belegungsübersicht sehen (F-03, F-04) | 1 | fertig | BR-04. E1 Standort, E2 Tisch, E3 Reservierung |
| F-004 | Speisekarte je Standort pflegen – verfügbare Gerichte festlegen, Standardpreise bei Bedarf überschreiben und die fertige Standortkarte einsehen (F-08) | 2 | fertig | BR-03. E1 Standort, E7 Gericht |
| F-005 | Tischbestellung aufnehmen und abrechnen – verfügbare Gerichte mit Mengen und Bedienung erfassen, den Bestellstatus verfolgen und die Zahlung mit Zahlungsart dokumentieren (F-06, F-07) | 2 | fertig | BR-03. E1 Standort, E2 Tisch, E5 Mitarbeiter, E6 Bestellung, E7 Gericht |
| F-006 | Stammgastbesuche zählen und Bella-Card-Rabatt anwenden – Gäste per Name oder Telefonnummer finden, Besuche über Bestellungen oder manuell bei Walk-ins zuordnen und nach zehn gezählten Besuchen standortübergreifend 15 % Rabatt anwenden (F-09, F-10) | 3 | fertig | BR-01, BR-02. E1 Standort, E2 Tisch, E4 Gast/Kunde, E6 Bestellung |
| F-007 | Cateringauftrag von der Anfrage bis zur Bezahlung bearbeiten – Auftrag und Menü erfassen, Angebot mit Preis pro Person erstellen und überarbeiten, offene Lieferfragen einsehen sowie Lieferung, Anzahlung und Restzahlung dokumentieren (N-01, F-11) | Offen | offen | Keine BR. E4 Gast/Kunde, E8 Cateringauftrag |
| F-008 | Schließzeiten je Standort planen – Restaurantschluss festlegen und in der Standortübersicht prüfen, wann die Küche 30 Minuten zuvor schließt (F-12) | Offen | offen | BR-05. E1 Standort |

Die SPEC führt den Doppelbuchungsschutz als funktionale Anforderung. Die offenen Fragen zur Reservierungsdauer, zur Übernahme von Google-Anfragen und zur Erkennung von Nichterscheinen gehören zu den jeweiligen Abläufen. Für die Schichtplanung fehlen in der SPEC noch die Angaben für einen vollständigen Ablauf.
