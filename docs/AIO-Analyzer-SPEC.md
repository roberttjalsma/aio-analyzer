1. Doel van de tool
De tool (“AIO Analyzer”) is een zelfstandige app die:

AI Overviews / Google AI Mode‑resultaten ophaalt voor opgegeven zoektermen en/of pagina’s via DataForSEO Google AI Mode SERP API.

LLM Mentions‑data ophaalt voor opgegeven domeinen/keywords via DataForSEO LLM Mentions API.

Per doel‑website analyseert:

Mentions (tekstvermeldingen in AI‑teksten).

Citations (bronnen/citation‑links per tekstblok).

In welke tekstblokken (per citation‑cluster) de site wél en niet zichtbaar is.

Op basis hiervan optimalisatievoorstellen genereert voor één gekozen pagina per keyword/cluster.

Architectuur moet een provider‑abstractielaag hebben zodat eventueel andere providers (zoals SerpApi) later toegevoegd kunnen worden.

2. Providers en omgevingen
2.1 Data‑provider abstractie
Definieer een abstracte interface, bijvoorbeeld:

text
interface AiSearchDataProvider {
  fetchAiOverviews(requests: AiOverviewRequest[]): AiOverviewResult[];
  fetchMentions(requests: MentionRequest[]): MentionResult[];
}
v1 moet DataForSeoProvider implementeren met beide methodes.

Andere providers mogen als stubs bestaan maar hoeven geen implementatie te hebben.

2.2 DataForSEO: sandbox vs live
Config‑waarden:

DATAFORSEO_ENV = 'sandbox' | 'live'

LLM_MENTIONS_ENABLED = boolean

Gedrag:

Hostname:

sandbox → https://sandbox.dataforseo.com/v3/...

live → https://api.dataforseo.com/v3/...
​

In v1 is de default:

DATAFORSEO_ENV = 'sandbox'

LLM_MENTIONS_ENABLED = true (maar sandbox only).

Live gebruik van LLM Mentions (met echte kosten) mag alleen plaatsvinden als:

DATAFORSEO_ENV = 'live' én LLM_MENTIONS_ENABLED = true.

2.3 UI‑toggle
In de UI moet een admin‑configscherm zijn met:

Toggle “DataForSEO environment: Sandbox / Live”.

Checkbox “LLM Mentions live calls enabled” (alleen actief als environment = Live; in Sandbox is deze altijd uitgeschakeld en grijs).

Bij schakelen naar Live en het inschakelen van LLM Mentions moet een waarschuwing verschijnen over mogelijke API‑kosten en de $100 monthly commitment voor LLM Mentions.
​

In de header/footer: badge die de huidige environment toont (“Sandbox mode” / “Live mode”).

3. DataForSEO‑integratie
3.1 Google AI Mode SERP API
Gebruik Google AI Mode SERP‑endpoints van DataForSEO:

Doel: AI Overview / AI Mode ophalen per keyword.

Vereisten:

Het AI‑antwoord moet als tekst (en waar mogelijk als onderdelen/blocks) worden teruggegeven.

Reference/citation‑informatie moet beschikbaar zijn met minstens: domain, url, title per bron.

In de app wordt dit genormaliseerd tot:

AiOverviewResult met een lijst CitationBlocks (zie §4).

3.2 LLM Mentions API
Gebruik de AI Optimization LLM Mentions API van DataForSEO:

Belangrijke endpoints (structureel voor v1):

Search Mentions:

Geeft per target (keyword/domein) individuele mentions met: vraag, answer‑tekst, cited & non‑cited sources, AI search volume, etc.

Aggregated Metrics:

Geeft total mentions, impressions, trends per target over een periode.

Top Domains en Top Pages:

Geeft welke domeinen/URLs het meest genoemd/geciteerd worden in AI‑responses voor de opgegeven targets.

Gebruik in v1 minimaal:

Search Mentions → om context en bronnen van AI‑antwoorden te verrijken.

Top Domains / Top Pages → om per project een overzicht te geven van AI‑visibility op domein‑ en paginaniveau.

LLM Mentions moet zowel in sandbox (voor dev/test met dummy‑data) als in live bruikbaar zijn; de structuur is in beide gevallen gelijk.

4. Kernconcept: CitationBlocks
4.1 Definitie
De AI Overview‑tekst wordt ingedeeld in CitationBlocks:

Eén CitationBlock =

Tekstsegment van de AI‑tekst.

De bijbehorende citation‑cluster (references/sources) die onder/naast die tekst zichtbaar is in Google AI Overviews.

Regel:

Als de AI Overview N citation‑clusters heeft, zijn er N CitationBlocks.

De normalisatielaag moet de mapping tekst ↔ references volgen zoals DataForSEO die in de AI Mode SERP‑response aanbiedt.

4.2 Mentions en citations per block
Per CitationBlock:

Mentions

