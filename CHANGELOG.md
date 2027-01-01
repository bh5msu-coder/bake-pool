# Changelog

## 0.28.7 — 2027-01-01 · Finished weeks no longer ask ESPN
- **A week whose games are all graded, with score and kickoff saved, is shown from the database alone.** No score
  request is made for it. Kickoff times are saved with the final score (`kickoff` on `games`, migration 0022), so
  finished games keep their order.
- Team win-loss and against-the-spread records no longer show on the cards of a fully finished week. They came from
  the same ESPN request, and were the season-to-date records, not the records at game time.
- All 468 finished games have a saved score and kickoff.

## 0.28.6 — 2026-12-31 · Final scores are saved
- **Final scores are now saved with each game** when it is graded (`away_score` and `home_score` on `games`,
  migration 0021). A finished game shows its score at once and keeps it even when ESPN does not answer.
- The grading job also fills in the score for a game that was graded by hand.
- All 466 finished games of the season were filled in from ESPN. Every score agrees with the recorded result.

## 0.28.5 — 2026-12-31 · Scores for earlier CFP rounds
- **Fixed: finished first-round CFP games showed the line instead of the score.** Scores were only looked up from the
  day before the lock, and the CFP lock moves forward each round, so round one fell outside the search. CFP and
  Playoff slates now look back five weeks. If two teams met twice in that span, the later game is used.

## 0.28.4 — 2026-12-30 · Nothing scrolls sideways
- **No table, heatmap or row of buttons scrolls sideways any more, on any screen size.** Thirteen places did on a
  phone. A table that is too wide for its card is now a list: each row is a block, with every value under its
  column's name. A heatmap with more columns than fit is split into blocks, one under the other.
- **League leaderboard on a phone** shows rank, entry, wins, the rank change and one more column you pick from
  "Also show" (any week, Back, Won or Money %). Tapping a heading still sorts. On a wide screen every column fits.
- **Rows of filter buttons wrap** onto a second line instead of sliding. The week board on a phone shortens team
  names instead of growing wider than its card.
- **Chart cards on a phone:** the description runs the full width under the title, and each bar gets the full
  width under its label.
- **Tap targets:** filter pills, the Chart / Table switch and the leaderboard's sort headings all reach 44px.
- **Type:** secondary text is 14px, the size the design profile lists (it was 15px). Headings break into even
  lines, and long descriptions stop at about 70 characters.

## 0.28.3 — 2026-12-29 · Weekly finishes: finished weeks, and bars the right length
- **Weeks 13, 14 and 15 no longer say "in progress".** The page counted the rows set aside for a week on the
  sheet (30, 23 and 17) instead of the games actually played (24, 16 and 16), so those weeks could never finish.
  Bowl and CFP still say in progress until their last game is graded.
- **Championship odds play out the right number of games.** The same miscount added 14 games that don't exist to
  the games left in the season.
- **Worst-to-best line and middle-half band are drawn full length.** Both were cut short, so the BAKE dot could
  sit past the end of the line and the band showed only in Week 6.

## 0.28.2 — 2026-12-29 · Two slates open at once, and later playoff rounds
- **Picks sync covers every open slate.** The sheet and the app used to trade picks for one open week only, the
  first on the schedule. With a CFP round and an NFL week both open, the later one stopped syncing until its lock.
- **Finished games stay put.** When a slate reopens for a new round, picks on its graded games no longer move
  between the sheet and the app.
- **A round loaded by hand is safe from the morning check.** If the pool sheet's tab still lists only the finished
  round, the check says the new round isn't posted there yet and removes nothing.

## 0.28.1 — 2026-12-28 · Icon, splash and share pictures in the new colours
- **App icon, favicon and iPhone splash screens:** graphite tile, chalk BAKE, green bar. The old bright blue is gone.
  A phone that already has the app on its home screen keeps the old icon until the app is removed and added again.
- **Weekly recap share picture** uses the same graphite, chalk, green and red as the site.
- **Link preview picture:** "BAKE Pool" all in chalk with a green bar. Chat apps cache previews, so old links can
  show the old picture for a while.

## 0.28.0 — 2026-12-28 · Chalk accent, scoreboard rows, Win / Loss follows the submitted pick
- **New colours: green and red now mean only win and loss.** The mint accent is gone. Your pick, the main button
  and the current tab are chalk white (ink black in the light theme). Win is a truer green, loss a stronger red.
- **A finished week's Picks tab is one scoreboard row per game:** both teams, the line, who took each side and the
  score. The submitted side is tinted green or red and the row ends in Win, Loss or Push. Tap a row for details.
- **Above the rows:** All / Wins / Losses filters, the best run of wins, and a strip of one square per game in
  order. Tap a square to jump to that game.
- Team records, the Humans split and the three-item colour key are off this screen. Records and the split are still
  in game details. Open weeks are unchanged apart from the colours.
- **The Win / Loss word on a game is now about the submitted pick**, not your own pick. Before, a game the entry
  won could read "Loss" because you had the other side.
- **Game details:** only the Submitted row shows Win / Loss / Push. Each person's pick is listed without a word.

## 0.27.0 — 2026-12-28 · Sign-in, intro and phone header
- **Picks on a phone: the first game starts about 70px higher.** Everyone's count sits on one line, and
  "Picking as" (Brad only) moved beside the All games / To pick filters as a short "As you" menu.
- **New sign-in screen.** No card: a bigger title, the open week and when picks are due, then the names, on a
  blurred still of the intro clip's water. It looks the same in the light theme. It no longer scrolls.
- **Intro clip on a desktop:** a blurred copy of the clip fills the screen behind it and its edges fade out, so
  there are no hard bars. It is still a portrait clip in the middle of the screen.
