"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { fmtDay, fmtDeadline, fmtShort, fmtTime, phaseOf, softDeadline, timeLeft } from "@/lib/deadline";
import { chipClass, colorOf, cvar } from "@/lib/players";
import {
  BOT, ENTRY, entryHow, entryLines, labelOf, entryPick, fmtPct, fmtRec, grade, groupLocked, humans, HUMANS_LABEL, isGraded, isOpen,
  majority, MAJORITY, money, pickedCount, record, revealed, split, SUBMITTED_LABEL,
  type Game, type Rec, type Week,
} from "@/lib/scoring";
import type { EntryRow, HistoryRow } from "@/lib/data";
import type { LiveGame } from "@/lib/scores";
import { EntrySheet } from "./EntrySheet";
import { IconCheck, IconChevronRight, IconLock } from "./icons";
import { ActSwitch, Board, clock, LiveAct, Slip, SlipDock, type Act, type Section } from "./WeekActs";
import { projected, useLive, type LiveMap } from "./useLive";
import { nameSize, spreadFor } from "@/lib/teams";
import { RecapCard } from "./Recap";
import { Header, Sheet, WeekNav } from "./ui";
import { useApp } from "./store";

type Show = "all" | "todo" | "ties";

const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });


/** Live now → upcoming by day (in kickoff order) → final. Without live data, one plain list. */
function sections(games: Game[], live: LiveMap): Section[] {
  if (!live.size) return [{ key: "all", title: "All games", games }];
  const done = (g: Game) => !!g.result || live.get(g.num)?.state === "post";
  const now = games.filter((g) => !done(g) && live.get(g.num)?.state === "in");
  const later = games.filter((g) => !done(g) && live.get(g.num)?.state !== "in")
    .sort((a, b) => (live.get(a.num)?.start ?? "").localeCompare(live.get(b.num)?.start ?? "") || a.num - b.num);
  const out: Section[] = [];
  if (now.length) out.push({ key: "live", title: "Live now", live: true, games: now });
  for (const g of later) {
    const s = live.get(g.num)?.start;
    const day = s ? dayFmt.format(new Date(s)) : "Time TBD";
    const last = out.at(-1);
    if (last?.key === `day:${day}`) last.games.push(g);
    else out.push({ key: `day:${day}`, title: day, games: [g] });
  }
  const finals = games.filter(done);
  if (finals.length) out.push({ key: "final", title: "Final", games: finals });
  return out;
}

