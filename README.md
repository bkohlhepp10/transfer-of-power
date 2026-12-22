# Transfer of Power

Talent moved up, and the gap widened: women's college basketball in the NIL and transfer portal era, 2017–2026.

**Live site:** https://bkohlhepp10.github.io/transfer-of-power/

Entry for Bucky's Data Viz Challenge 2027, UW–Madison. By Bennett Kohlhepp.

## How it fits together

```
raw Parquet data  ->  talent_drain_v2.ipynb (Python + DuckDB SQL)  ->  data/*.csv + talent_drain.duckdb
data/*.csv        ->  build_data.py                                 ->  data.js
talent_drain.duckdb -> build_extra.py                               ->  data_extra.js
data.js + data_extra.js -> index.html + style.css + app.js + extras.js + dashboard.js -> the website
```

| File | What it does |
|---|---|
| `index.html` | The page: story text, chart slots, methods and sources |
| `style.css` | Layout, basketball theme, light and dark mode, phone layout |
| `app.js` | The Plotly charts, one function per chart, drawn when they scroll into view |
| `extras.js` | The custom visuals: hero drain diagram, guess, stars, school explorer, data tables |
| `dashboard.js` | The linked school dashboard (stat strip, transfer web, in/out flow), clickable conferences in the hero diagram, Keys to the game, viewing options (patterns, larger text, reduce motion) and keyboard help (`?`) |
| `data/*.csv` | Tables exported by Step 11 of the notebook |
| `build_data.py` | Turns the CSVs into `data.js` |
| `build_extra.py` | Reads the notebook's database, fits the upset model, measures built vs. bought minutes, tests what losing a player costs a mid-major, compares movers with similar players who stayed, and writes `data_extra.js` |
| `fonts/` | Archivo (title), Barlow, Barlow Condensed and Permanent Marker (SIL Open Font License), hosted with the site |
| `thumbnail.png` | 1200 × 675 preview image for the submission and social sharing |
| `DESCRIPTION.md` | The 250-word submission description |
| `SOURCES.md` | Every data, method and policy source |

## Run it locally

Browsers block fonts on pages opened straight from a file, so serve the folder instead:

```
python -m http.server
```

then open http://localhost:8000. After re-running the notebook, run `python build_data.py` and `python build_extra.py`.

## Methods in one line each

- **Major conferences:** SEC, Big Ten, ACC, Big 12, Big East, Pac-12 in every season.
- **Ratings:** Simple Rating System on Division I vs. Division I games.
- **Rotation player:** 10+ games and 10+ minutes per game.
- **Upset test:** two-proportion z-test (z = 4.56).
- **Upset model:** logistic regression of mid-major wins on the rating gap and home court, fitted on 2017–22 and applied to 2023–26 (predicts 10.8% vs. 11.8% actual).
- **Built vs. bought:** share of major-conference minutes played by players whose first team was another school.
- **Robustness:** results rerun under four definitions of "major."

## Checks

Accessibility: axe-core (0 violations), WCAG AA contrast in light and dark mode, keyboard access, reduced motion.
Lighthouse: Performance 94, Accessibility 100, Best Practices 100.

## Checked against outside sources

- **Transfers:** 10 mid-major-to-major transfers drawn at random from the 2025–26 data all match the schools' official signing announcements and rosters.
- **Ratings:** 21 of the final 2025–26 AP Top 25 teams are in this project's top 25 (the other 4 rank 26th–35th); rank correlation 0.84.
