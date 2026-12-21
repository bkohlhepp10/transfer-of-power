"""Build data_extra.js: the hero flow diagram, the school explorer, the guess, and tooltip sample sizes.

Run AFTER the notebook (it reads the tables the notebook saves in talent_drain.duckdb):
    python build_extra.py
"""
import duckdb, json, pathlib

here = pathlib.Path(__file__).parent
db = next(p for p in [here / "talent_drain.duckdb", here.parent / "talent_drain.duckdb"] if p.exists())
con = duckdb.connect(str(db), read_only=True)

conf_names = dict(con.sql("""
    SELECT conference_id, ANY_VALUE(conference_short_name) FROM teams
    WHERE conference_id IS NOT NULL GROUP BY 1""").fetchall())
conf_names.update({23: "SEC", 7: "Big Ten", 2: "ACC", 8: "Big 12", 4: "Big East", 21: "Pac-12"})

# 1) Hero flow: where every rotation-player transfer went, by season
flows = con.sql("""
    SELECT f.next_season AS season,
           f.from_major, t.conf_id AS to_conf, f.to_major, COUNT(*) AS players
    FROM transfer_flows f
    JOIN team_seasons t ON t.season = f.next_season AND t.team_id = f.next_team
    WHERE f.next_season IN (2019, 2026)
    GROUP BY ALL ORDER BY ALL""").fetchall()
sankey = {}
for season, from_major, to_conf, to_major, n in flows:
    dest = conf_names.get(to_conf, "?") if to_major else "Mid-majors"
    src = "Majors" if from_major else "Mid-majors"
    key = (src, dest)
    sankey.setdefault(season, {}).setdefault(key, 0)
    sankey[season][key] += n
sankey = {s: [{"from": a, "to": b, "n": n} for (a, b), n in sorted(d.items())] for s, d in sankey.items()}

# 2) Explorer: every Division I team, its conference and rating by season, and all transfers
d1 = con.sql("""
    SELECT DISTINCT d.team_id FROM d1_teams d WHERE d.season >= 2017""").fetchall()
d1 = {r[0] for r in d1}
names = dict(con.sql("SELECT team_id, team FROM teams").fetchall())
# Team colors and abbreviations, for the explorer's jersey buttons (from the dataset's teams table)
looks = {tid: (abbr, color, alt) for tid, abbr, color, alt in
         con.sql("SELECT team_id, abbreviation, color, alternate_color FROM teams").fetchall()}
names.update(dict(con.sql("""SELECT home_id, ANY_VALUE(home_location) FROM games GROUP BY 1""").fetchall()))
seasons = con.sql("""
    SELECT s.team_id, s.season, s.conf_id, s.is_major, r.rating
    FROM team_seasons s
    JOIN d1_teams d USING (season, team_id)
    LEFT JOIN team_ratings r USING (season, team_id)
    WHERE s.season >= 2017 ORDER BY 1, 2""").fetchall()
teams = {}
for tid, season, conf, major, rating in seasons:
    t = teams.setdefault(tid, {"name": names.get(tid, str(tid)), "s": {}})
    if tid in looks and "ab" not in t:
        ab, col, alt = looks[tid]
        t["ab"] = ab
        t["c"] = "#" + col if col else None
        t["c2"] = "#" + alt if alt else None
    t["s"][season] = [conf_names.get(conf, "Other"), int(bool(major)), None if rating is None else round(rating, 1)]
moves = con.sql("""
    SELECT next_season, team_id, next_team, ROUND(ppg, 1), ROUND(next_ppg, 1), season
    FROM transfer_flows WHERE next_season >= 2019 ORDER BY 1""").fetchall()
# [season arrived, from team, to team, ppg before, ppg after, season left]
moves = [[s, a, b, p, q, left] for s, a, b, p, q, left in moves]
for _, a, b, *_rest in moves:          # make sure every school in a move has a name
    for tid in (a, b):
        teams.setdefault(tid, {"name": names.get(tid, str(tid)), "s": {}})

# 3) Sample sizes for tooltips
upset_n = dict(con.sql("""
    SELECT g.season, COUNT(*)
    FROM games g
    JOIN team_seasons h ON h.season = g.season AND h.team_id = g.home_id
    JOIN team_seasons a ON a.season = g.season AND a.team_id = g.away_id
    JOIN d1_teams dh ON dh.season = g.season AND dh.team_id = g.home_id
    JOIN d1_teams da ON da.season = g.season AND da.team_id = g.away_id
    WHERE g.season >= 2017 AND g.status_type_completed AND h.is_major <> a.is_major
    GROUP BY 1""").fetchall())
