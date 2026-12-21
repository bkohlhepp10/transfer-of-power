# Transfer of Power: Who Wins When Players Can Switch Schools Every Year?

Since 2021, NIL money and the transfer portal have let college players move freely. This project asks one question: who wins? My answer: the major programs get the talent and the wins, but most players who move up end up in smaller roles.

Using the challenge dataset (about 114,700 games and 1.7 million player box-score rows), I tracked every rotation player (10+ games, 10+ minutes a game) from season to season, 2017–2026. The story runs in three acts.

The talent moves up. The share of rotation players who transferred rose from 4.9% in 2019 to 23.6% in 2026, and mid-major players moving to a major conference went from 15 to 114 a season.

The majors pull away. Schedule-adjusted ratings put the average major team 26 points ahead of the average mid-major, up from 22. Upsets fell from 15.7% to 11.8% (z = 4.6), and a logistic model shows the wider gap alone explains that drop.

But their roles shrink. Players who move up score about half as much, and majors now fill 48% of their minutes with transfers, up from 14%.

The timing fits the rule changes but doesn't prove cause; the extra COVID eligibility year and realignment overlap. Readers can replay the transfer flow, guess before a reveal, and look up any Division I school. Every chart has alt text and a data table, and the page meets WCAG AA contrast. Built with Python, DuckDB SQL, statsmodels and Plotly.js.