- **Links to the site now show a picture** in a group chat (`public/og.png`, made by `scripts/make-og.mjs`).
- The sign-in names request now also returns the open week's label and due time (no picks, no records).

## 0.26.1 — 2026-12-28 · Weekly screen fixes
- **Picks: the kickoff time fits on one line.** "Sun 5:00 PM" no longer breaks across three lines beside every game.
- **Picks on a phone: the player counts sit three across**, so nobody is left alone on a second line.
- **Pool, Stats and League on a desktop: line charts fill their card** (up to 440px tall) instead of leaving the
  bottom half empty beside a taller table.
- **Eliminator: team cards in a row share one height.** A used team shows a short "Used" on the right instead of a
  wrapped "already used", and voters' initials overlap so the matchup keeps its room.
- **Stats leaderboard: one line under each name.** Beside the chart the season count is dropped and the pick count stays.

## 0.26.0 — 2026-12-27 · Over .500 by percent
- **Stats has a new "Over .500" table**: each picker's total, then every season, then NFL and CFB, side by side.
  A Percent / Games switch reads it as win % minus 50 (54.2% shows as +4.2%) or as wins minus losses. The other
  figure sits under each number. The Season and League filters still narrow it.
- **The long race follows the same switch**, so the chart can run on win % over .500 instead of games over .500.
  Percent is the default. The first few weeks of a percent line swing hard because the sample is tiny.

## 0.25.2 — 2026-12-27 · Completed games move to the bottom of Live
- **Live view: finished games now sit below the games in progress and the ones still to come**, under "Completed".
  The winner is in bold with the score, and each row says whether the pick covered: Covered, Not covered or Push.
  The heading counts them, for example "4 covered · 2 not".

## 0.25.1 — 2026-12-27 · Live view rows rebuilt
- **Fixed: the Final list on the Live view was scrambled**, with scores overlapping team names. Its rows reused a
  class name that the picks screen also styles. Each finished game is now two lines, a team and its score per line,
  with the losing side dimmed, your pick and its line beside the team, and Win or Loss at the end.
- **Still to come uses the same row**, with the kickoff time at the end. On wide screens both lists run two across.

## 0.25.0 — 2026-12-27 · Phone fixes, desktop motion and final scores
- **Phones: taps no longer leave a button looking hovered.** Hover styles now apply only on devices with a pointer.
- **Phones: the "Picking as" menu no longer zooms the page** on an iPhone (fields are 16px on touch screens), and
  double-tap zoom is off on controls.
- **Phones: the four Pool sub-views fit across**; "Breakdowns" was cut off. Stats filters are a label over one row of
  choices instead of wrapping under the label.
- **Phones: on Eliminator your vote list comes straight after the vote tally.** The season history moved below it.
- **Phones: the first game sits 8px higher**, and the Chart / Table switch, the "Picking as" menu and heatmap cells are
  44px tall on touch screens.
- **Desktop: the sidebar marker slides to the section you open**, and the Chart / Table switch uses the same marker.
- **Desktop: a section's figures and panels settle in** 30ms apart when it opens (290ms in all). Sub-views and
  filters still switch at once.
- **Line charts draw once when they appear**, the pick tick pops in, progress bars slide as you pick, and a desktop
  dialog rises 8px into place.
- **Final scores stay on a finished week**, on phones and desktops. Before, scores were only fetched while a week was
  still being graded, so they vanished once every game was final. A graded week now asks ESPN once (cached for an
  hour) and shows the score on each game card, in the game's details and in a new score column on the recap board.
  On phones the board shows name and score; the spread stays on the Picks view and in the details.
- Reduced motion turns all of it off. Picks, scoring and the Google Sheet sync are unchanged, and no data is written. The only API change is
  `/api/scores` caching a graded week for an hour.

## 0.24.0 — 2026-12-25 · Slate and mint redesign
- **New look on every screen.** Dark graphite page, one mint accent, Hanken Grotesk type in sentence case. No team
  colours anywhere. The design profile (`.ux-profile.md`) is rewritten to match.
- **Picks are one row per game.** Kickoff on the left (tap it for details), then a button per team with the line under
  the name. Your pick gets a soft mint fill and a tick; the other side goes quiet.
- **Phones show games sooner.** The summary strip above the games is gone and the status block is down to who is in.
  The dock is one row: your count, the countdown and one button.
- **Desktop has a labelled sidebar** from 1024px up, and games run two across beside the week panel.
- Wins are lime green so they do not read as the mint pick colour. Losses stay red.
- Removed: team-colour fills on matchup cards, the Eliminator ticket and live rows; uppercase captions; the Barlow fonts.
- Not changed: scoring, the Google Sheet sync, any data or API route. App icons, the splash clip and the shared recap
  image keep their old colours.

## 0.23.0 — 2026-12-24 · Game day redesign
- **New look and layout on every screen.** Navy page, Barlow and Barlow Condensed type, yellow for you and the action.
  The design profile (`.ux-profile.md`) is rewritten to match.
- **Picks are matchup cards.** Each game is two halves in the teams' colours. Tap a half to pick it: it gets a yellow
  frame and a tick and the other half goes quiet. The line above each card opens the game's details.
- **One panel beside the games** on desktop: countdown, your count, who is in, the lock button and a season race.
  Phones keep the count and lock button docked above the tabs.
- **A slim icon rail** replaces the wide sidebar from tablet width up. The page title is large and scrolls with the page.
- **Screens open with big figures on the page** instead of a row of boxed tiles. Panels have no outlines.
- Removed: the "This week's entry" card and season totals in the old sidebar (the week panel and Pool screen show the
  same numbers), and the "Your slip" list (picks are marked on the cards).
- Presentation only. Picks, locks, scoring and the Google Sheet sync are unchanged.

