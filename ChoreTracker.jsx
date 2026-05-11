import { useState } from "react";

// ── CHORE CONFIG ─────────────────────────────────────────────────────────────
// type "daily"    → must log every single day Mon–Sun (7 specific days)
// type "specific" → must log on exact days of week (e.g. laundry Tue+Fri)
// type "flexible" → just needs `required` completions any day Mon–Sun
const CHORES = [
  { id: "laundry",  person: "Monish",   name: "Laundry",               type: "specific", days: [2,5],    required: 2, amount: 10, icon: "👕", freq: "Tue & Fri" },
  { id: "bathroom", person: "Supritha", name: "Bathroom scrub & tidy", type: "flexible", required: 1,              amount: 10, icon: "🚿", freq: "Once a week" },
  { id: "office",   person: "Supritha", name: "Office upkeep",         type: "daily",    required: 7,              amount:  5, icon: "💼", freq: "Daily" },
  { id: "bed",      person: "Monish",   name: "Make the bed",          type: "daily",    required: 7,              amount:  7, icon: "🛏️", freq: "Daily" },
  { id: "master",   person: "Monish",   name: "Master bedroom upkeep", type: "daily",    required: 7,              amount:  5, icon: "🏠", freq: "Daily" },
  { id: "reading",  person: "Supritha", name: "Reading room upkeep",   type: "daily",    required: 7,              amount:  5, icon: "📚", freq: "Daily" },
  { id: "entryway", person: "Monish",   name: "Entryway",              type: "flexible", required: 3,              amount:  5, icon: "🚪", freq: "3× this week" },
  { id: "living",   person: "Supritha", name: "Living & dining",       type: "daily",    required: 7,              amount: 10, icon: "🛋️", freq: "Daily" },
  { id: "trash",    person: "Monish",   name: "Trash",                 type: "flexible", required: 3,              amount: 10, icon: "🗑️", freq: "3× this week" },
  { id: "shoes",    person: "Both",     name: "Shoes @ entrance",      type: "flexible", required: 1,              amount:  5, icon: "👟", freq: "Once a week" },
];

// ── DATE HELPERS ─────────────────────────────────────────────────────────────
function getWeekBounds(refDate = new Date()) {
  const d = new Date(refDate); d.setHours(0,0,0,0);
  const diff = (d.getDay() - 1 + 7) % 7; // Monday = 0 offset
  const mon = new Date(d); mon.setDate(d.getDate() - diff);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return { start: mon, end: sun };
}

function getWeekDays(refDate) {
  const { start } = getWeekBounds(refDate);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i); return d;
  });
}

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function weekKey(refDate = new Date()) {
  return dateKey(getWeekBounds(refDate).start);
}

