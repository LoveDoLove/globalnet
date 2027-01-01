# Contributing and discoverability

Globalnet values accurate data, lightweight implementation and useful documentation. Keep changes focused and evidence-based.

## Report an issue

Use the [GitHub issue tracker](https://github.com/LoveDoLove/globalnet/issues) for reproducible public bugs or suggestions, when available. Include the page URL or a share link, browser and viewport, steps to reproduce, actual versus expected behavior, and the displayed snapshot date. Never include credentials, full IP addresses, private browser information or database records.

For suspected vulnerabilities, avoid publishing exploit details or sensitive data in a public issue. Use GitHub's private vulnerability reporting option if enabled or contact the repository owner through an appropriate private channel.

## Code and data changes

- Follow [development](development.md) and [data pipeline](data-pipeline.md); don't check in generated `dist/` output or a hand-maintained copy of the source inventory.
- Fix upstream location inaccuracies at the source when possible; provide evidence. Do not fabricate missing coordinates or equate approximate geographic distance with latency.
- Keep the English and Simplified Chinese landing READMEs consistent. Update the relevant technical reference and targeted regression checks.
- Run `npm run build`, `npm run check`, and the browser regression against a local Worker and local D1.
- Keep deployments, cloud credentials and production data separate. Proposed changes should explain how they were tested.

The repository currently does not provide a separate project license file. Do not infer a redistribution license from public repository visibility; check applicable upstream data terms and ask the owner before assuming reuse rights.

## Repository discoverability (maintainer checklist)

Suggested GitHub About metadata, aligned with the current implementation:

- **Description:** Interactive Cloudflare edge network explorer with a world map, searchable data center directory, serving-edge diagnostics, JSON/CSV exports, and traffic analytics.
- **Website:** [https://globalnet.loc.cc/](https://globalnet.loc.cc/)
- **Topics:** `cloudflare`, `cloudflare-workers`, `cloudflare-d1`, `edge-computing`, `edge-network`, `data-center`, `colo`, `world-map`, `interactive-map`, `network-visualization`, `network-diagnostics`, `json-api`, `csv-export`, `serverless`, `static-site`, `javascript`, `web-analytics`, `iata-codes`.

See [GitHub's official topics guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics).

- Maintain a working demo, screenshot, clear setup instructions and documented data provenance. Use release notes for meaningful changes rather than artificial activity.
- To request discovery on [Trendshift](https://trendshift.io/), use its **Submit repository** control and provide the canonical GitHub URL: [LoveDoLove/globalnet](https://github.com/LoveDoLove/globalnet). Submission does not guarantee inclusion, ranking or traffic. Use a project-specific link or badge only after Trendshift confirms the listing and provides the real identifier.

No ranking, award or external endorsement is claimed by this project.
