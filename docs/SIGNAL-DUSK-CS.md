# Neonstead · signál za soumraku

## Vizuální rozbor verze 0.4.0

Mapa má 320 × 256 polí. Při základním přiblížení na 1280 × 720 má jeden zdrojový pixel dva obrazové body. Malé rozdíly v hustotě detailů proto výrazně mění čitelnost okolí. Prioritu má silueta postavy, cíl interakce a průchod mezi budovami.

| Vrstva | Původní stav | Zásah |
| --- | --- | --- |
| Úvod | Malé okno nad ztmavenou mapou využívalo měřítko HUD | Vlastní krajina s motivem vysílače, oddělené měřítko nabídky |
| Ember Flats a Strand | Rovnoměrný posyp a nevýrazný reliéf | Pásy odkryté půdy, volná místa mezi trsy a změna palety plání |
| Ruiny, duny, porost a pobřeží | Výrazné místní motivy soutěžily se zrněním | Jemnější dithering půdy, souvislé skupiny rostlin, zachované místní materiály |
| Doprava a voda | Skvrny v asfaltu rušily značení, mělčina málo vystupovala | Čistší vozovka, stíny hran a větší rozdíl mezi tyrkysovou mělčinou a hloubkou |
| Stavby a vybavení | Ploché střechy a fasády | Spoje plechů, nýty, stín římsy, světlo pod okny a odlesky na hranách objektů |
| Posádka | Tmavá kontura se na silnici místy ztrácela | Teplá a studená hrana ve všech směrech a fázích pohybu |
| Místnosti | Rovnoměrně osvětlené podlahy | Projekce dělených oken a tmavší obvod podlahy |
| UI | Stejně výrazné pásy na každém panelu, závislost na WebGL Mesh | Plynulé stínování a záložní vykreslení přes obraz v Canvas |
| Expedice, portréty, počasí | Vlastní kresba jednotlivých lokalit, portréty a existující částicové efekty | Zachované samostatné ilustrace a animace. Další průchod by měl prověřit čitelnost každého místa v dešti a za tmy |

## Návrh dalšího obsahu · Pátý hlas

**Na manifestu jsou čtyři jména. Proč odpovídá pátá vysílačka?**

1. Během první minuty po setkání s Kaelem zopakuje maják hráčův poslední signál s jedním úderem navíc. V deníku se objeví stejný rytmus ve formě krátkých a dlouhých čárek. Hádanka je přístupná i bez zvuku.
2. První večer se rozsvítí dvě místa. Hráč si vybere mezi obnovou antény u tábora a sledováním odrazu u kolejí. Anténa přidá do osady viditelný vysílač, koleje odkryjí zkratku a úryvek rozhovoru. Druhá cesta zůstane otevřená.
3. V každém biomu je jeden kus záznamu. V dunách vystoupí za neonového deště, na pobřeží při odlivu. Hráč může počasí obejít opravou přijímače s členem posádky. Deník vždy nabízí konkrétní další krok.
4. Po třech stopách se ukáže, že signál vysílá budoucí osada. Nahrávka používá jména zachráněných lidí a zvuky zařízení, která hráč skutečně postavil. Tobin pozná mlýn a Nova rostliny u Verdant Wall.
5. Ve finále hráč zvolí veřejný maják přivádějící karavany nebo soukromý archiv uchovávající příběhy posádky. Obě volby změní noční siluetu domova a zpřístupní odlišné návštěvy. Po dokončení flotily se lze dopracovat k oběma.

### První hratelný prototyp

Postavit pouze úvodní rytmus, dvě trasy v Ember Flats a jednu viditelnou změnu domova. Stav ukládat po každém kroku. Při návratu ke staré pozici nabídnout první stopu u majáku. Bez časového propadnutí a bez povinného denního přihlašování.

Při prvním testu s pěti novými hráči sledovat, zda alespoň čtyři sami popíšou záhadu do pěti minut, jestli najdou alespoň jednu trasu a zda si všimnou změny domova. Při návratu další den se zeptat, co chtějí prozkoumat dál. Podle odpovědí doladit vodítka před výrobou dalších pěti lokalit.

## Ukázky z produkčního sestavení

![Západ slunce nad kolonií](signal-dusk/title.png)

![Ember Flats v noci ve WebGL](signal-dusk/night.png)

![Šest biomů, noční porost a obytná místnost v Canvas](signal-dusk/world.webp)

## Technické poznámky

- Hra zůstává ve Phaseru. Stíny jsou projekce siluet do terénu při načtení. Směr je pevný. Vysílač vznikl v Blenderu 4.3.2 a používá se jako předrenderovaný prvek. Obnovit ho lze z kořene projektu příkazem `blender -b -t 2 -P tools/render-relay.py`.
- Na softwarových ovladačích SwiftShader, llvmpipe a softpipe se automaticky zvolí Canvas. Pro srovnání lze použít `?renderer=canvas` nebo `?renderer=webgl`.
- Ověřeno v Chromiu na 1280 × 720. Snímky WebGL vznikly s uměle zpomalenými animačními snímky v testovacím prohlížeči kvůli softwarovému ovladači. Nejde o měření výkonu na grafické kartě.