export function WeekTab() {
  const { season, me, isAdmin, demo, weekIdx, reload, toast, setMenu } = useApp();
  const week = season.weeks[weekIdx];
  const { live, updatedAt } = useLive(week, demo);
  const [as, setAs] = useState(me);
  const [show, setShow] = useState<Show>("all");
  // "To pick" holds on to the games that were blank when it was chosen, so a row doesn't vanish the moment you pick it.
  const [todo, setTodo] = useState<Set<number>>(new Set());
  const [detail, setDetail] = useState<Game | null>(null);
  const [picker, setPicker] = useState(false);
  const [lines, setLines] = useState(false);
  // The week picks its own act (Picks, Live or Recap); this is the one you switched to by hand, if any.
  const [actPick, setActPick] = useState<Act | null>(null);
  const ids = humans(season.players).map((p) => p.id);
  const blanks = (week?.games ?? []).filter((g) => !g.picks[as]).map((g) => g.num);
  const pickShow = (s: Show) => { if (s === "todo") setTodo(new Set(blanks)); setShow(s); };

  const weekKey = week?.id ?? week?.week, weekOpen = !!week && isOpen(week);

  // While picks are hidden, check every minute who has locked (and, once the group has, load everyone's picks).
  const weekVisible = !!week && revealed(week, season.players);
  useEffect(() => {
    if (!weekOpen || weekVisible || demo) return;
    const t = window.setInterval(() => document.visibilityState === "visible" && void reload(), 60_000);
    return () => window.clearInterval(t);
  }, [weekOpen, weekVisible, demo, reload]);

  // When the last person locks, the group entry is final: load everyone's picks and write them to the sheet now.
  const pushedFor = useRef<number | null>(null);
  const final_ = !!week && weekOpen && groupLocked(week, season.players);
  useEffect(() => {
    if (!final_ || !week?.id || demo || pushedFor.current === week.id) return;
    pushedFor.current = week.id;
    void reload();
    fetch("/api/sheet/lock-push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekId: week.id }) })
      .then((r) => { if (!r.ok) throw new Error(); })
      .catch(() => toast("Picks are locked, but writing them to the sheet failed. It will retry on its own.", true));
  }, [final_, week?.id, demo, reload, toast]);

  // After a new pick, scroll to the next game you haven't picked (in screen order, wrapping to the top).
  const jumpFrom = (num: number) => window.setTimeout(() => {
    const rows = [...document.querySelectorAll<HTMLElement>("[data-num]")];
    const at = rows.findIndex((el) => el.dataset.num === String(num));
    const next = [...rows.slice(at + 1), ...rows.slice(0, Math.max(0, at))].find((el) => el.dataset.blank === "1");
    // That was the last one: bring up the lock button instead.
    (next ?? document.querySelector<HTMLElement>(".done-bar"))?.scrollIntoView({ block: "center" });
  }, 30);

  // Land on "To pick" when a week opens with games left to pick, otherwise on everything.
  useEffect(() => {
    const left = (week?.games ?? []).filter((g) => !g.picks[as]).map((g) => g.num);
    setTodo(new Set(left));
    setShow(weekOpen && left.length ? "todo" : "all");
    setActPick(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekKey, weekOpen, as]);

  const [resShow, setResShow] = useState<"all" | "W" | "L">("all");
  const nav = <WeekNav />;

  if (!week) {
    return (<>
      <Header title="This week" right={nav} />
      <main className="wrap"><div className="empty"><b>No lines yet</b>
        {isAdmin ? "Open the menu and tap Refresh lines to pull this week from the sheet." : "Brad will load this week's lines from John's sheet soon."}
        {isAdmin && <div><button className="btn" onClick={() => setMenu(true)}>Open the menu</button></div>}
      </div></main>
    </>);
  }

  const open = isOpen(week);
  const graded = isGraded(week);
  const final = week.games.every((g) => g.result);
  const visible = revealed(week, season.players);
  const locked = !!week.locks?.includes(as);
  const canPick = open && !locked;
  const view: Show = open && (show !== "ties" || visible) ? show : "all";
  const filtered = week.games.filter((g) =>
    view === "todo" ? todo.has(g.num) : view === "ties" ? split(g, ids) === "2-2" : true);
  const secs = sections(filtered, live);
  const playing = week.games.filter((g) => !g.result && live.get(g.num)?.state === "in").length;
  const proj = projected(week, live);
  const shown = detail && week.games.find((g) => g.id === detail.id && g.num === detail.num);

  // Three acts: the Slip while picks are open, the live view while games are on, the recap once every game is final.
  const started = week.games.some((g) => { const st = live.get(g.num)?.state; return st === "in" || st === "post"; });
  const can: Record<Act, boolean> = { picks: true, live: !final && live.size > 0 && (!open || started), recap: final };
  const act: Act = actPick && can[actPick] ? actPick : open ? "picks" : final ? "recap" : can.live ? "live" : "picks";
  // The compact slip is for choosing; once everyone's picks are showing, the full cards take over.
  const useSlip = open && !visible;
  const asHuman = humans(season.players).some((p) => p.id === as);

  const dl = deadlines(week, season.graceMinutes);
  const mine = week.games.filter((g) => g.picks[as]).length;
  const summary = open ? (
    <div className="summary when-open">
      <span>{as === me ? "You" : season.players.find((p) => p.id === as)?.name} {mine}/{week.games.length} picked</span>
      <span className="sep" />
      {dl.phase === "grace"
        ? <span className="late">Grace period · locks in {dl.toLock}</span>
        : <span className="q">{dl.toDue ? `Due in ${dl.toDue}` : "No deadline set"}</span>}
    </div>
  ) : (playing > 0 || (!final && graded)) ? (
    <div className="summary">
      {playing > 0 && <span><span className="live-dot" />{playing} live{updatedAt ? ` · updated ${timeFmt.format(updatedAt)}` : ""} · records include who&apos;s covering now</span>}
      {!playing && <span className="q">{proj.filter((g) => g.result).length}/{week.games.length} games done</span>}
    </div>
  ) : undefined;

  // The week's record, big and bright in the header once picks are locked: the entry first, then yours.
  const recTone = (r: Rec) => (r.w > r.l ? "up" : r.l > r.w ? "down" : "even");
  const entryRec = record(proj, ENTRY, ids), myRec = record(proj, me, ids);
  const bigRec = (cls: string) => open ? undefined : (
    <div className={`bigrec ${cls}`} aria-label={`${labelOf(week)} entry ${fmtRec(entryRec)}, you ${fmtRec(myRec)}`}>
      <div className={`r main ${recTone(entryRec)}`}><span>Entry</span><b>{fmtRec(entryRec)}</b></div>
      <div className={`r ${recTone(myRec)}`}><span>You</span><b>{fmtRec(myRec)}</b></div>
    </div>
  );

  const sub = open ? (!dl.due ? "Open for picks"
      : dl.phase === "grace" ? `Picks were due ${fmtTime(dl.due)} · lock ${fmtTime(week.deadline!)}`
      : `Picks due ${fmtShort(dl.due)}`)
    : final ? "Final" : playing ? "Games in progress" : graded ? "In progress" : "Locked";

  return (<>
    <Header title={labelOf(week)} sub={sub} right={nav} score={bigRec("in-bar")} onTitle={() => setPicker(true)}
      strip={open ? summary : <>{bigRec("in-strip")}{summary}</>} />
    <main className={`wrap${act === "picks" && useSlip ? " has-dock" : ""}`}>
      <div className="week-layout">
        <div>
          {(can.live || can.recap) && <ActSwitch act={act} can={can} onChange={setActPick} />}
          {act === "picks" && open && <div className="mob-only"><Status week={week} as={as} setAs={setAs} compact /></div>}
          {act === "recap" && (<>
            <div className="mob-only gap-s"><RecapCard week={week} /></div>
            <Board week={week} games={proj} live={live} onMore={setDetail} />
          </>)}
          {act === "live" && (<>
            <LiveAct week={week} live={live} visible={visible} onMore={setDetail} />
            {visible && <Board week={week} games={proj} live={live} onMore={setDetail} />}
          </>)}
          {act === "picks" && <section>
            {(open || isAdmin) && (
              <div className="row wrap-row week-tools">
                {open && (
                  <div className="pills" role="group" aria-label="Show">
                    {(visible ? ["all", "todo", "ties"] as Show[] : ["all", "todo"] as Show[]).map((s) => (
                      <button key={s} className="pill" aria-pressed={view === s} onClick={() => pickShow(s)}>
                        {s === "all" ? "All games" : s === "todo" ? "To pick" : "2-2 splits"}
                        <small>{s === "all" ? week.games.length : s === "todo" ? blanks.length
                          : week.games.filter((g) => split(g, ids) === "2-2").length}</small>
                      </button>
                    ))}
                  </div>
                )}
                {/* Phones: "Picking as" shares this row instead of taking one of its own above the games. */}
                {open && isAdmin && (
                  <select aria-label="Picking as" value={as} onChange={(e) => setAs(e.target.value)} className="btn sm mob-only as-pick">
                    {season.players.filter((p) => p.id === me || p.kind === "bot").map((p) => <option key={p.id} value={p.id}>{`As ${p.id === me ? "you" : p.name}`}</option>)}
                  </select>
                )}
              </div>
            )}
            {!open && visible && <ResultStrip games={proj} show={resShow} onShow={setResShow}
              onJump={(n) => { setResShow("all"); requestAnimationFrame(() => document.querySelector(`.rr[data-num="${n}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" })); }} />}
            {!open && visible && <div className="games rr-list">
              {proj.filter((g) => resShow === "all" || grade(entryPick(g, ids) ?? undefined, g.result) === resShow)
                .map((g) => <ResultRow key={g.id ?? g.num} game={g} live={live.get(g.num)} onMore={() => setDetail(g)} />)}
            </div>}
            {!useSlip && open && <div className="cover-key">
              <span><u />{as === me ? "Your pick" : `${season.players.find((p) => p.id === as)?.name}'s pick`}</span>
              {visible && <span><IconCheck className="icon sm entry-ck" />Group entry</span>}
              {(live.size > 0 || week.games.some((g) => g.result)) && <span><b className="cov-eg">−3.5</b>Green spread: covers</span>}
            </div>}
            {useSlip && <Slip secs={secs} as={as} canPick={canPick} live={live} onMore={setDetail} onPicked={jumpFrom} />}
            {!useSlip && (open || !visible) && secs.map((sec) => (
              <div key={sec.key}>
                <h2 className={`sec-h${sec.live ? " live" : ""}`}>
                  {sec.live && <span className="live-dot" />}{sec.title}<span className="n">{sec.games.length}</span>
                </h2>
                <div className="games">
                  {sec.games.map((g) => <GameRow key={g.id ?? g.num} game={g} open={canPick} hidden={!visible} as={as} live={live.get(g.num)}
                    onMore={() => setDetail(g)} onPicked={() => jumpFrom(g.num)} />)}
                </div>
              </div>
            ))}
            {open && !blanks.length && !groupLocked(week, season.players) && humans(season.players).some((p) => p.id === as) && (
              <div className="done-bar">
                <span>{locked ? "Locked. You can unlock until everyone else has locked." : `All ${week.games.length} picked. Happy with them?`}</span>
                <LockButton week={week} as={as} />
              </div>
            )}
            {!filtered.length && <div className="empty"><b>{view === "todo" ? "All picked" : "Nothing here"}</b>{view === "todo" ? "Every game has your pick." : "No 2-2 splits this week."}
              <div><button className="btn" onClick={() => pickShow("all")}>{view === "todo" ? "Review all games" : "Show all games"}</button></div></div>}
          </section>}
          {!open && graded && <div className="mob-only card gap-b"><WeekStandings week={week} games={proj} /></div>}
          <div className="mob-only gap-b"><EntryLinesButton week={week} onOpen={() => setLines(true)} /></div>
        </div>
        <aside className="rail-col desk-only">
          {open && <div className="card"><Status week={week} as={as} setAs={setAs} /></div>}
          {open && <SeasonRace />}
          {final && <RecapCard week={week} />}
          {!open && <div className="card"><WeekStandings week={week} games={proj} /></div>}
          <EntryLinesButton week={week} onOpen={() => setLines(true)} />
        </aside>
      </div>
    </main>
    {act === "picks" && useSlip && asHuman && (
      <SlipDock picked={mine} total={week.games.length}
        due={dl.phase === "grace" ? `locks in ${dl.toLock}` : dl.toDue ? `due in ${dl.toDue}` : null}
        action={groupLocked(week, season.players) ? undefined : <LockButton week={week} as={as} />} />
    )}
    {shown && <GameSheet game={shown} week={week} hidden={!visible} live={live.get(shown.num)} onClose={() => setDetail(null)} />}
    {picker && <WeekPicker onClose={() => setPicker(false)} />}
    {lines && <EntrySheet week={week} live={live} onClose={() => setLines(false)} />}
  </>);
}

/** Where everyone stands on the season: one bar per picker, longest first, then the group entry and the money. */
function SeasonRace() {
  const { season, me } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const done = season.weeks.flatMap((w) => w.games).filter((g) => g.result);
  if (!done.length) return null;
  const rows = season.players.map((p) => ({ p, r: record(done, p.id, ids) })).sort((a, b) => b.r.w - a.r.w || a.r.l - b.r.l);
  const top = Math.max(1, ...rows.map((x) => x.r.w));
  const entry = record(done, ENTRY, ids), m = money(season);
  return (
    <div className="race">
      <p className="eyebrow">Season race</p>
      <ul>
        {rows.map(({ p, r }) => (
          <li key={p.id} className={p.id === me ? "me" : undefined}>
            <span className="nm">{p.name}</span>
            <span className="track" aria-hidden><i style={{ ...cvar(p.id), "--v": r.w / top } as CSSProperties} /></span>
            <b>{fmtRec(r)}</b>
          </li>
        ))}
      </ul>
      <p className="hint flush">Group entry {fmtRec(entry)}. Net {m.each < 0 ? "−" : ""}${Math.abs(m.each).toFixed(0)} each.</p>
    </div>
  );
}

/** Opens the week's entry line by line; says so when the picks are still hidden. */
function EntryLinesButton({ week, onOpen }: { week: Week; onOpen(): void }) {
  const { season } = useApp();
  const shown = revealed(week, season.players);
  const ids = humans(season.players).map((p) => p.id);
  const n = shown ? week.games.filter((g) => entryPick(g, ids)).length : 0;
  return (
    <button className="btn entry-lines" onClick={onOpen}>
      <span>Entry selections</span>
      <small>{shown ? `${n} of ${week.games.length} lines` : "hidden until everyone locks"}</small>
    </button>
  );
}

function WeekPicker({ onClose }: { onClose(): void }) {
  const { season, weekIdx, setWeekIdx } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  return (
    <Sheet title="Choose a week" onClose={onClose}>
      <div className="list">
        {season.weeks.map((w, i) => {
          const fin = w.games.length > 0 && w.games.every((g) => g.result);
          const status = isOpen(w) ? "Open" : fin ? "Final" : isGraded(w) ? "In progress" : "Locked";
          return (
            <button key={w.week} className="slice" aria-current={i === weekIdx ? "true" : undefined}
              onClick={() => { setWeekIdx(i); onClose(); window.scrollTo({ top: 0 }); }}>
              <span className="k">{labelOf(w)}<small>{status}</small></span>
              <span className="r">{isGraded(w) ? `Entry ${fmtRec(record(w.games, ENTRY, ids))}` : ""}</span>
              <span className="go"><IconChevronRight className="icon sm" /></span>
            </button>
          );
        })}
        {(season.upcoming ?? []).map((u) => (
          <div key={`u${u.week}`} className="slice upcoming" aria-disabled="true">
            <span className="k">{u.label}<small>Lines not posted yet</small></span>
            <span className="r">{u.deadline ? `~${fmtShort(softDeadline(u.deadline, season.graceMinutes)).replace(/ \d.*$/, "")} ${fmtDay(u.deadline)}` : "Date TBD"}</span>
            <span className="go" />
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/** Pick progress. Compact (phones) drops the countdown, which the header already shows. */
/** Soft deadline (picks due), hard lock, the phase between them and the time left to each. */
function deadlines(week: Week, grace: number) {
  const due = week.deadline ? softDeadline(week.deadline, grace) : null;
  return {
    due, phase: phaseOf(week.deadline, grace),
    toDue: due ? timeLeft(due) : null, toLock: week.deadline ? timeLeft(week.deadline) : null,
  };
}

function Status({ week, as, setAs, compact }: { week: Week; as: string; setAs(id: string): void; compact?: boolean }) {
  const { season, me, isAdmin, toast } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const dl = deadlines(week, season.graceMinutes);
  const grace = dl.phase === "grace";
  const mine = week.games.filter((g) => g.picks[as]).length;
  const entry = entryLines(week, ids);
  const missing = week.games.reduce((n, g) => n + ids.filter((id) => !g.picks[id]).length, 0);
  const total = week.games.length;
  const isHuman = humans(season.players).some((p) => p.id === as);
  const locked = !!week.locks?.includes(as);
  const final = groupLocked(week, season.players);
  const waiting = humans(season.players).filter((p) => !week.locks?.includes(p.id)).map((p) => p.name);
  const claudeLeft = total - pickedCount(week, "claude");
  // Brad can see the group entry once picks are due and Claude is in, without waiting for the lock.
  const [preview, setPreview] = useState(false);
  const canPreview = isAdmin && !final && dl.phase === "grace" && claudeLeft === 0 && !!week.id;

  async function copy() {
    try {
      await navigator.clipboard.writeText(entry.text);
      toast(`Copied ${entry.lines.length} lines`);
    } catch {
      toast("Couldn't reach the clipboard. Long-press to copy instead.", true);
    }
  }

  return (
    <section className={`status${compact ? " compact" : ""}`}>
      {!compact && <div>
        <div className="lock">
          <span className={`big${grace ? " late" : ""}`}>{(grace ? dl.toLock : dl.toDue) ?? "—"}</span>
          <span className="lab">{grace ? "grace period left" : dl.toDue ? "until picks are due" : week.deadline ? "Locked" : "No deadline set"}</span>
        </div>
        {dl.due && week.deadline && (
          <div className="lab">
            {grace ? `Picks were due ${fmtTime(dl.due)}. They lock at ${fmtTime(week.deadline)}.`
              : `Due ${fmtDeadline(dl.due)} · grace until ${fmtTime(week.deadline)}`}
          </div>
        )}
      </div>}
      {!compact && <div>
        <div className="row">
          {isAdmin ? (
            <label className="lab row">
              Picking as
              <select value={as} onChange={(e) => setAs(e.target.value)} className="btn sm">
                {/* Everyone owns their picks; the admin can only pick for themself and for Claude. */}
                {season.players.filter((p) => p.id === me || p.kind === "bot").map((p) => <option key={p.id} value={p.id}>{p.id === me ? `${p.name} (you)` : p.name}</option>)}
              </select>
            </label>
          ) : <span className="lab">Your picks</span>}
          {locked && <span className="tag accent">Locked</span>}
          <span className="spacer" />
          <b className="num">{mine} / {week.games.length}</b>
        </div>
        <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={week.games.length} aria-valuenow={mine}>
          <i style={{ "--v": mine / Math.max(1, week.games.length) } as CSSProperties} />
        </div>
      </div>}
      <div className="progress">
        {season.players.map((p) => {
          const n = pickedCount(week, p.id), lk = week.locks?.includes(p.id);
          return (
            <div key={p.id} className={lk || (p.kind !== "human" && n === total) ? "done" : ""}
              title={lk ? `${p.name} has locked` : `${p.name}: ${n} of ${total} picked`}>
              <i className="dot" style={cvar(p.id)} /><span>{p.name}</span><b>{lk ? <IconLock className="icon sm" aria-label="Locked" /> : n}</b>
            </div>
          );
        })}
      </div>
      {final ? (
        <p className="ok-note">Everyone has locked and Claude is in. The group entry is final.</p>
      ) : isHuman && <LockButton week={week} as={as} />}
      {canPreview && <button className="btn" onClick={() => setPreview(true)}>View weekly entry (admin)</button>}
      {preview && <EntryPreview week={week} onClose={() => setPreview(false)} />}
      {!final && (
        <p className="hint">
          Picks stay hidden until everyone locks{claudeLeft > 0 ? " and Claude is in" : ""}, or the deadline passes.
          {waiting.length > 0 && ` Waiting on ${waiting.join(", ")}${claudeLeft > 0 ? `; Claude has ${claudeLeft} to go` : ""}.`}
          {!waiting.length && claudeLeft > 0 && ` Claude has ${claudeLeft} to go.`}
        </p>
      )}
      {/* The entry writes itself to the sheet at the deadline; copying is a manual fallback for Brad. */}
      {isAdmin && !compact && (
        <button className="btn" onClick={copy} disabled={entry.blanks > 0}>
          {entry.blanks ? `${entry.blanks} game${entry.blanks > 1 ? "s" : ""} still blank`
            : missing ? `Copy entry · ${missing} picks missing` : `Copy entry · ${entry.lines.length} lines`}
        </button>
      )}
      {!compact && (
        <p className="hint">
          Submitted = a human&apos;s call if one is made, else the Humans majority (3 of 4), else Claude as the 2-2 tiebreaker.
          It goes into the sheet as soon as everyone locks, or at the deadline.
        </p>
      )}
    </section>
  );
}

/** Brad's early look at the group entry and eliminator team, from the database (only he can get it, only after noon). */
function EntryPreview({ week, onClose }: { week: Week; onClose(): void }) {
  const { previewEntry, previewElim, toast } = useApp();
  const [rows, setRows] = useState<EntryRow[] | null>(null);
  const [elim, setElim] = useState<string | null>(null);
  useEffect(() => {
    previewEntry(week.id!).then(setRows).catch((e: Error) => { toast(e.message, true); setRows([]); });
    previewElim(week.id!).then(setElim).catch(() => setElim(null));
  }, [week.id, previewEntry, previewElim, toast]);
  const byNum = new Map((rows ?? []).map((r) => [r.num, r]));
  const ties = (rows ?? []).filter((r) => r.how === "claude").length;
  const calls = (rows ?? []).filter((r) => r.how === "human").length;
  async function copy() {
    try { await navigator.clipboard.writeText(week.games.map((g) => byNum.get(g.num)?.entry ?? "").join("\n")); toast("Entry copied"); }
    catch { toast("Couldn't reach the clipboard.", true); }
  }
  return (
    <Sheet title={`${labelOf(week)} entry`} onClose={onClose} action={rows?.length ? <button className="link" onClick={copy}>Copy</button> : undefined}>
      {rows === null ? <p className="hint">Loading…</p> : !rows.length ? (
        <p className="hint">Not available yet: it opens once picks are due (noon Thursday) and Claude has a pick in every game.</p>
      ) : (<>
        <p className="hint flush">
          Only you can see this until picks lock. {rows.length - ties - calls} by the Humans majority, {ties} by Claude on a 2-2 split
          {calls ? `, ${calls} by a human call` : ""}.
          Individual picks stay hidden.
        </p>
        <div className="kv wide-lab">
          <span className="lab">Eliminator (team to lose)</span>
          <span><b>{elim ?? "No group pick yet"}</b></span><span />
        </div>
        <div className="list">
          {week.games.map((g) => {
            const r = byNum.get(g.num);
            return (
              <div className="kv wide-lab" key={g.num}>
                <span className="lab">{g.num}. {g.away} @ {g.home} <small>{g.line}</small></span>
                <span><b>{r?.entry ?? "—"}</b></span>
                {r?.how === "claude" ? <span className="tag signal">Claude</span> : r?.how === "human" ? <span className="tag accent">Human call</span> : <span />}
              </div>
            );
          })}
        </div>
      </>)}
    </Sheet>
  );
}

/** Lock or unlock one person's picks for the week. Locking needs every game picked. */
function LockButton({ week, as }: { week: Week; as: string }) {
  const { season, me, run } = useApp();
  const total = week.games.length;
  const mine = week.games.filter((g) => g.picks[as]).length;
  const name = season.players.find((p) => p.id === as)?.name;
  if (week.locks?.includes(as)) {
    return (
      <button className="btn" onClick={() => void run("setLock", week.id!, as, false)} disabled={!week.id}>
        <IconLock className="icon sm" />{as === me ? "Your" : `${name}'s`} picks are locked · Unlock
      </button>
    );
  }
  return (
    <button className="cta" onClick={() => void run("setLock", week.id!, as, true)} disabled={!week.id || mine < total}>
      {mine < total ? `Pick all ${total} to lock (${total - mine} left)` : `Lock ${as === me ? "my" : `${name}'s`} picks`}
    </button>
  );
}

function WeekStandings({ week, games }: { week: Week; games: Game[] }) {
  const { season, me } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const counted = games.filter((g) => g.result).length;
  const rows = [...season.players.map((p) => ({ id: p.id, name: p.name })), { id: MAJORITY, name: HUMANS_LABEL }, { id: ENTRY, name: SUBMITTED_LABEL }]
    .map((r) => ({ ...r, rec: record(games, r.id, ids) }))
    .sort((a, b) => b.rec.w - a.rec.w || a.rec.l - b.rec.l);
  return (<>
    <p className="eyebrow">{labelOf(week)} standings</p>
    <div className="list">
      {rows.map((r) => (
        <div key={r.id} className={`st no-rank${r.id === me ? " me" : ""}${r.id === ENTRY || r.id === MAJORITY ? " bench" : ""}`}>
          <span className="nm"><i className="dot" style={cvar(r.id)} />{r.name}</span>
          <span className="rc">{fmtRec(r.rec)}</span>
          <span className="pc">{fmtPct(r.rec)}</span>
        </div>
      ))}
    </div>
    <p className="hint">{counted} of {week.games.length} games counted, including who&apos;s covering in games still being played.</p>
  </>);
}

function GameRow({ game: g, open, hidden, as, live, onMore, onPicked }: {
  game: Game; open: boolean; hidden: boolean; as: string; live?: LiveGame; onMore(): void; onPicked(): void;
}) {
  const { season, me, run } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const entry = hidden ? null : entryPick(g, ids);
  const sp = hidden ? null : split(g, ids);
  // The Win / Loss word is about the submitted pick, never one person's own pick.
  const res = grade(entry ?? undefined, g.result);
  const started = !!live && live.state !== "pre";
  const finished = !!g.result || live?.state === "post";
  const coverTeam = g.result ?? (started ? live!.covering : null);

  const team = (t: string, isHome: boolean) => {
    const backers = season.players.filter((p) => g.picks[p.id] === t);
    const mine = g.picks[as] === t;
    const pickerName = season.players.find((p) => p.id === as)?.name;
    const score = started ? (isHome ? live!.homeScore : live!.awayScore) : null;
    // Season records: straight up from ESPN, against the spread worked out from ESPN's closing lines.
    const rec = (isHome ? live?.homeRec : live?.awayRec) ?? null;
    const ats = (isHome ? live?.homeAts : live?.awayAts) ?? null;
    const cls = ["mu-side", mine && "mine", entry === t && "entry", coverTeam === t && "cover", finished && coverTeam && coverTeam !== "PUSH" && coverTeam !== t && "out"].filter(Boolean).join(" ");
    return (
      <button className={cls} disabled={!open || !g.id} aria-pressed={mine}
        aria-label={`${t} ${spreadFor(t, g.fav, g.spread)}${score !== null ? `, ${score} points` : ""}${mine ? ", your pick" : ""}${entry === t ? ", group entry" : ""}${coverTeam === t ? (finished ? ", covered" : ", covering") : ""}`}
        onClick={async () => {
          if (mine || !g.id) return;
          const wasBlank = !g.picks[as];
          if (await run("setPick", g.id, as, t) && wasBlank) onPicked();
        }}>
        <span className={`nm${nameSize(t)}`}>
          <span className="tn">
            {t}
            {entry === t && <IconCheck className="icon sm entry-ck" />}
          </span>
          {(rec || ats) && (
            <span className="rec" aria-label={`${rec ? `record ${rec}` : ""}${ats ? `, ${ats} against the spread` : ""}`}>
              {rec && <b>{rec}</b>}{ats && <small>{ats} <i>ATS</i></small>}
            </span>
          )}
        </span>
        <span className="who">
          {/* While others are hidden, your pick gets a label instead of a lone chip. */}
          {hidden && mine && <span className={`chip mine-tag${chipClass(as)}`} style={{ background: colorOf(as) }}>{as === me ? "Your pick" : `${pickerName}'s pick`}</span>}
          {backers.filter((p) => !(hidden && p.id === as)).map((p) => (
            <span key={p.id} className={`chip${chipClass(p.id)}${p.id === as ? " me" : ""}`} style={{ background: colorOf(p.id) }} title={p.name}>{p.initial}</span>
          ))}
        </span>
        <span className="sc">{score ?? ""}</span>
        <span className="ln">{spreadFor(t, g.fav, g.spread)}</span>
      </button>
    );
  };

  const head = live?.state === "in" ? <span className="clock"><span className="live-dot" />{clock(live.detail)}</span>
    : finished ? <span className="fin">Final</span>
    : live?.start ? <span>{timeFmt.format(new Date(live.start))}</span>
    : <span>Game {g.num}</span>;

  return (
    <article className="mu full" data-num={g.num} data-res={res ?? undefined} data-blank={g.picks[as] ? undefined : "1"}>
      <button className="mu-meta" onClick={onMore} aria-label={`Details for ${g.away} at ${g.home}`}>
        {head}
        <span className={`lg ${g.league === "NFL" ? "nfl" : "cfb"}`}>{g.league}</span>{sp ? <span>Humans {sp}</span> : null}
        {res && <span className={`tag res ${res === "W" ? "win" : res === "L" ? "loss" : "signal"}`}>{res === "P" ? "Push" : res === "W" ? "Win" : "Loss"}</span>}
        <span className="more">Details<IconChevronRight className="icon sm" /></span>
      </button>
      <div className="mu-sides">{team(g.away, false)}{team(g.home, true)}</div>
    </article>
  );
}

/** A closed week's game as one scoreboard row. The submitted side is tinted by how it went; the word says the same. */
function ResultRow({ game: g, live, onMore }: { game: Game; live?: LiveGame; onMore(): void }) {
  const { season, me } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const entry = entryPick(g, ids);
  const started = !!live && live.state !== "pre";
  const finished = !!g.result || live?.state === "post";
  const cover = g.result ?? (started ? live!.covering : null);
  const res = grade(entry ?? undefined, cover);
  const tone = res === "W" ? "win" : res === "L" ? "loss" : res === "P" ? "push" : "";
  const word = !res ? null : res === "P" ? "Push" : finished ? (res === "W" ? "Win" : "Loss") : res === "W" ? "Covering" : "Behind";
  const line = (t: string, isHome: boolean) => {
    const score = started ? (isHome ? live!.homeScore : live!.awayScore) : null;
    const other = started ? (isHome ? live!.awayScore : live!.homeScore) : null;
    return (
      <span className={`rr-t${entry === t ? " sub" : ""}${finished && score !== null && other !== null && score < other ? " lost" : ""}`}>
        <span className="nm">{isHome && <span className="at">@</span>}{t}<small>{spreadFor(t, g.fav, g.spread)}</small></span>
        <span className="who">{season.players.filter((p) => g.picks[p.id] === t).map((p) => (
          <span key={p.id} className={`chip${chipClass(p.id)}${p.id === me ? " me" : ""}`} style={{ background: colorOf(p.id) }} title={p.name}>{p.initial}</span>
        ))}</span>
        <b className="sc">{score ?? ""}</b>
      </span>
    );
  };
  return (
    <button className={`rr ${tone}`} data-num={g.num} onClick={onMore}
      aria-label={`${g.away} at ${g.home}. Submitted ${entry ?? "nothing"}${word ? `, ${word.toLowerCase()}` : ""}. Details`}>
      <span className="rr-teams">{line(g.away, false)}{line(g.home, true)}</span>
      <span className={`tag res ${tone === "push" ? "signal" : tone}`}>{word ?? (live?.start ? timeFmt.format(new Date(live.start)) : `Game ${g.num}`)}</span>
    </button>
  );
}

/** The week's submitted picks in game order, one square each, and the filter that goes with them. */
function ResultStrip({ games, show, onShow, onJump }: { games: Game[]; show: "all" | "W" | "L"; onShow(s: "all" | "W" | "L"): void; onJump(num: number): void }) {
  const { season } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const gr = games.map((g) => ({ g, r: grade(entryPick(g, ids) ?? undefined, g.result) }));
  const w = gr.filter((x) => x.r === "W").length, l = gr.filter((x) => x.r === "L").length;
  let best = 0, run = 0;
  for (const x of gr) { run = x.r === "W" ? run + 1 : 0; best = Math.max(best, run); }
  return (
    <div className="rstrip">
      <div className="row wrap-row">
        <div className="pills" role="group" aria-label="Show">
          {([["all", "All", games.length], ["W", "Wins", w], ["L", "Losses", l]] as const).map(([k, label, n]) => (
            <button key={k} className="pill" aria-pressed={show === k} onClick={() => onShow(k)}>{label}<small>{n}</small></button>
          ))}
        </div>
        {best > 1 && <span className="run">Best run: {best} straight</span>}
      </div>
      <div className="sq" aria-label={`Submitted picks in game order: ${w} wins, ${l} losses`}>
        {gr.map(({ g, r }) => (
          <button key={g.num} className={r === "W" ? "win" : r === "L" ? "loss" : r === "P" ? "push" : ""} onClick={() => onJump(g.num)}
            aria-label={`Game ${g.num}, ${g.away} at ${g.home}${r ? `, ${r === "W" ? "win" : r === "L" ? "loss" : "push"}` : ""}`} />
        ))}
      </div>
    </div>
  );
}

const whenFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });

/** Every change to the picks on one game: who, from what to what, and when. */
function PickHistory({ gameId, hidden }: { gameId: number; hidden: boolean }) {
  const { season, history } = useApp();
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  useEffect(() => { history(gameId).then(setRows).catch(() => setRows([])); }, [gameId, history]);
  const name = (id: string | null) => season.players.find((p) => p.id === id)?.name ?? id ?? "";
  if (!rows?.length) return null;
  return (<>
    <p className="eyebrow gap-t">Pick history{hidden ? " (yours until the reveal)" : ""}</p>
    <div className="history">
      {rows.slice().reverse().map((r, i) => (
        <div key={i} className="h-row">
          <span className="h-when">{whenFmt.format(new Date(r.at))}</span>
          <span><i className="dot" style={cvar(r.player)} /><b>{name(r.player)}</b> {r.from ?? "—"} → {r.to ?? "cleared"}
            <small>{r.changedBy === null ? " · via the sheet or Claude's routine" : r.changedBy !== r.player ? ` · by ${name(r.changedBy)}` : ""}</small></span>
        </div>
      ))}
    </div>
  </>);
}

export function GameSheet({ game: g, week, live, hidden, onClose }: { game: Game; week: Week; live?: LiveGame; hidden?: boolean; onClose(): void }) {
  const { season, me, isAdmin, run } = useApp();
  const ids = humans(season.players).map((p) => p.id);
  const maj = majority(g, ids), entry = entryPick(g, ids), how = entryHow(g, ids);
  const sp = split(g, ids);
  const nameOf = (id?: string | null) => season.players.find((p) => p.id === id)?.name ?? null;
  type Row = [string, string, string | null, string?];
  const pickRow = (p: { id: string; name: string }): Row =>
    [p.id, p.name, g.picks[p.id] ?? null, hidden && !g.picks[p.id] ? "hidden until everyone locks" : undefined];
  const claude = season.players.find((p) => p.id === BOT);
  // Brad, Andrew, Kevin, Eric · Humans (only with a 3-of-4 majority) · Claude (tiebreaker only) · Submitted.
  const rows: Row[] = [
    ...humans(season.players).map(pickRow),
    ...(hidden ? (claude ? [pickRow(claude)] : []) : [
      [MAJORITY, HUMANS_LABEL, maj, maj ? (sp ?? undefined) : sp ? `no majority (${sp})` : undefined] as Row,
      ...(claude ? [[claude.id, claude.name, g.picks[BOT] ?? null, how === "claude" ? "tiebreaker" : g.picks[BOT] ? "not used" : undefined] as Row] : []),
      [ENTRY, SUBMITTED_LABEL, entry,
        how === "human" ? `human call${nameOf(g.entryOverrideBy) ? ` by ${nameOf(g.entryOverrideBy)}` : ""}`
        : how === "majority" ? "Humans" : how === "claude" ? "Claude tiebreak" : undefined] as Row,
    ]),
  ];
  const isHuman = ids.includes(me);
  // A human can make the call once picks are revealed (Brad any time), until the result is in.
  const canCall = !!g.id && !g.result && isHuman && (!hidden || isAdmin);
  const opts = useMemo(() => [g.away, g.home], [g.away, g.home]);

  return (
    <Sheet title={`${g.away} at ${g.home}`} onClose={onClose}>
      <p className="game-meta">
        {labelOf(week)} · Game {g.num} · {g.league} · {g.line} · {g.fav} favoured
        {live?.start && live.state === "pre" ? ` · ${dayFmt.format(new Date(live.start))}, ${timeFmt.format(new Date(live.start))}` : ""}
      </p>
      {live && live.state !== "pre" && (
        <p className="game-score">
          {g.away} {live.awayScore} · {g.home} {live.homeScore} <span>· {live.detail}
          {live.covering && ` · ${live.covering === "PUSH" ? "push" : `${live.covering} ${live.state === "post" ? "covered" : "covering"}`}`}</span>
        </p>
      )}
      <div className="list">
        {rows.map(([id, name, pick, note]) => {
          // Only the submitted pick wears Win / Loss. Each person's own pick is just listed.
          const gr = id === ENTRY ? grade(pick, g.result) : null;
          return (
            <div className="kv" key={id}>
              <span className="lab"><i className="dot" style={cvar(id)} />{name}</span>
              <span>{pick ?? <span className="none">—</span>}{note && <span className="note"> · {note}</span>}</span>
              {gr ? <span className={`tag ${gr === "W" ? "win" : gr === "L" ? "loss" : "signal"}`}>{gr === "W" ? "Win" : gr === "L" ? "Loss" : "Push"}</span> : <span />}
            </div>
          );
        })}
      </div>
      {canCall && (<>
        <p className="eyebrow gap-t">Submitted pick: human call</p>
        <div className="pills">
          {opts.map((t) => <button key={t} className="pill" aria-pressed={g.entryOverride === t} onClick={() => run("setEntryCall", g.id!, t)}>{t}</button>)}
          {g.entryOverride && <button className="pill" onClick={() => run("setEntryCall", g.id!, null)}>Clear call</button>}
        </div>
        <p className="hint">
          {g.entryOverride
            ? "This call is what gets submitted. Clear it to go back to the Humans majority, then Claude on a 2-2 split."
            : "Leave it empty and the Humans majority is submitted, with Claude only breaking 2-2 splits. Any of the four can make the call."}
        </p>
      </>)}
      {isAdmin && g.id && (<>
        <p className="eyebrow gap-t">Result: who covered</p>
        <div className="pills">
          {opts.map((t) => <button key={t} className="pill" aria-pressed={g.result === t} onClick={() => run("setResult", g.id!, t)}>{t}</button>)}
          <button className="pill" aria-pressed={g.result === "PUSH"} onClick={() => run("setResult", g.id!, "PUSH")}>Push</button>
          {g.result && <button className="pill" onClick={() => run("setResult", g.id!, null)}>Clear</button>}
        </div>
        <p className="hint">Results record themselves when games go final. Enter Claude&apos;s tie-break picks with &quot;Picking as&quot; while the week is open.</p>
      </>)}
      {g.id && <PickHistory gameId={g.id} hidden={!!hidden} />}
    </Sheet>
  );
}
