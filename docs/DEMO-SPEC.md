# Freshchoi demo – spec (bron: Kantex-x-Freshchoi-Voorstel-ordersysteem.pdf, nov 2026)

Context: ~100 klanten bestellen via WhatsApp/e-mail, 20 producten (Aziatische bladgroenten), 4 handmatige stappen (bericht → Excel per leverdag → papieren picklijst → bon in WeFact). Fouten: verkeerd artikel op pallet, verkeerde aantallen.

## Schermen (zoals in pitch)
1. Inbox (WhatsApp + e-mail) → AI-conceptorder (VO-xxxx), klant herkend op telefoonnummer, twijfel gemarkeerd ("Controleer aantal", voorstel o.b.v. laatste 4 orders). Knoppen: Vraag na bij klant / Regel aanpassen / Bevestig order.
2. Orderoverzicht per leverdag: day-chips, KPI's (orders, nog bevestigen, wordt gepickt, gereed), tabel (order, klant, kanaal, regels, colli, status, bon WeFact), totaal per product, "Vraag aandacht" (onduidelijk bericht, voorraadtekort). Picklijst afdrukken, nieuwe order, export Excel.
3. Pick-app (mobiel): locatie (K-02-04) + artikel + aantal, scan barcode, verkeerd artikel geweigerd, tekort melden, "Pallet gereed" bij n/n.
4. Orderdetail/facturatie: besteld vs gepickt, bon volgt pallet, tijdlijn, WeFact-koppelstatus (gesimuleerd in demo).
5. Excel-import (eenmalig) + export per leverdag.

Statussen: nog bevestigen → bevestigd → wordt gepickt (x/n) → gecontroleerd → bon aangemaakt.

## Demodata
Producten (20; ontbrekende namen aangevuld met realistische Aziatische groenten): Shanghai paksoi, Mini-paksoi, Choi sum, Kai lan, Ongchoi, Tongho, Chinese kool, Soja bean sprout, Paksoi, Bok choy, Gai choy, Yu choy, Taugé, Chinese bieslook, Lente-ui, Koriander, Thaise basilicum, Citroengras, Gember, Chinese aubergine. Eenheid doos (5 kg) e.d., locaties K-xx-xx, barcode per product, synoniemen (choisam, pakasi, ...).
Klanten: Toko Zuidplein, Restaurant Lange Muur, Toko Blaak, Wok Centrum, Restaurant Jade, Toko Kruiskade, Aziatische Supermarkt Delft, Oriental Market Schiedam, Groothandel Oost-West, Supermarkt Delft.

## Pitch-afspraken
Live in 7 weken; indicatie €16.100 eenmalig (140u à €115) + €417/mnd. Volgende stap in pitch: call → demo met een leverdag uit hun Excel → offerte.