## 0.22.3 — 2026-12-24 · Motion polish
- **The marker behind the active tab slides to the new one** on the Picks / Live / Recap switch, the Pool and Stats
  sub-tabs and the Appearance setting (200ms). The screen itself still switches at once.
- **Toasts ease in** from just below their resting place instead of appearing.
- **Sign-in names arrive one after another,** 40ms apart. Each is tappable from its first frame.
- **Reduced motion now covers every effect.** The one rule missed anything drawn on `::before` / `::after` (the fold
  chevron, the switch thumb, the new tab marker).
- Chart series fade with the same easing as everything else.

## 0.22.2 — 2026-12-22 · Polish pass
- **The live dot no longer pulses.** It is a still green dot, and the week's summary line shows when scores were last
  updated.
- **Empty screens offer the next step:** Finish my picks, Review all games, Clear filters, Show all seasons and
  leagues, Try again, Go to this week's picks, and Open the menu for the admin when lines are missing.
- **All-time leaderboard on phones:** the line under each name fits on one row (pick count only, with a comma).
- **Data tables right-align their numbers**, headers included.
- **Light theme:** cards, sheets and tooltips use three soft shadows in place of one.

## 0.22.1 — 2026-12-15 · Lock times from THE POOL's Schedule tab
- **Each open slate locks at the pool's own Due time** (the Schedule tab, Eastern), set by the daily games check.
  The app's weekly estimate was Thursday 2:30 PM Central, half an hour after the pool's 3:00 PM Eastern deadline.

## 0.22.0 — 2026-12-15 · Games fill themselves from THE POOL sheet
- **Each open slate's games now come from THE POOL sheet itself.** The Schedule tab says which slates are on the
  clock; each slate's Admin tab lists the games. The check runs once a day at 8 AM Eastern (it was every
  30 minutes); the admin Refresh lines button runs it on demand. Nobody types games in.
- **Two slates at once work.** Week 15 and the CFP first round open the same day; the Converter tab could only hold
  one, which filed bowl games under CFP and left Week 15 empty.
- **Later playoff rounds are added to their slate**, after the games already there, with the round's lock time.
- **Safe by design:** a game someone has picked is never removed, nothing on the sheet is cleared, and nothing is
  written when the Summary tab's row numbers don't line up with the Picks tab.

## 0.21.1 — 2026-11-14 · Team names stay whole
- **Live cards no longer split a name mid-word** ("Kentuck / y"). The team name has its own line, the picker chips
  sit under it, and the score and spread keep their own columns.
- **Short names on phones.** On the Live cards and the recap board, the longest names use a short spelling on
  narrow screens: "Jax", "Philly", "Miss St", "Okla St" and so on. Wider screens show the full name.
- The same whole-word rule now applies to the game cards under Picks and the Eliminator team cards.

## 0.21.0 — 2026-11-14 · Three-act week
The Week screen now changes shape with the week. A **Picks · Live · Recap** switch at the top shows which act you
are in; the week chooses it for you, and you can tap to look at another.
- **Picks (before lock): the Slip.** One line per game: tap the away side on the left or the home side on the right.
  Each side shows the spread and the team's record. The three dots in the middle open the game's details. About
  three times as many games fit on a phone screen.
- **A running count stays on screen.** On phones and tablets a bar above the tab bar shows how many you have
  picked, the time left, and a **Next unpicked game** button. When all are picked it becomes **Lock my picks**.
  On desktop a "Your slip" card lists every pick so far.
- **Live (games on).** Games being played come first, closest to the spread at the top. Each shows the score and a
  meter for how far the entry is covering or behind ("Covering by 2.5"). Until picks are revealed the meter follows
  your own pick. Finished and upcoming games sit below as compact rows.
- **Recap (final).** The recap card, then a new **board**: a row per game and a column for the entry and each
  picker. The top slot is the away team, the bottom slot the home team; green covered, red did not.
- The full game cards with everyone's chips are still there under **Picks** once the week is locked, and they
  replace the Slip as soon as everyone's picks are revealed.
- Nothing about scoring, locking or the entry rules changed.

## 0.20.0 — 2026-11-14 · Scoreboard, sharpened (stage 2)
- **The rest of the app follows the same rules.** Pool, Eliminator, The Pool league, Stats, Explore, the charts,
  the Menu and the sign-in screen now take every gap, size and weight from the shared set. The last one-off
  styles written into those screens are gone.
- **No more text arrows.** Movement in the league leaderboard, the sort direction on its columns and the "open"
  arrow on Pool breakdown rows are drawn icons. The league headline says "up 2 this week" in words.
- **League leaderboard columns sort from the keyboard**, not only by tap or click, and wide tables can be scrolled
  with the keyboard.
- **Heat maps are easier to read.** Numbers on the strongest red and blue cells switch colour so they stay legible
  in both themes. Upcoming rows are no longer faded to the point of being hard to read.
- **Tablets:** Stats and league charts sit two across where they fit, instead of one long phone column. Bar-chart
  labels have room so "Submitted · Home" stays on one line, and "Submitted" is no longer clipped on the Pool
  week-by-week heat map.
- Housekeeping: removed 14 old component preview files from before the redesign.

## 0.19.0 — 2026-11-14 · Scoreboard, sharpened (stage 1)
- **One scoreboard voice.** The tall condensed typeface now carries every score, record, title, section header and
  small label, not just the big numbers.
- **Simpler game cards.** The status column on the left is gone. Each card has one line across the top (time or
  Final, league, how the humans split, and how your pick did), then the two teams. Each team has one colour bar, the
  covering spread turns green, and your pick's row is tinted blue with a ring on your chip.
- **Nine text sizes and three weights** across the whole app, down from 47 sizes. Nothing is smaller than 12px.
- **Real depth.** Page, cards and raised controls are distinct layers with a thin border; sheets sit above them with
  a shadow. Lists keep hairline rows.
