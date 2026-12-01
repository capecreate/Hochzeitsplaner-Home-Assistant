# Hochzeitsplaner für Home Assistant OS

Web-App für Gästeliste, Sitzplan, Checkliste, Dokumente, Gestaltung und Hochzeitstag. Das Gastformular ist optional.

1. In Home Assistant unter **Einstellungen → Apps → App-Store → ⋮ → Repositories** diese Quelle hinzufügen: https://github.com/capecreate/Hochzeitsplaner-Home-Assistant
2. **Hochzeitsplaner** installieren, starten und bei Bedarf **In Seitenleiste anzeigen** aktivieren.
3. Neue Ausgaben erscheinen als Update im App-Store. Die Projektdaten bleiben im privaten App-Datenordner.

Das Paket veröffentlicht standardmäßig keinen Gastport. Der Verwaltungszugang läuft über Home Assistant Ingress. Für ein öffentliches Rückmeldeformular ausschließlich den separaten Gastdienst (8100/tcp) über einen geeigneten HTTPS-Proxy bereitstellen.
