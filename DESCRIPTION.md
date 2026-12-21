# Transfer of Power: Who Wins When Players Can Switch Schools Every Year?

I wanted to study this because of my brother. He played college baseball at Tennessee, then went to Iowa Western Community College and then Notre Dame, because transferring straight to another Division I school meant sitting out a year. A year later the rules changed and that detour went away. So my question is: who wins when players can switch schools every year?

My answer: the major programs get the talent and the wins, the players who move up get smaller roles, and the mid-majors they leave get weaker.

Using the challenge data (about 114,700 games), I tracked every rotation player from season to season.

The talent moves up. Transfers now play 48% of major-conference minutes, up from 14% in 2019, and mid-major players moving up went from 15 a season to 114.

The majors pull away. Using schedule-adjusted ratings, the average major team is now 26 points better than the average mid-major, up from 22. Upsets dropped from 15.7% to 11.8% (z = 4.6), about what a logistic model predicts from the bigger gap alone.

Everyone else pays. Players who move up score about half as much, and a mid-major that loses a player to a major drops about 2.4 points the next season compared with similar teams.

This shows timing, not proof of cause, since the extra COVID year and realignment happened at the same time. You can explore any school's transfers. I built it with Python, DuckDB SQL, statsmodels and Plotly.js.