- **Blue means you or an action.** The current tab and your own standings row use a soft blue tint with a blue edge;
  solid blue is saved for the main button.
- **Drawn icons** for the week arrows, the week chooser, locks, check marks and Share, in the same line style as the
  tab icons. (Pool, League and Eliminator still have a few text arrows; those are stage 2.)
- **The tab bar is solid**, not see-through, and the phone-size sheets also centre on tablets.
- Under the hood: the two old stylesheets, where the second overrode 96 rules of the first, are replaced by five
  ordered files (`src/app/styles/`), and every size, gap, corner and control height comes from one set of values.
  The rules are written down in `.ux-profile.md`.
- The shared recap image uses the same three weights.
- **Easier to tap and read.** Small buttons (week title, avatar, sub-tabs, compact buttons) keep their size but
  answer to a full 44px touch. White text on red buttons and error toasts, the faintest grey in the light theme and
  light-theme pill outlines are a little stronger so they pass the contrast standard.
- The green-spread key now shows on finished weeks too, and the week title sits properly on tablets.

## 0.18.0 — 2026-11-14 · Recap image for the group chat
- **Share on a finished week's recap now makes a picture.** It opens a preview with two choices: **Share image**
  (straight into Messages or any app on a phone; on a computer it saves the PNG) and **Share text** (the text
  version, as before).
- The picture shows the week's entry record and winnings, every picker's record, best and worst, the 4-0 / 3-1 /
  tie-break splits, the eliminator result, and one line with the season record and winnings so far.
- It always uses the dark Stadium Night look, so it reads the same in the chat whichever theme you use.

## 0.17.1 — 2026-11-14 · Overlap fixes from a full-site check
- **Week board:** the live game clock ("2nd 15:00", "End of 3rd") no longer runs out of its box into the team next to
  it. It wraps onto two lines inside a slightly wider column.
- The "your pick" check mark stays on the same line as the team name instead of dropping below it.
- Big numbers on Pool, Stats, League and the weekly recap have room above and below, so they no longer touch their
  label or caption. A value that can't fit its tile shortens with "…" instead of spilling out.
- Compare and Breakdown charts: column headings wrap inside their own column.
- Stats leaderboard: names, captions and the money column keep to their own columns on phones and small laptops.
- Small laptops (about 1024 to 1320 wide): tiles sit four across under the headline tile and cards stack full width,
  instead of being squeezed into narrow slivers beside the sidebar.
- Checked every screen and sub-view at phone, tablet, small-laptop and desktop widths for text running into other
  text, anything spilling out of its box, and sideways page scrolling.

## 0.17.0 — 2026-11-14 · Stadium Night: new look, real links, live updates
**Look**
- Dark-first "Stadium Night" theme: near-black page, bright blue for you and for actions, green for wins and live
  games, red for losses. Scores, records and titles use a bold condensed typeface and are bigger.
- Menu → **Appearance**: Dark, Light, or Match phone. Remembered on each device.
- New Home Screen icon (same BAKE mark, brighter), iPhone splash screens, and a status bar that matches the header.

**Getting around**
- Five tabs instead of six: **Week, Pool, Elim, League, Stats**. Explore is now **Stats → Games**.
- iPad gets a slim icon rail down the side instead of a stretched phone layout.
- Every screen has its own link (`/pool/compare`, `/week/9`, `/stats/games`). The back swipe works, a refresh keeps
  your place, and swiping back closes an open sheet instead of leaving the app.
- Long team names wrap instead of being cut off. Wide tables keep their first column in view while you scroll.
- Admin tools in the Menu are grouped into sections that open and close. "Are you sure?" questions use the app's own
  sheet instead of the browser pop-up.

**New**
- **Live updates**: picks, locks and results from other people appear within a second or two (a small "Live" dot
  shows in the header). Needs migration `0019_realtime_and_prefs`; until then the app re-checks as before.
- **Notifications**: week results, eliminator result and "picks revealed" pushes, each with its own on/off switch in
  Menu → Notifications. A push for every final score is available but off unless you turn it on. Tapping a
  notification opens the right screen.
- **Works without signal**: the app opens with the last data it loaded and says so. Picks can't be saved while offline.
- Loading shows placeholder shapes instead of "Loading…". Old seasons' stats load only when you open Stats.

**Fixed**
- One "picks are due" reminder per deadline. The second reminder system (3 hours and 45 minutes before) is retired;
  Brad's "Claude's picks aren't in" alert is kept.
- Stats → Games no longer shows a partial Humans/Submitted pick for a week whose picks are still hidden.
- If writing locked picks to the sheet fails, the app now says so instead of failing silently.

## 0.16.2 — 2026-11-08 · Pool Console theme, finished
- Week board on a laptop: game cards switch to one column when the middle of the screen is too narrow for two, so
  team names and spreads no longer run into each other.
- Each game's league shows as a colored dot plus NFL or NCAA (blue NFL, amber college).
- Spreads and money use a true minus sign (−3.5, −$288).
- Status tags (Win, Loss, Push, Locked) are one 28px chip, in uppercase.
- Bottom sheets get the theme's sheet shadow; scoreboard dividers a touch brighter.
- The full Pool Console token set (spacing, type scale, sheet shadow, content width) is now in globals.css.

## 0.16.1 — 2026-11-08 · Cleaner chips and charts (Pool Console look)
- Week board: the players' pick dots are full size (24px) and sit side by side on their own line under the team,
  instead of tiny overlapping dots squeezed beside the name. Initials are dark on every color so they're readable.
- Filter buttons (All games, To pick) are one slimmer pill style with a clearer outline; still easy to tap.
- Status tags (Locked, records, Claude, Override) share one size and shape.
- Season race and Chasing the money name every line at its end, in order, with a color swatch. No more legend.
- Cards get a soft shadow in light mode and slightly rounder corners. Brad's blue is a touch lighter.