De app heeft per doel‑domein een lijst “mention terms” (brandnaam, domein, varianten).

In de bloktekst worden alle matches gezocht; per match wordt vastgelegd: block‑index, offsets, context‑snippet.

Citations

De references‑lijst bevat de bronnen voor dit blok.

Per item: citation_position (1‑based), domain, url, title.

Als domain/url bij het doel‑domein hoort, wordt dit geregistreerd als citation voor dat domein in dit block.

5. Projecten en input
5.1 Project aanmaken
Voor elk project moet de gebruiker kunnen instellen:

Eén of meerdere keywords (array, min. lengte 1).

Eén of meerdere pagina‑URL’s (optioneel, array, min. lengte 0).

Eén of meerdere doel‑domeinen (array, min. lengte 1).

Optioneel: mention terms per domein (als de gebruiker ze niet invult, kan een default set gebruikt worden: domeinnaam, naked domain, brandnaam).

Belangrijk: het moet gemakkelijk zijn om:

Alleen één keyword + één domein te testen (voor snelle tests in sandbox).

Een grotere set keywords/pagina’s in productie te draaien.

5.2 Focuspagina per keyword
Voor v1:

De gebruiker selecteert per keyword één focuspagina‑URL uit de lijst pagina’s in het project.

Deze pagina wordt gebruikt als doel voor optimalisatievoorstellen.

Als er geen pagina’s zijn opgegeven, kan de app nog steeds mentions/citations op domeinniveau tonen, maar dan wordt geen optimalisatievoorstel voor een specifieke pagina gemaakt.

6. Analyse‑flows
6.1 SERP / AI Overview‑laag
Voor elk keyword:

Gebruik fetchAiOverviews → DataForSEO AI Mode SERP.

Normaliseer de response naar:

AiOverviewResult { keywordId, blocks: CitationBlock[] }.

Per AiOverviewResult en per doel‑domein:

Voer mentions‑search uit in elke CitationBlock.

Detecteer citations in elke CitationBlock.

Bepaal gap‑types per block/domain‑pair:

Type A: geen mention, geen citation.

Type B: wel mention, geen citation.

Type C: geen mention, wel citation.

6.2 LLM Mentions‑laag
Parallel of aanvullend aan de SERP‑analyse:

Gebruik fetchMentions → DataForSEO LLM Mentions API met als targets:

Target‑domeinen.

Belangrijkste keywords.

Voor v1:

Gebruik de endpoints:

Search Mentions → voor voorbeeld‑mentions en context (optioneel te tonen in UI bij een keyword/domein).

Top Domains / Top Pages → voor een overzicht van welke domeinen/URLs het vaakst worden gebruikt in AI‑antwoorden voor de targets.

Deze data wordt gebruikt om:

AI‑visibility‑scores per domein/pagina te tonen.

Te laten zien hoe de resultaten uit AI Overviews zich verhouden tot bredere LLM‑mentions‑data.

7. Optimalisatievoorstellen
Voor elk keyword + doel‑domein met een gekozen focuspagina:

Combineer:

Blok‑niveau gaps (Type A/B/C).

LLM Mentions context (Top Domains/Pages + eventueel Search Mentions snippets).

Per gap‑block genereer een structuurvoorstel (JSON) met:

Topics/entiteiten die ontbreken op de focuspagina maar wel prominent in de AI‑tekst voorkomen.

Voorstellen voor extra headings/subsections.

Mogelijke FAQ‑vragen en answer‑outlines.

Optionele structured‑data suggesties (FAQPage, HowTo, Product, etc.).

De output van de optimalisatie‑engine moet LLM‑vriendelijk zijn (bijv. direct aan ChatGPT/Claude te voeren als instructie + bulletpoints).

8. Data‑modellen (samenvatting)
Modellen zoals in v2, maar nu met expliciete rol voor LLM Mentions:

Project, Keyword, Page

AiOverviewResult, CitationBlock, CitationRef, Mention, GapSegment, OptimizationSuggestion

Extra aggregatie‑entiteiten (optioneel):

AiVisibilitySummary met per domein/pagina: totals + data uit LLM Mentions (Top Domains/Pages, Aggregated Metrics).

9. UI‑requirements (samenvatting)
Project‑scherm: projecten, aantal keywords, domeinen, laatste run.

Keyword‑detail: AI Overview per CitationBlock, mentions‑highlighting, citations, gap‑types per block.

LLM Mentions‑tab (per project/domein):

Top Domains, Top Pages, aggregated metrics, eenvoudige grafieken/lijsten.

Suggesties‑scherm: focuspagina per keyword, lijst gaps + JSON‑achtige structuurvoorstellen.

Environment‑indicator en admin‑config met toggles voor sandbox/live en LLM Mentions live‑gebruik.

10. Gewenste stack
Next.js + Vercel + Vercel AI SDK/AI Gateway + Tailwind + shadcn/ui + Convex + Clerk + GitHub.