team_n = dict(con.sql("""
    SELECT season, COUNT(*) FROM team_ratings GROUP BY 1""").fetchall())
att_n = {r[0]: [r[1], r[2]] for r in con.sql("""
    SELECT g.season, COUNT(*) FILTER (WHERE h.is_major), COUNT(*) FILTER (WHERE NOT h.is_major)
    FROM games g JOIN team_seasons h ON h.season = g.season AND h.team_id = g.home_id
    WHERE g.season >= 2020 AND NOT g.neutral_site AND g.attendance > 0 GROUP BY 1""").fetchall()}

# 4) Guess-first: how many players who moved up scored MORE after the move (2023-26)
up, n = con.sql("""
    SELECT SUM((next_ppg > ppg)::INT), COUNT(*) FROM transfer_flows
    WHERE flow = 'Mid-major -> Major' AND next_season >= 2023""").fetchall()[0]

# 5) Upset model: are upsets down only because the talent gap grew?
#    Logistic regression on 2017-22 games: P(mid-major wins) from the rating gap and home court.
#    Applied to 2023-26 games, it says how many upsets the bigger gaps ALONE would predict.
import statsmodels.formula.api as smf
games = con.sql("""
    SELECT g.season,
           CASE WHEN h.is_major THEN NOT g.home_winner ELSE g.home_winner END::INT AS upset,
           CASE WHEN h.is_major THEN rh.rating - ra.rating ELSE ra.rating - rh.rating END AS gap,
           CASE WHEN g.neutral_site THEN 0 WHEN h.is_major THEN 1 ELSE -1 END AS major_home
    FROM games g
    JOIN team_seasons h ON h.season = g.season AND h.team_id = g.home_id
    JOIN team_seasons a ON a.season = g.season AND a.team_id = g.away_id
    JOIN d1_teams dh ON dh.season = g.season AND dh.team_id = g.home_id
    JOIN d1_teams da ON da.season = g.season AND da.team_id = g.away_id
    JOIN team_ratings rh ON rh.season = g.season AND rh.team_id = g.home_id
    JOIN team_ratings ra ON ra.season = g.season AND ra.team_id = g.away_id
    WHERE g.season >= 2017 AND g.status_type_completed AND h.is_major <> a.is_major""").df()
games["after"] = (games.season >= 2023).astype(int)
before_model = smf.logit("upset ~ gap + major_home", data=games[games.after == 0]).fit(disp=0)
games["expected"] = before_model.predict(games)
era_model = smf.logit("upset ~ gap + major_home + after", data=games).fit(disp=0)
by_season = games.groupby("season").agg(actual=("upset", "mean"), expected=("expected", "mean"))
upset_model = {
    "by_season": {int(s): [round(100 * r.actual, 1), round(100 * r.expected, 1)] for s, r in by_season.iterrows()},
    "after_actual": round(100 * games[games.after == 1].upset.mean(), 1),
    "after_expected": round(100 * games[games.after == 1].expected.mean(), 1),
    "era_coef": round(float(era_model.params["after"]), 3),
    "era_p": round(float(era_model.pvalues["after"]), 3),
    "gap_before": round(float(games[games.after == 0].gap.mean()), 1),
    "gap_after": round(float(games[games.after == 1].gap.mean()), 1),
}
print("upset model:", {k: v for k, v in upset_model.items() if k != "by_season"})