## 0.15.0 — 2026-11-07 · Humans, Claude, Submitted (and the human call)
- Each game now reads **Brad, Andrew, Kevin, Eric, Humans, Claude, Submitted**. **Humans** only shows when 3 of the 4
  agree; on a 2-2 split it says "no majority (2-2)".
- **Claude** is only the tiebreaker. **Submitted** is a human call if one is made, else Humans, else Claude.
- New **Submitted pick: human call** on each game: any of the four can set or clear it once picks are revealed, until
  the game has a result (Brad any time). It's written to the sheet's Human call column (N); calls typed into N in the
  sheet come into the app.
- Week 9's 2-2 calls made in the sheet are recorded as human calls.
- Labels: "Entry" is now **Submitted** and "Majority" is now **Humans** across Pool, Explore and Compare.
- Needs migration `0018_human_entry_call`.

## 0.14.3 — 2026-11-01 · Pick reminders by phone, not email
- The Thursday "you haven't locked" reminder now goes out as a phone notification through the app itself, not as a
  Resend email. No email service or verified domain is needed, so the "yourdomain.com is not verified" error is gone.
- Menu: **Email me a test** is now **Send me a test** (goes to your phone). Each person needs notifications on.
- `RESEND_API_KEY` and `REMINDER_FROM` are no longer used and can be deleted from Vercel.





## 0.14.2 — 2026-10-29 · Compare: clearer, and a W-L-T view
- The Compare captions now say what a cell is: win % across the games (18 of 30 = 60%), one picker minus the
  other, in points. It isn't who won the week.
- New **Win % gap / W-L-T** switch. W-L-T shows both records in each cell (yours on top, theirs below), and the
  colour still shows the win-% gap.

## 0.14.1 — 2026-10-29 · Heatmaps read hot and cold
- All heatmaps (Compare, Head to head, Week by week, Where each picker wins) now run **red = hot = better** and
  **blue = cold = worse**, grey at even. Legends and captions say so.

## 0.14.1 — 2026-10-27 · Team colours on picks (option A)
- Every team row has a stripe in its team colour on the right edge. The left edge stays the green "covering" bar.
- Your pick is tinted in that team colour, with a team-coloured check after the name.
- In dark mode the colours are lightened so navy and black teams stay visible.
- Mockups of the other options are in mockups/team-color-cards.html.

## 0.14.0 — 2026-10-27 · Team records on every game
- Each team now shows its season record under its name. The win-loss record is large and bold (from ESPN). The
  against-the-spread record sits beside it, smaller and grey, tagged "ATS".
- ESPN doesn't publish ATS records, so the app works them out from every finished NFL and FBS game's score and its
  closing line (ESPN's DraftKings line). The games are stored in `ats_games` (migration 0017).
  - It was backfilled with 107 NFL and 566 FBS games.
  - It's topped up every 3 hours (`/api/teams/sync`).
  - All 91 pool teams from Weeks 5–7 match.
- The ATS records use ESPN's closing line, not the pool's line, so they can differ by half a point here and there.

## 0.13.2 — 2026-10-24 · Thursday reminder emails
- **Reminder emails**, alongside the phone notifications, go to whoever hasn't locked their picks, 60 minutes before picks are due (11 AM CT, noon ET;
  the lead time is a menu setting). Each email says how many picks that person has left, or that everything is picked
  but not locked, when picks are due and lock, and links to the app. After the due time, during the grace period, it
  says picks were due and when they lock for good.
- A Supabase timer (`pick-reminders`, every 15 minutes, migration 0016) calls `/api/reminders`; the app decides when
  it's time, so the clock change and off-Thursday slates need no cron edits, and `weeks.reminded_at` keeps it to one
  send per week. A missed run still sends as long as the week hasn't locked.
- Menu: **Who'd get one?** previews the recipients and the scheduled time; **Send now** emails them immediately
  (without using up the week's scheduled reminder).
- Sent through Resend's API: set `RESEND_API_KEY` and `REMINDER_FROM` in Vercel.

## 0.13.1 — 2026-10-24 · Eliminator results record themselves
- The 10-minute scores job now also records the eliminator outcome once the group's team has played: a loss or tie
  is "survived", a win is "life lost". It never overwrites an outcome entered by hand.
- Week 6 (NY Jets lost 19-26 at New England) was stuck on "pending" because outcomes were only ever entered by hand;
  it's now recorded as survived.

## 0.13.0 — 2026-10-24 · History, reminders, hidden eliminator votes, recap
- **Pick history:** every pick change is logged (migration 0014): whose pick, from what to what, when, and by which
  account, or "via the sheet or Claude's routine" when the server made it.
  - Shown under each game's details.
  - You see your own until the reveal, then everyone's.
- **Phone notifications** (web push, migration 0015). Menu → Notifications → Turn on (iPhone: from the Home Screen app).
  - Thursday reminders 3 hours before picks are due to anyone not locked, plus a last call at 45 minutes.
  - **Claude safety net:** 30 minutes before picks are due, Brad is alerted if Claude doesn't have a pick in every game.
  - Each reminder goes out once (`push_log`). A Supabase timer runs every 15 minutes on Thursdays.
- **Eliminator votes are hidden** until the reveal, like picks (migration 0013).
  - Everyone sees who has voted, not for whom.
  - Brad's early entry preview includes the group's eliminator team.
- **Weekly recap card** on finished weeks, with a Share button that copies a text version for the group chat.
  - Entry record and winnings.
  - Best and worst picker.
  - All-four-agreed and Claude tie-break records.
  - Eliminator result and lives.
  - Season entry record.

## 0.9.2 — 2026-10-22 · This week's Entry card in the sidebar
- **Desktop sidebar: a card for this week's entry**, set apart with an accent edge under the section list. While the
  week is open it shows the countdown until picks are due (amber during the grace period), your pick count and how
  many have locked. Once the week locks it shows the Entry record up to the minute, counting the side that's covering
  in games still being played, with how many are live and final and when the scores were last fetched. Finished
  weeks show "Final" and the week's winnings. Clicking it opens that week.
- **Entry selections, line by line.** "Entry selections ›" on the card, and a button under the Week tab's rail (and on
  phones), opens the week's entry: each line's team and spread, how it got there (4-0, 3-1, Claude on a 2-2 split or
  when someone didn't pick, or Brad's override), who's on it, and Win/Loss/Push or Covering/Behind while the game is on.
  A summary counts the 4-0s, 3-1s, Claude's tie-breaks and overrides; Brad gets a Copy button. Hidden until everyone
  has locked or the week locks, like the picks themselves.
