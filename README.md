# World Cup Pulse

Static World Cup tracker for Canada, France, Brazil, and South Korea.

## Run locally

From this folder:

```bash
python3 -m http.server 4173
```

Then open:

```text
http://127.0.0.1:4173
```

## Data source

The page reads ESPN's public 2026 FIFA World Cup scoreboard JSON and shows:

- the current live match when one of the tracked teams is playing
- the latest result when the team is not currently live
- the next scheduled match
- kickoff time in `America/Vancouver`
- venue and host city/country

## Deploy to GitHub Pages

Target URL:

```text
https://fanthoni.github.io/world-cup-2026-tracker
```

Repo setup:

1. Create a GitHub repository named `world-cup-tracker`.
2. Push these files to the `main` branch.
3. In GitHub, open `Settings -> Pages`.
4. Under `Build and deployment`, set `Source` to `GitHub Actions`.
5. The included workflow at `.github/workflows/pages.yml` will deploy the site automatically on every push to `main`.

Because the site uses relative asset paths, it works as a GitHub Pages project site without additional base-path changes.
