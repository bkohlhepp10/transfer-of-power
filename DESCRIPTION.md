# Transfer of Power: Who Wins When Players Can Switch Schools Every Year?

Since 2021, NIL money and the transfer portal have let college players move freely. This project asks one question: who wins? My answer: the major programs get the talent and the wins, the players who move up get smaller roles, and the mid-majors they leave get weaker.

Using the challenge dataset (about 114,700 games and 1.7 million player box-score rows), I tracked every rotation player (10+ games, 10+ minutes a game) from season to season. The story runs in three acts.

The talent moves up. Transfers now play 48% of major-conference minutes, up from 14% in 2019, and mid-major players moving up went from 15 to 114 a season.

The majors pull away. Schedule-adjusted ratings put the average major team 26 points ahead of the average mid-major, up from 22. Upsets fell from 15.7% to 11.8% (z = 4.6), about what a logistic model predicts from the wider gap alone.

Everyone else pays. Players who move up score about half as much. A mid-major that loses a player to a major now falls about 2.4 points the next season compared with similar teams, a cost that was small before 2023.

The timing fits the rule changes but doesn't prove cause; the extra COVID eligibility year and realignment overlap. Readers can replay the transfer flow, explore any school's transfer web, and guess before a reveal. Every chart has alt text and a data table. Built with Python, DuckDB SQL, statsmodels and Plotly.js.