- The live-scores poll moved to a shared hook (`useLive`) so the card and the Week tab reuse one fetch when they're
  watching the same week.





## 0.12.1 — 2026-10-22 · Big weekly record
- Once a week locks, its record shows big and bold in the header: Entry (largest), then You.
  Bright green when winning, red when losing, white when even.
- Desktop: next to the week title. Phones: its own row under the title.
- It counts who's covering in games still being played, and the strip below says how many games are live or done.

## 0.12.0 — 2026-10-22 · Compare: you vs everyone and the group
- New **Compare** view in the Pool tab, with heatmaps of one picker's win-% gap in points. Blue means better, red worse, grey even.
  - Compare against the other players, against the group (Entry and Majority), or **Both**.
  - **By type of game:** Overall, "When you differed" (games where the two picked opposite sides), favourites,
    underdogs, NFL, college, spread bands and 2-2 splits.
  - **By week:** the same gaps for every graded week.
- Defaults to you; any picker can be chosen. Tap or hover a cell for both records. Each chart has a table view.

## 0.11.0 — 2026-10-22 · Tap your name to sign in
- No email link and no PIN: the sign-in screen shows Brad, Andrew, Kevin and Eric, and tapping a name signs you in
  as that person (`/api/enter`). You stay signed in on that device as before.
- Each person still gets their own session, so "only you can change your picks", locks and hidden picks still apply
  per name. But nothing checks that you are who you tap: **anyone with the link can sign in as anyone.** Brad chose
  this knowingly.
- The account password behind each name is derived on the server from the secret key and never sent anywhere.

## 0.10.0 — 2026-10-22 · Picks sync both ways with the sheet
- Until the open week locks, picks sync **both ways** with the Picks tab every 10 minutes (Supabase timer →
  `/api/sheet/sync`).
  - Whichever side changed since the last sync wins, and the app wins if both did.
  - A pick typed in the sheet goes into the app; a pick made in the app goes into the sheet.
  - Locked players' picks always come from the app.
  - Names that aren't one of the game's two teams are skipped and reported.
  - `pick_sync` (migration 0012) remembers the last synced value per person and game.
- Menu buttons: **Import from sheet** (the sheet's picks win) and **Export to sheet** (the app's win), for right now.
- Only the open week's rows and the pick columns (G–J, L) are touched. Past and future weeks never are.
- Picks are written to the sheet as they're made, so anyone with the sheet link can see them before the lock (Brad's call).

## 0.9.4 — 2026-10-22 · Brad's early look at the weekly entry
- From noon Thursday (picks due), once Claude has a pick in every game, Brad gets **View weekly entry (admin)** in the
  picks card. It shows the group entry for every game, marks the ones Claude decided on a 2-2 split, and includes the
  eliminator team, with Copy. No need to wait for the 2:30 lock.
- The database works it out (`admin_entry`, migration 0011) and returns it only to the admin and only after the due time.
  It gives the entry only, so individual picks stay hidden until the lock or until everyone locks.

## 0.9.3 — 2026-10-22 · Sheet write stays inside its week
- The write-back refuses any cell outside the week's own rows on the Picks tab, and any blank value. Past and future
  weeks, and the "Picks / Brad Andrew Kevin Eric" headers, are never touched. Test added.
- Dry run for Week 7: 153 cells, all in rows 202–231 (plus Week 7's Eliminator row). 93 fill empty cells, 49 already
  match, and 11 replace the sheet's Claude picks with the app's.

## 0.9.2 — 2026-10-22 · Everyone owns their picks
- Only you can enter, change or lock your picks. Brad's "Picking as" now lists just Brad and Claude, and the database
  enforces the same rule (migration 0010).
- **Force entry is gone.** The group entry is the majority (3 of 4), and Claude's pick decides only 2-2 splits.
  It had never been used. A database check keeps `entry_override` empty.
- The eliminator's group-team override is unchanged.

## 0.9.1 — 2026-10-22 · The week moves forward on its own
- **Lines are checked every 30 minutes** (Supabase timer `lines-sync`, migration 0009, calling `/api/lines/sync?push=0`),
  not just once a day at 8 AM CT. The next week shows up in the app within half an hour of John posting its lines, with
  no need to tap Refresh lines. The daily Vercel run still does the sheet write-back safety net; `?push=0` skips it.
- **The app moves to the new week by itself.** When a refresh (coming back to the foreground, or the minute-by-minute
  check while picks are hidden) finds that a new week has opened, the Week, Elim and menu screens go to it. Browsing an
  older week isn't interrupted otherwise.
- Tests for which week the app lands on.
- Live scores: "Central Florida" on the sheet now matches ESPN's "UCF" (the one Week 7 game that wasn't auto-grading).