function fmtShort(d) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function fmtFull(d) {
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

// ── CHORE STATUS ─────────────────────────────────────────────────────────────
// Returns a unified status object for any chore type
function getChoreStatus(chore, logs, refDate = new Date()) {
  const wk = weekKey(refDate);
  const weekDays = getWeekDays(refDate);
  const today = new Date(); today.setHours(0,0,0,0);
  const todayKey = dateKey(today);
  const wkLogs = logs[chore.id]?.[wk] || {};

  if (chore.type === "daily") {
    // Each day in Mon–Sun is a discrete slot
    const results = weekDays.map(d => {
      const dk = dateKey(d);
      const done = !!wkLogs[dk];
      const isPast = d < today;
      const isToday = dk === todayKey;
      const missed = isPast && !done && !isToday;
      return { date: d, key: dk, done, isPast, isToday, missed };
    });
    const allDone = results.every(r => r.done);
    const anyMissed = results.some(r => r.missed);
    const completedCount = results.filter(r => r.done).length;
    // If any day missed, it's a deduction — can't make it up
    return { type: "daily", results, allDone, anyMissed, completedCount, required: 7, canStillComplete: !anyMissed && !allDone };

  } else if (chore.type === "specific") {
    // Laundry: must be done on Tue (2) and Fri (5)
    const dueDays = weekDays.filter(d => chore.days.includes(d.getDay()));
    const results = dueDays.map(d => {
      const dk = dateKey(d);
      const done = !!wkLogs[dk];
      const isPast = d < today;
      const isToday = dk === todayKey;
      const missed = isPast && !done && !isToday;
      return { date: d, key: dk, done, isPast, isToday, missed };
    });
    const allDone = results.every(r => r.done);
    const anyMissed = results.some(r => r.missed);
    const completedCount = results.filter(r => r.done).length;
    return { type: "specific", results, allDone, anyMissed, completedCount, required: chore.required, canStillComplete: !anyMissed && !allDone };

  } else {
    // flexible: count completions logged any day this week
    const completedCount = Object.keys(wkLogs).filter(dk => wkLogs[dk]).length;
    const allDone = completedCount >= chore.required;
    // Missed = week has ended (Sunday passed) and count not met
    const { end } = getWeekBounds(refDate);
    const weekOver = today > end;
    const anyMissed = weekOver && !allDone;
    // Days logged for display
    const loggedDays = weekDays.filter(d => wkLogs[dateKey(d)]);
    const todayLogged = !!wkLogs[todayKey];
    // Can still log today if count not met and today is within week
    const todayInWeek = weekDays.some(d => dateKey(d) === todayKey);
    const canLogToday = !allDone && todayInWeek && !todayLogged;
    return { type: "flexible", completedCount, required: chore.required, allDone, anyMissed, loggedDays, canLogToday, todayLogged };
  }
}

// ── STORAGE ──────────────────────────────────────────────────────────────────
const STORAGE_KEY = "chore-tracker-v3";
function loadState() {
  try { const r = localStorage.getItem(STORAGE_KEY); if (r) return JSON.parse(r); } catch {}
  return { logs: {} };
}
function saveState(s) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch {} }

// ── COLORS ───────────────────────────────────────────────────────────────────
const PC = {
  Monish:   { bg: "#EEEDFE", fg: "#534AB7", accent: "#7F77DD" },
  Supritha: { bg: "#FAECE7", fg: "#993C1D", accent: "#D85A30" },
  Both:     { bg: "#E1F5EE", fg: "#0F6E56", accent: "#1D9E75" },
};

// ── DAY DOT (for daily / specific chores) ────────────────────────────────────
function DayDot({ result }) {
  const s = result.done ? "done" : result.missed ? "missed" : result.isToday ? "today" : "future";
  const st = {
    done:   { bg: "#E1F5EE", color: "#0F6E56", border: "#5DCAA5", sym: "✓" },
    missed: { bg: "#FCEBEB", color: "#A32D2D", border: "#F09595", sym: "✗" },
    today:  { bg: "#EEEDFE", color: "#534AB7", border: "#AFA9EC", sym: "·" },
    future: { bg: "var(--color-background-secondary)", color: "var(--color-text-tertiary)", border: "var(--color-border-tertiary)", sym: "·" },
  }[s];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      <div style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>
        {["Su","Mo","Tu","We","Th","Fr","Sa"][result.date.getDay()]}
      </div>
      <div style={{ width: 26, height: 26, borderRadius: "50%", background: st.bg, color: st.color, border: `1px solid ${st.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600 }}>
        {st.sym}
      </div>
      <div style={{ fontSize: 9, color: "var(--color-text-tertiary)", textAlign: "center" }}>
        {fmtShort(result.date)}
      </div>
    </div>
  );
}

// ── FLEXIBLE PROGRESS BAR ────────────────────────────────────────────────────
function FlexProgress({ status, chore, accent }) {
  const pct = Math.min(100, (status.completedCount / status.required) * 100);
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
          {Array.from({ length: status.required }).map((_, i) => (
            <div key={i} style={{
              width: 22, height: 22, borderRadius: "50%",
              background: i < status.completedCount ? "#E1F5EE" : "var(--color-background-secondary)",
              border: `1px solid ${i < status.completedCount ? "#5DCAA5" : "var(--color-border-tertiary)"}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 11, color: i < status.completedCount ? "#0F6E56" : "var(--color-text-tertiary)", fontWeight: 600
            }}>
              {i < status.completedCount ? "✓" : "·"}
            </div>
          ))}
        </div>
        <span style={{ fontSize: 12, color: "var(--color-text-secondary)", marginLeft: 8 }}>
          {status.completedCount}/{status.required}
        </span>
      </div>
      {status.loggedDays?.length > 0 && (
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>
          Done: {status.loggedDays.map(d => fmtShort(d)).join(", ")}
        </div>
      )}
    </div>
  );
}

