# Sources

## Data
- **NCAA Women's Basketball Data Files 2026** (games, team box scores, player box scores, play-by-play, teams, rankings). ESPN data processed by the SportsDataverse `wehoop-wbb-data` project; distributed for Bucky's Data Viz Challenge via the University of Illinois Box folder: https://uofi.app.box.com/s/vhbl9evt5aoqyiduq4pkgehm5on9cuaq
- **Women's Basketball Data Set – Data Dictionary** (in the same Box folder): column definitions.

## Competition
- UW–Madison DAPIR, *Bucky's Data Viz Challenge* (rules, judging criteria, deadline): https://data.wisc.edu/buckys-data-viz-challenge
- *2026 Bucky's Data Viz Challenge Entries*: https://data.wisc.edu/love-data-week/2026-buckys-data-viz-challenge-entries
- BTAA, *Data Viz Student Championship Submissions*: https://btaa.org/technology/love-data-week/data-viz-student-championship/data-viz-student-championship-submissions

## Methods
- **Rotation player = 10+ minutes per game.** Gong, H. & Chen, S. (2024). "Estimating positional plus-minus in the NBA." *Journal of Quantitative Analysis in Sports*. https://doi.org/10.1515/jqas-2022-0120 (players are qualified if they "play at least 10 minutes per game").
- **Rotation player ≈ 10 MPG.** EvanMiya, "How To Build A Roster In The Modern Portal Era": https://blog.evanmiya.com/p/how-to-build-a-roster-in-the-modern
- **Simple Rating System (schedule-adjusted margin).** Sports-Reference, "SRS Calculation Details" (Mar 3, 2015): https://www.sports-reference.com/blog/2015/03/srs-calculation-details/

## Policy timeline (NIL, transfers, revenue sharing)
- Swimming World, "The College Sports Overhaul: A Timeline of the Transition to a New Era": https://www.swimmingworldmagazine.com/news/the-college-sports-overhaul-a-timeline-of-the-transition-to-new-era
- CBS Sports, "House v. NCAA settlement approved": https://www.cbssports.com/college-football/news/house-v-ncaa-settlement-approved-landmark-decision-opens-door-for-revenue-sharing-in-college-athletics
- Philadelphia Inquirer, House settlement explainer (June 10, 2025): https://www.inquirer.com/college-sports/house-settlement-approval-division-one-programs-college-name-image-likeness-transfer-portal-20250610.html
- ESPN, "NCAA 1-transfer rule clears last step, starts 2021-22 academic year" (Apr 2021): https://global.espn.com/college-sports/story/_/id/31353578/ncaa-1-transfer-rule-clears-last-step-starts-2021-22-academic-year
- ESPN, "NCAA approves new transfer rule allowing immediate eligibility" (Apr 2024): https://global.espn.com/college-football/story/_/id/39963389/ncaa-approves-new-transfer-rule-allowing-immediate-eligibility

## Tools
- Plotly.js 2.35.2, basic bundle (charts): https://plotly.com/javascript/
- DuckDB, PyArrow, statsmodels (analysis, two-proportion z-test, logistic regression)
- Fonts (SIL Open Font License, via Fontsource): Archivo, Barlow, Barlow Condensed, Permanent Marker
- Team colors and abbreviations: the dataset's teams table