## 0.9.0 — 2026-10-20 · Rest of the season on the schedule
- Weeks 7–15, Bowl, Weeks 16–18, CFP and Playoffs are listed as **upcoming** (from the Summary tab), each with an
  estimated Thursday 2:30 PM CT lock; Bowl, CFP and Playoffs are "date TBD". They show in the week menu as
  "Lines not posted yet" and stay out of standings and stats until they have games.
- The lines sync now **fills the upcoming week** when John posts its slate, instead of always adding a new one. The
  lock is the Thursday after the lines post, unless Brad already set one for that week.
- `npm run sheet -- schedule [--apply]` lists or adds the remaining weeks.

## 0.8.1 — 2026-10-18 · Clearer game rows
- **✓ now means the group entry** (it replaces the black "E" box), shown before the team name once picks are revealed.
- **Your pick is the tinted row.** While everyone else's picks are hidden, it also carries a "Your pick" label; after
  the reveal your chip is ringed among the others.
- Pick chips overlap like an avatar stack and the left column is narrower, so team names keep more room on phones.
- The key above the games is always shown and lists only what's on screen.

## 0.8.0 — 2026-10-18 · Personal locks and hidden picks
- **Lock my picks**: once you've picked every game you can lock. Until then, and until you lock, you can change
  anything. You can unlock again while others are still picking.
- **Picks are hidden** from everyone else until all four have locked and Claude has a pick in every game, or the
  2:30 PM lock passes. Enforced by the database (migration 0008: `pick_locks`, `private.week_revealed`), not just
  the screen. Everyone sees how many games each person has picked and who has locked (`pick_counts`).
- When the last person locks, the **group entry is final**: picks are revealed and written to the sheet right away
  (`/api/sheet/lock-push`), without waiting for the deadline. Nobody can unlock after that.
- After each new pick the list **jumps to the next game you haven't picked**; after the last one it lands on the lock button.
- While picks are hidden, the app checks every minute for who has locked.
- Tested the database rules by acting as Andrew: own picks only, can't change after locking, can't lock for
  someone else, everything visible once the group locks.

## 0.7.2 — 2026-10-18 · Soft deadline with a grace period
- Picks are now **due Thursday at noon CT** (soft deadline) and **lock at 2:30 PM CT** (hard lock, unchanged).
  The 150 minutes between is a grace period: anyone can still pick, and the header turns amber with
  "Grace period · locks in …".
- The lock, the sheet write 5 minutes after it, and the database rules are unchanged; only what the app shows moved.
- Grace period is a setting (`grace_minutes`, migration 0007) Brad can change in the menu.
- Tests for the due/grace/locked phases.

## 0.7.1 — 2026-10-18 · Cleaner weekly picks
- Phones: the open week no longer repeats the deadline three times; the header carries it, and the progress card
  is a slim meter plus one line of everyone's pick counts.
- "Copy entry" is now Brad-only on the desktop rail (the sheet write at the deadline does the job); the rules
  paragraph is shorter and desktop-only.
- "To pick" is the default while you have blanks, and a game stays in the list after you pick it, so rows don't
  jump out from under your thumb. Shows "All picked" when done.
- Brad's "Picking as" selector moved into the progress card, freeing a row above the games.

## 0.7.0 — 2026-10-17 · The Pool league page
- New **League** tab: THE POOL (45 entries) from BAKE's point of view, read from the league's Google Sheet
  (Champ, Money and Elim tabs via CSV export, cached 10 minutes).
  - Overview: championship rank, wins behind the leader and behind 4th place (last paid spot), money won, elimination.
  - **Chance to finish in the money**: Monte Carlo of 5,000 seasons over the games left. Each entry's pick rate is
    drawn from a Beta posterior (its record blended with the field average, 300-game prior), the rest of the season
    is played out, ties split payouts. Shows odds of top 4 and of 1st, expected payout, projected final wins (10th–90th).
  - "Chasing the money" gap chart (vs leader, vs 4th place) and weekly finishes (field range, middle half, BAKE).
  - Leaderboard: all 45 entries, sortable, BAKE pinned, weekly wins, rank change, money and odds.
  - Money leaders and the elimination field.
- Games graded/remaining come from this app's weeks and the BAKE sheet's Summary tab (same slate as THE POOL).

## 0.6.0 — 2026-10-17 · sports-app redesign
- Dark scoreboard header and desktop sidebar; stronger contrast for small text; uppercase section labels.
- Week tab rebuilt as scoreboard rows: status column (live clock, Final, or kickoff time), one row per team with
  score and spread, a green edge on the team covering, ✓ on your pick, an "E" marker for the group entry.
- Games grouped into Live now → each upcoming day (kickoff order) → Final.
- Sticky summary line in the header: picks progress and countdown before the deadline; live Entry and your record after.
- Tap the week title for a week menu with each week's status and Entry record.
- Live data loads from six days before the deadline (kickoff times) and refreshes every minute only when a game
  is live or about to start, otherwise every 5 minutes.
- Pool split into Standings / Matchups / Breakdowns; heatmaps show whole percentages.

## 0.5.0 — 2026-10-17 · live scores
- Live scores from ESPN's public scoreboard: game cards show the score, clock (pulsing red while live), and which
  side is covering the spread right now; the locked-week summary shows a live Entry record.
  Refreshes every minute while the app is open during a week's games.
- Finished games are graded automatically every 10 minutes (Supabase timer → `/api/scores/sync`): final score
  vs the spread decides who covered. Never overwrites a result that was entered by hand. Any new results are
  then written to the Google Sheet.
- Team names are matched sheet → ESPN (NFL by abbreviation; college by school name with the sheet's "U" prefix
  and aliases like Pitt, UNC, Cal, Miami (FL)). All 30 Week 6 games match.

## 0.4.1 — 2026-10-17
- Removed "Import weeks from the sheet" (menu button, `/api/import-history` route and `npm run sheet -- import`).
  The app is now the source of truth and writes to the sheet; importing could have overwritten picks made in the app.