// ── CHORE CARD ───────────────────────────────────────────────────────────────
function ChoreCard({ chore, logs, onLog, interactive }) {
  const status = getChoreStatus(chore, logs);
  const c = PC[chore.person] || PC.Both;

  const borderColor = status.allDone ? "#5DCAA5" : status.anyMissed ? "#F09595" : "var(--color-border-tertiary)";

  // Can the log button show?
  const showLogBtn = interactive && !status.allDone && !status.anyMissed && (
    chore.type === "flexible" ? status.canLogToday :
    chore.type === "daily" ? status.results?.find(r => r.isToday && !r.done) :
    chore.type === "specific" ? status.results?.find(r => r.isToday && !r.done) :
    false
  );

  return (
    <div style={{ background: "var(--color-background-primary)", border: `1px solid ${borderColor}`, borderRadius: 16, padding: "14px 16px", marginBottom: 10, opacity: status.allDone ? 0.78 : 1, transition: "border-color 0.2s" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <div style={{ fontSize: 22, marginTop: 2, flexShrink: 0 }}>{chore.icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: "var(--color-text-primary)" }}>{chore.name}</span>
            <span style={{ fontSize: 11, fontWeight: 600, borderRadius: 5, padding: "2px 7px", color: status.anyMissed ? "#A32D2D" : "#3B6D11", background: status.anyMissed ? "#FCEBEB" : "#EAF3DE" }}>
              {status.anyMissed ? `−$${chore.amount}` : `+$${chore.amount}`}
            </span>
          </div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 2 }}>{chore.freq}</div>
        </div>

        {showLogBtn && (
          <button onClick={() => onLog(chore.id)} style={{ width: 38, height: 38, borderRadius: "50%", border: `1.5px solid ${c.accent}`, background: c.bg, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, color: c.fg, flexShrink: 0, fontWeight: 700 }}>
            ✓
          </button>
        )}
        {status.allDone && (
          <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#E1F5EE", border: "1.5px solid #5DCAA5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, color: "#1D9E75", flexShrink: 0 }}>✓</div>
        )}
      </div>

      {/* Progress display */}
      {(chore.type === "daily" || chore.type === "specific") && (
        <div style={{ display: "flex", gap: 5, marginTop: 12, flexWrap: "wrap" }}>
          {status.results.map((r, i) => <DayDot key={i} result={r} />)}
        </div>
      )}
      {chore.type === "flexible" && (
        <FlexProgress status={status} chore={chore} accent={c.accent} />
      )}

      {status.anyMissed && (
        <div style={{ marginTop: 9, fontSize: 12, color: "#A32D2D", background: "#FCEBEB", borderRadius: 8, padding: "7px 11px" }}>
          {chore.type === "flexible"
            ? `⚠ Only ${status.completedCount}/${status.required} done this week — $${chore.amount} deducted`
            : `⚠ Missed ${status.results?.filter(r => r.missed).map(r => fmtFull(r.date)).join(", ")} — $${chore.amount} deducted`}
        </div>
      )}
      {status.allDone && (
        <div style={{ marginTop: 9, fontSize: 12, color: "#0F6E56", background: "#E1F5EE", borderRadius: 8, padding: "7px 11px" }}>
          ✓ {chore.type === "flexible" ? `${status.required}/${status.required} done` : "Week complete"} — +$${chore.amount} credited
        </div>
      )}
    </div>
  );
}