# 6) Built vs. bought: share of minutes on major-conference rosters played by players who transferred in
bought = con.sql("""
    WITH ps AS (
        SELECT athlete_id, season, team_id, SUM(minutes) AS mins
        FROM player_games WHERE NOT did_not_play AND season >= 2016 GROUP BY ALL),
    first_team AS (SELECT athlete_id, ARG_MIN(team_id, season) AS first_team FROM ps GROUP BY 1),
    tagged AS (
        SELECT ps.season, ps.mins, s.is_major,
               ps.team_id <> f.first_team AS transferred_in,
               EXISTS (SELECT 1 FROM ps p2 JOIN team_seasons s2 ON s2.season = p2.season AND s2.team_id = p2.team_id
                       WHERE p2.athlete_id = ps.athlete_id AND p2.season < ps.season
                         AND p2.team_id <> ps.team_id AND NOT s2.is_major) AS from_mid
        FROM ps JOIN first_team f USING (athlete_id)
        JOIN team_seasons s ON s.season = ps.season AND s.team_id = ps.team_id
        JOIN d1_teams d ON d.season = ps.season AND d.team_id = ps.team_id)
    SELECT season, is_major,
           ROUND(100 * SUM(mins) FILTER (WHERE transferred_in) / SUM(mins), 1) AS transfer_share,
           ROUND(100 * SUM(mins) FILTER (WHERE transferred_in AND from_mid) / SUM(mins), 1) AS from_mid_share
    FROM tagged WHERE season >= 2019 GROUP BY ALL ORDER BY ALL""").fetchall()
built_bought = {}
for season, major, share, from_mid in bought:
    built_bought.setdefault(int(season), {})["major" if major else "mid"] = [share, from_mid]
print("built vs bought 2019 / 2026:", built_bought[2019], built_bought[2026])

# ---------- What happens to a mid-major that loses a player to a major? ----------
# For each mid-major team (mid-major in both seasons), compare its rating change from one season to the next
# when at least one rotation player left it for a major conference in between, against teams that lost no one up.
# Controls: the team's prior rating (good teams tend to slip back anyway), other transfers out, and the season.
mm = con.execute("""
    WITH base AS (
      SELECT r0.season AS s, r0.team_id, r0.rating AS r0, r1.rating - r0.rating AS d
      FROM team_ratings r0
      JOIN team_ratings r1 ON r1.team_id = r0.team_id AND r1.season = r0.season + 1
      JOIN team_seasons t0 ON t0.team_id = r0.team_id AND t0.season = r0.season
      JOIN team_seasons t1 ON t1.team_id = r0.team_id AND t1.season = r0.season + 1
      WHERE t0.is_major = 0 AND t1.is_major = 0 AND r0.season + 1 >= 2019),
    up AS (SELECT team_id, next_season - 1 AS s, COUNT(*) AS n_up FROM transfer_flows
           WHERE from_major = 0 AND to_major = 1 GROUP BY ALL),
    anyout AS (SELECT team_id, next_season - 1 AS s, COUNT(*) AS n_out FROM transfers GROUP BY ALL)
    SELECT b.*, COALESCE(n_up, 0) AS n_up, COALESCE(n_out, 0) AS n_out
    FROM base b LEFT JOIN up USING (team_id, s) LEFT JOIN anyout USING (team_id, s)""").df()
mm["lost"] = (mm.n_up > 0).astype(int)
mm["other"] = mm.n_out - mm.n_up
mm["after"] = (mm.s + 1 >= 2023).astype(int)
mid_major = {}
for era, name in [(0, "before"), (1, "after")]:
    sub = mm[mm.after == era]
    fit = smf.ols("d ~ lost + other + r0 + C(s)", sub).fit(cov_type="HC1")
    lo, hi = fit.conf_int().loc["lost"]
    mid_major[name] = {"est": round(fit.params["lost"], 2), "lo": round(lo, 2), "hi": round(hi, 2),
                       "p": float(fit.pvalues["lost"]), "teams": int(len(sub)), "lost": int(sub.lost.sum()),
                       "share": round(100 * sub.lost.mean(), 1)}
both = smf.ols("d ~ lost * after + other + r0 + C(s)", mm).fit(cov_type="HC1")
mid_major["diff_p"] = float(both.pvalues["lost:after"])
print("mid-majors that lose a player up:", mid_major)

extra = {"upset_model": upset_model, "mid_major": mid_major, "built_bought": built_bought, "guess": {"up": int(up), "n": int(n)}, "sankey": sankey, "teams": teams, "moves": moves,
         "n": {"upset_games": upset_n, "rated_teams": team_n, "attendance_games": att_n}}
js = "// Built by build_extra.py from the challenge dataset. Do not edit by hand.\nconst EXTRA = " + json.dumps(extra, separators=(",", ":")) + ";\n"
(here / "data_extra.js").write_text(js)
print(f"wrote data_extra.js: {len(teams)} teams, {len(moves)} transfers")
