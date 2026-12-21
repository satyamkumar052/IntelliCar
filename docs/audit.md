# IntelliCar audit

## Changes verified locally

| Area | Original behavior | Change and coverage |
| --- | --- | --- |
| Home and navigation | The mobile menu was inert, some links had no destination, and forms discarded submissions. | Replaced placeholder controls with a feature walkthrough and real routes. Browser tests cover mobile and desktop navigation, dialog dismissal, slides and login redirects. |
| Private data | Uploads were public, chat threads lacked owners, and profile password changes relied on a client check. | Authenticated file delivery, owner-scoped thread queries, forum socket authentication and server-side password checks. Integration tests use two users. |
| Documents | Unrecognized dates silently became a year from upload. Manual reminders accumulated and Resolve had no handler. | Explicit unknown status, editable dates, deduplicated reminders, authenticated previews, file cleanup and working resolution. |
| Spending | Totals included failed and pending expenses and the UI read the wrong vehicle field. | Completed-only spending totals, validated positive INR amounts, correct brand names and mobile payment rows. |
| Data quality | Some search results and ratings were generated when place data was missing. The recommendation catalog mixed sample vehicles with randomly priced historical cars. | Location results now come from the provider. Synthetic catalog rows are separate. Scores reflect matched preferences and results display actual catalog attributes. |
| Performance | The frontend loaded all pages together. Dashboard document requests scaled with vehicle count and the forum counted replies one post at a time. | Route splitting, WebP assets, self-hosted fonts, three dashboard requests and grouped reply counts. |
| Setup | The README pointed to a missing configuration template and the AI service downloaded a language model at startup. | Repeatable development startup, explicit configuration, local chat guidance and a prebuilt catalog index. |

## Before a public release

- Review the previously tracked upload files and error log. Determine whether repository history contains sensitive data and handle removal or credential rotation as appropriate.
- Verify production storage, TLS, trusted proxy settings, backups, authentication policy, request limits and monitoring. The browser still stores bearer tokens in local storage. Consider an HTTP-only cookie design with CSRF protection for a hosted deployment.
- Validate external email deliverability, geocoder coverage, the optional Gemini connection, live Tesseract accuracy and official document dates. These require deployment-specific checks.
- Source current market data before using the example catalog for buying decisions. Validate loads and pagination needs against expected forum, garage and payment volumes.
- Run the regression commands in the README. The automated checks cover the main workflows, without certifying every production integration or device.