// ── MONEY BREAKDOWN ───────────────────────────────────────────────────────────
function MoneyBreakdown({ person, logs }) {
  const chores = CHORES.filter(c => c.person === person || c.person === "Both");
  const { start, end } = getWeekBounds();
  let net = 0;
  const credits = [], deducts = [], pending = [];
  chores.forEach(c => {
    const s = getChoreStatus(c, logs);
    if (s.allDone)      { net += c.amount; credits.push({ c, s }); }
    else if (s.anyMissed) { net -= c.amount; deducts.push({ c, s }); }
    else                  { pending.push({ c, s }); }
  });

  const Row = ({ c, s, color, sign }) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, padding: "6px 0", borderBottom: "0.5px solid var(--color-border-tertiary)", color: "var(--color-text-primary)" }}>
      <span>{c.icon} {c.name}</span>
      <span style={{ color, fontWeight: 600 }}>{sign}${c.amount}</span>
    </div>
  );

  const Section = ({ title, items, color, sign }) => items.length === 0 ? null : (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>{title}</div>
      {items.map(({ c }) => <Row key={c.id} c={c} color={color} sign={sign} />)}
    </div>
  );

  return (
    <div style={{ background: "var(--color-background-secondary)", borderRadius: 16, padding: "16px", marginTop: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--color-text-primary)" }}>💰 This week's earnings</div>
        <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>{fmtShort(start)} – {fmtShort(end)}</div>
      </div>
      <Section title="Credited" items={credits} color="#1D9E75" sign="+" />
      <Section title="Deducted" items={deducts} color="#E24B4A" sign="−" />
      <Section title="In progress" items={pending} color="var(--color-text-tertiary)" sign="" />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, paddingTop: 12, borderTop: "1.5px solid var(--color-border-secondary)" }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: "var(--color-text-primary)" }}>Net total</span>
        <div style={{ textAlign: "right" }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: net > 0 ? "#1D9E75" : net < 0 ? "#E24B4A" : "var(--color-text-secondary)" }}>
            {net > 0 ? "+" : net < 0 ? "−" : ""}${Math.abs(net)}
          </span>
          <div style={{ fontSize: 11, color: net > 0 ? "#1D9E75" : net < 0 ? "#E24B4A" : "var(--color-text-secondary)", marginTop: 1 }}>
            {net > 0 ? "earned this week" : net < 0 ? "owed this week" : "nothing yet"}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────────────────────────────