## 0.4.0 — 2026-10-16 · deadline + write-back
- Deadline is now **Thursday 2:30 PM Central** (follows the CDT/CST change). Past weeks keep their old noon deadline.
- Picks, eliminator votes, overrides and results are written into the Google Sheet 5 minutes after each deadline
  (Supabase timer), again by the daily job (catches results), or on demand from the menu. Matches rows by team names;
  fills an empty week block with games and lines; never blanks a cell or touches formula columns.
- Needs a Google service account with Editor access to the sheet (`GOOGLE_SERVICE_ACCOUNT_KEY`).

## 0.3.0 — 2026-10-16 · redesign + desktop analytics
**Design (mobile and desktop share one system)**
- New colour system: warm-neutral surfaces, ink text, one navy accent for "you / selected".
- Fixed colour per picker, used in every chip, legend, chart and table: Brad blue, Andrew orange, Kevin aqua,
  Eric yellow, Claude pink; the Entry is ink. Validated for colour-blind separation in light and dark
  (dataviz validator: all checks pass; three light colours sit under 3:1, so every chart has a legend,
  direct labels and a table view).
- One typeface (IBM Plex Sans) instead of three; tabular figures only where numbers line up; sentence-case labels.
- Mobile: game cards about 40% shorter (no team-colour stripes, spread inline), clearer countdown with a
  progress meter, icon tab bar.

**Desktop (1024px and wider)**
- Left sidebar with a running season summary; Week shows games in two columns beside a sticky status rail.
- Pool becomes a dashboard: stat tiles, standings, a "season race" line chart (games over .500 per week, with
  crosshair tooltip), heatmaps for week-by-week win %, head to head and win % by type of game (blue above .500,
  red below, grey at even), agreement and solo-pick bars, money and weekly records, and drill-down into Explore.
- Eliminator and Explore get two-column layouts; Explore's filters are always visible.
- Every chart has a Chart/Table toggle.

## 0.2.1 — 2026-10-16
- Sign-in emails set for Brad (admin), Andrew, Kevin and Eric.
- Confirmed: Week 2's 2-2 games were decided by Claude (Entry 16-14). The sheet's Summary shows 12-18 because its
  Week 2 Majority column was left blank on ties; the app is right.
- Money: the sheet's $1,250 is 21 × $59.52 season entries set before the season; the $100 eliminator re-entry was never
  added to it. The app counts both: net -$1,150, -$287.50 each (the sheet shows -$1,050).

## 0.2.0 — 2026-10-16 · real data
- Imported Weeks 1–6 from the live sheet: 180 games, 900 picks, 151 results, eliminator votes, $200 winnings.
  Every player's weekly record matches the Summary tab.
- Season periods follow the Summary tab: Weeks 1–15, Bowl, 16–18, CFP, Playoffs. Each has a label, and its
  game count comes from the sheet (e.g. Week 14 = 23 games, CFP = 11) instead of assuming 30.
- Money now matches the sheet's model: a $1,250 season entry paid up front (set in the menu), plus buy-backs, minus winnings.
- Sheet parser forgives small typos in team names (the sheet has "Virgina Tech").
- `npm run sheet -- import|lines [--csv dir] [--apply]` runs the import or lines sync from the terminal,
  from Google or from a folder of CSV exports.
- Tests now also run against a CSV export of the real sheet (179 tests).
- Recorded eliminator outcomes for Weeks 1–5 (survived ×4, life lost in Week 5).
- Sheet reader uses Google's CSV export link per tab (found by tab name). Google's "gviz" CSV reshuffled this sheet's
  header rows and returned empty weeks, so it is no longer used. Verified that the live sheet parses identically to the export.
- Tested against the live sheet: lines sync ("Week 6 already matches"), history import, cron route auth, admin-only route, login allow-list.

## 0.1.1 — 2026-10-16
- Eliminator: 1 life to start plus paid buy-backs ($100 each, 1 bought so far), replacing the guessed "2 lives".
  Buy-backs count toward money. Brad adjusts them on the Elim tab.
- "Other money" list in the admin menu for one-off costs or winnings.
- Money card now explains its total (weekly entries + buy-backs + other).
- The sheet's Lock column stays ignored, as confirmed.

## 0.1.0 — 2026-10-16 · first build

**Built**
- Next.js PWA with four tabs (Week, Pool, Elim, Explore) based on the original console artifact's design.
- Supabase schema (players, weeks, games, picks, eliminator, settings) with row-level security.
- Email magic-link sign-in, limited to emails on the pool list.
- Lines sync from the sheet's Converter tab (daily cron + admin Refresh button with preview).
- One-click history import from the Picks, Eliminator and Summary tabs.
- Admin tools: results, entry overrides, Claude's picks, eliminator outcome/override, deadline, fee, winnings, player emails.

**Quality improvements made automatically**
- Scoring logic checked against all 150 graded games from the sheet (majority, entry, splits, every season record).
- Security: picks can only be written by their owner before the deadline (enforced in the database, not just the UI); helper functions moved out of the public API; secret keys server-only.
- Upgraded Next.js 15.5.4 → 15.5.28 and pinned patched postcss/sharp (`npm audit` reports 0 issues).
- The sheet parser flags games where it can't tell the favourite, instead of guessing silently.
- A refused write rolls the screen back and shows why; the app refreshes when it returns to the foreground.
- Deadlines are computed in US Central time, including the November clock change.
- Empty states, loading states, keyboard/Escape support on sheets, labelled buttons for screen readers, dark mode.
- Demo data loads only in demo mode, keeping it out of the production bundle.

**Changed from the sheet / artifact**
- The "Copy entry" button shows how many picks are still missing instead of looking finished while Claude's picks fill the gaps.