export default function App() {
  const [state, setState] = useState(loadState);
  const [tab, setTab] = useState("dashboard");
  const [toast, setToast] = useState(null);
  const { logs } = state;
  const { start, end } = getWeekBounds();

  function showToast(msg, type = "default") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  function logChore(choreId) {
    const chore = CHORES.find(c => c.id === choreId);
    const today = new Date(); today.setHours(0,0,0,0);
    const dk = dateKey(today);
    const wk = weekKey();
    setState(prev => {
      const next = {
        ...prev,
        logs: {
          ...prev.logs,
          [choreId]: {
            ...(prev.logs[choreId] || {}),
            [wk]: { ...(prev.logs[choreId]?.[wk] || {}), [dk]: true }
          }
        }
      };
      saveState(next);
      const s = getChoreStatus(chore, next.logs);
      if (s.allDone) showToast(`🎉 ${chore.name} complete! +$${chore.amount}`, "credit");
      else showToast(`✓ ${chore.name} logged for today`);
      return next;
    });
  }

  function netFor(person) {
    let n = 0;
    CHORES.filter(c => c.person === person || c.person === "Both").forEach(c => {
      const s = getChoreStatus(c, logs);
      if (s.allDone) n += c.amount;
      else if (s.anyMissed) n -= c.amount;
    });
    return n;
  }

  function possibleFor(person) {
    return CHORES.filter(c => c.person === person || c.person === "Both").reduce((a, c) => a + c.amount, 0);
  }

  const mNet = netFor("Monish"), sNet = netFor("Supritha");

  return (
    <div style={{ maxWidth: 430, margin: "0 auto", fontFamily: "var(--font-sans)", paddingBottom: 48 }}>

      {toast && (
        <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", background: toast.type === "credit" ? "#1D9E75" : "#534AB7", color: "#fff", padding: "10px 20px", borderRadius: 12, fontSize: 13, fontWeight: 500, zIndex: 999, whiteSpace: "nowrap", boxShadow: "0 4px 24px rgba(0,0,0,0.18)" }}>
          {toast.msg}
        </div>
      )}

      {/* HEADER */}
      <div style={{ padding: "22px 16px 0", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "var(--color-text-primary)" }}>🏡 Chore Tracker</h1>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>
            {fmtShort(start)} – {fmtShort(end)}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[["Monish", mNet], ["Supritha", sNet]].map(([p, n]) => (
            <div key={p} style={{ textAlign: "center", background: PC[p].bg, borderRadius: 12, padding: "8px 12px", minWidth: 66 }}>
              <div style={{ fontSize: 10, color: PC[p].fg, fontWeight: 600 }}>{p}</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: n >= 0 ? PC[p].fg : "#E24B4A" }}>{n >= 0 ? "+" : "−"}${Math.abs(n)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* TABS */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--color-border-tertiary)", margin: "16px 0 0", padding: "0 16px" }}>
        {[["dashboard","📊 All"],["monish","Monish"],["supritha","Supritha"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{ flex: 1, padding: "10px 6px", background: "none", border: "none", borderBottom: tab === id ? "2.5px solid #7F77DD" : "2.5px solid transparent", color: tab === id ? "#7F77DD" : "var(--color-text-secondary)", fontWeight: tab === id ? 600 : 400, fontSize: 13, cursor: "pointer", transition: "all 0.15s" }}>
            {label}
          </button>
        ))}
      </div>

      <div style={{ padding: "16px 16px 0" }}>

        {tab === "dashboard" && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10, marginBottom: 18 }}>
              {[["Monish", mNet], ["Supritha", sNet]].map(([p, n]) => (
                <div key={p} style={{ background: "var(--color-background-secondary)", borderRadius: 14, padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <div style={{ width: 26, height: 26, borderRadius: "50%", background: PC[p].bg, color: PC[p].fg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700 }}>{p[0]}</div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--color-text-primary)" }}>{p}</span>
                  </div>
                  <div style={{ fontSize: 26, fontWeight: 700, color: n >= 0 ? PC[p].fg : "#E24B4A" }}>{n >= 0 ? "+" : "−"}${Math.abs(n)}</div>
                  <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>of ${possibleFor(p)} possible</div>
                </div>
              ))}
            </div>
            {[["Monish","Monish"],["Supritha","Supritha"],["Shared","Both"]].map(([label, person]) => (
              <div key={label}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em", margin: "14px 0 8px" }}>{label}</div>
                {CHORES.filter(c => c.person === person).map(c =>
                  <ChoreCard key={c.id} chore={c} logs={logs} onLog={logChore} interactive={false} />
                )}
              </div>
            ))}
          </>
        )}

        {tab === "monish" && (
          <>
            <div style={{ fontSize: 12, color: "#534AB7", background: "#EEEDFE", borderRadius: 10, padding: "10px 14px", marginBottom: 14 }}>
              Tap ✓ to log today's completion
            </div>
            {CHORES.filter(c => c.person === "Monish" || c.person === "Both").map(c =>
              <ChoreCard key={c.id} chore={c} logs={logs} onLog={logChore} interactive={true} />
            )}
            <MoneyBreakdown person="Monish" logs={logs} />
          </>
        )}

        {tab === "supritha" && (
          <>
            <div style={{ fontSize: 12, color: "#993C1D", background: "#FAECE7", borderRadius: 10, padding: "10px 14px", marginBottom: 14 }}>
              Tap ✓ to log today's completion
            </div>
            {CHORES.filter(c => c.person === "Supritha" || c.person === "Both").map(c =>
              <ChoreCard key={c.id} chore={c} logs={logs} onLog={logChore} interactive={true} />
            )}
            <MoneyBreakdown person="Supritha" logs={logs} />
          </>
        )}

      </div>
    </div>
  );
}
