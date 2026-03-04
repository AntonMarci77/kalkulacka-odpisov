import { useState, useMemo, useCallback } from "react";

const GROUPS = [
  { id: 0, years: 2, rate: 50, k1: null, k2: null, kZC: null, label: "OS 0 (2 r.)" },
  { id: 1, years: 4, rate: 25, k1: null, k2: null, kZC: null, label: "OS 1 (4 r.)" },
  { id: 2, years: 6, rate: 16.67, k1: 6, k2: 7, kZC: 6, label: "OS 2 (6 r.)" },
  { id: 3, years: 8, rate: 12.5, k1: 8, k2: 9, kZC: 8, label: "OS 3 (8 r.)" },
  { id: 4, years: 12, rate: 8.33, k1: null, k2: null, kZC: null, label: "OS 4 (12 r.)" },
  { id: 5, years: 20, rate: 5, k1: null, k2: null, kZC: null, label: "OS 5 (20 r.)" },
  { id: 6, years: 40, rate: 2.5, k1: null, k2: null, kZC: null, label: "OS 6 (40 r.)" },
];

const MONTHS = ["Január","Február","Marec","Apríl","Máj","Jún","Júl","August","September","Október","November","December"];

const round2 = (n) => Math.round(n * 100) / 100;

function computeStraightLine(entryPrice, group, startMonth, startYear, acctYears, interruptions = {}) {
  const taxYears = group.years;
  const monthsY1 = 13 - startMonth;
  const annualTax = entryPrice / taxYears;
  const annualAcct = entryPrice / acctYears;
  const rows = [];
  let taxZC = entryPrice, acctZC = entryPrice;
  let taxDone = false, acctDone = false;
  let taxYearCount = 0;

  for (let i = 0; i < taxYears + acctYears + 5; i++) {
    const year = startYear + i;
    const isInterrupted = interruptions[year] === true;
    let taxDep = 0, acctDep = 0;

    if (!taxDone) {
      if (isInterrupted) {
        taxDep = 0;
      } else {
        taxYearCount++;
        if (taxYearCount === 1) {
          taxDep = round2(annualTax / 12 * monthsY1);
        } else if (taxZC > 0) {
          taxDep = round2(Math.min(annualTax, taxZC));
          if (taxYearCount === taxYears + 1) {
            taxDep = round2(annualTax - (annualTax / 12 * monthsY1));
            if (taxDep < 0) taxDep = 0;
            taxDep = round2(Math.min(taxDep, taxZC));
          }
        }
      }
      taxZC = round2(taxZC - taxDep);
      if (taxZC <= 0.01) { taxZC = 0; if (taxDep > 0) taxDone = true; }
    }

    if (!acctDone) {
      if (i === 0) {
        acctDep = round2(annualAcct / 12 * monthsY1);
      } else if (acctZC > 0) {
        acctDep = round2(Math.min(annualAcct, acctZC));
      }
      acctZC = round2(acctZC - acctDep);
      if (acctZC <= 0.01) { acctZC = 0; if (acctDep > 0) acctDone = true; }
    }

    if (taxDep === 0 && acctDep === 0 && taxDone && acctDone) break;
    if (taxDep === 0 && acctDep === 0 && i > 0 && !isInterrupted) break;

    rows.push({
      year, taxDep: round2(taxDep), acctDep: round2(acctDep),
      taxZC: round2(taxZC), acctZC: round2(acctZC),
      diff: round2(acctDep - taxDep), interrupted: isInterrupted
    });

    if (taxDone && acctDone) break;
  }
  return rows;
}

function computeAccelerated(entryPrice, group, startMonth, startYear, acctYears, interruptions = {}) {
  if (!group.k1) return computeStraightLine(entryPrice, group, startMonth, startYear, acctYears, interruptions);
  const { k1, k2 } = group;
  const monthsY1 = 13 - startMonth;
  const annualAcct = entryPrice / acctYears;
  const rows = [];
  let taxZC = entryPrice, acctZC = entryPrice;
  let calcZC = entryPrice - (entryPrice / k1);
  let taxDone = false, acctDone = false;
  let taxYearCount = 0;
  let yearsSinceStart = 0;

  for (let i = 0; i < group.years + acctYears + 5; i++) {
    const year = startYear + i;
    const isInterrupted = interruptions[year] === true;
    let taxDep = 0, acctDep = 0;

    if (!taxDone) {
      if (isInterrupted) {
        taxDep = 0;
      } else {
        taxYearCount++;
        if (taxYearCount === 1) {
          taxDep = round2((entryPrice / k1) / 12 * monthsY1);
          calcZC = round2(entryPrice - (entryPrice / k1));
        } else if (calcZC > 0) {
          yearsSinceStart++;
          taxDep = round2((2 * calcZC) / (k2 - yearsSinceStart));
          taxDep = round2(Math.min(taxDep, taxZC));
          calcZC = round2(calcZC - taxDep);
        } else if (taxZC > 0) {
          taxDep = round2(taxZC);
        }
      }
      taxZC = round2(taxZC - taxDep);
      if (taxZC <= 0.01) { taxZC = 0; if (taxDep > 0) taxDone = true; }
    }

    if (!acctDone) {
      if (i === 0) acctDep = round2(annualAcct / 12 * monthsY1);
      else if (acctZC > 0) acctDep = round2(Math.min(annualAcct, acctZC));
      acctZC = round2(acctZC - acctDep);
      if (acctZC <= 0.01) { acctZC = 0; if (acctDep > 0) acctDone = true; }
    }

    if (taxDep === 0 && acctDep === 0 && taxDone && acctDone) break;
    if (taxDep === 0 && acctDep === 0 && i > 0 && !isInterrupted) break;

    rows.push({
      year, taxDep: round2(taxDep), acctDep: round2(acctDep),
      taxZC: round2(taxZC), acctZC: round2(acctZC),
      diff: round2(acctDep - taxDep), interrupted: isInterrupted,
      calcZC: round2(calcZC)
    });

    if (taxDone && acctDone) break;
  }
  return rows;
}

const fmt = (n) => n != null ? n.toLocaleString("sk-SK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";

export default function DepreciationCalculator() {
  const [name, setName] = useState("Výrobná linka");
  const [entryPrice, setEntryPrice] = useState(60000);
  const [groupId, setGroupId] = useState(2);
  const [method, setMethod] = useState("accelerated");
  const [startMonth, setStartMonth] = useState(4);
  const [startYear, setStartYear] = useState(2022);
  const [acctYears, setAcctYears] = useState(5);
  const [interruptions, setInterruptions] = useState({});
  const [showHelp, setShowHelp] = useState(false);

  const group = GROUPS.find(g => g.id === groupId);
  const canAccelerate = group && group.k1 !== null;

  const rows = useMemo(() => {
    if (!entryPrice || !group || !acctYears) return [];
    const fn = method === "accelerated" && canAccelerate ? computeAccelerated : computeStraightLine;
    return fn(entryPrice, group, startMonth, startYear, acctYears, interruptions);
  }, [entryPrice, group, method, startMonth, startYear, acctYears, interruptions, canAccelerate]);

  const toggleInterrupt = useCallback((year) => {
    setInterruptions(prev => ({ ...prev, [year]: !prev[year] }));
  }, []);

  const totalAcctDep = rows.reduce((s, r) => s + r.acctDep, 0);
  const totalTaxDep = rows.reduce((s, r) => s + r.taxDep, 0);
  const totalDiff = round2(totalAcctDep - totalTaxDep);

  return (
    <div style={{
      fontFamily: "'Spectral', 'Georgia', serif",
      background: "linear-gradient(145deg, #0f1729 0%, #1a2744 40%, #1e3054 100%)",
      minHeight: "100vh", color: "#e8ecf2", padding: "0"
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input, select { font-family: 'JetBrains Mono', monospace; }
        .card { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px; padding: 20px; backdrop-filter: blur(10px); }
        .input-group { display: flex; flex-direction: column; gap: 4px; }
        .input-group label { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px;
          color: #8a9ab5; font-weight: 600; }
        .input-group input, .input-group select {
          background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.12);
          border-radius: 8px; padding: 10px 12px; color: #e8ecf2; font-size: 14px;
          outline: none; transition: border-color 0.2s; }
        .input-group input:focus, .input-group select:focus {
          border-color: #e8a838; box-shadow: 0 0 0 2px rgba(232,168,56,0.15); }
        .input-group select option { background: #1a2744; color: #e8ecf2; }
        .method-btn { padding: 8px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12);
          background: transparent; color: #8a9ab5; cursor: pointer; font-size: 13px;
          font-family: 'Spectral', serif; transition: all 0.2s; }
        .method-btn.active { background: rgba(232,168,56,0.15); border-color: #e8a838;
          color: #e8a838; font-weight: 600; }
        .method-btn:hover:not(.active) { border-color: rgba(255,255,255,0.25); color: #c0c8d8; }
        table { width: 100%; border-collapse: separate; border-spacing: 0;
          font-family: 'JetBrains Mono', monospace; font-size: 12.5px; }
        th { background: rgba(232,168,56,0.12); color: #e8a838; font-weight: 500;
          padding: 10px 12px; text-align: right; border-bottom: 2px solid rgba(232,168,56,0.3);
          font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; }
        th:first-child { text-align: left; border-radius: 8px 0 0 0; }
        th:last-child { border-radius: 0 8px 0 0; }
        td { padding: 9px 12px; text-align: right; border-bottom: 1px solid rgba(255,255,255,0.05); }
        td:first-child { text-align: left; font-weight: 500; }
        tr:hover td { background: rgba(255,255,255,0.03); }
        tr.interrupted td { opacity: 0.5; text-decoration: line-through; }
        tr.summary-row td { border-top: 2px solid rgba(232,168,56,0.4);
          font-weight: 600; color: #e8a838; background: rgba(232,168,56,0.06); }
        .diff-pos { color: #f87171; } .diff-neg { color: #4ade80; } .diff-zero { color: #64748b; }
        .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px;
          font-weight: 600; letter-spacing: 0.5px; }
        .badge-add { background: rgba(248,113,113,0.15); color: #f87171; }
        .badge-sub { background: rgba(74,222,128,0.15); color: #4ade80; }
        .badge-int { background: rgba(251,191,36,0.15); color: #fbbf24; }
        .int-btn { width: 20px; height: 20px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.15);
          background: transparent; color: #8a9ab5; cursor: pointer; font-size: 11px;
          display: inline-flex; align-items: center; justify-content: center; transition: all 0.2s; }
        .int-btn:hover { border-color: #fbbf24; color: #fbbf24; }
        .int-btn.active { background: rgba(251,191,36,0.2); border-color: #fbbf24; color: #fbbf24; }
        .help-box { background: rgba(232,168,56,0.08); border: 1px solid rgba(232,168,56,0.2);
          border-radius: 10px; padding: 16px 20px; margin-top: 16px; font-size: 13px;
          line-height: 1.7; color: #c0c8d8; }
        .help-box strong { color: #e8a838; }
        .glow-line { height: 2px; background: linear-gradient(90deg, transparent, #e8a838, transparent);
          opacity: 0.3; margin: 16px 0; }
        @keyframes fadeIn { from { opacity:0; transform: translateY(8px); } to { opacity:1; transform: translateY(0); } }
        .fade-in { animation: fadeIn 0.4s ease-out; }
      `}</style>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "32px 20px" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 3,
            color: "#e8a838", fontWeight: 600, marginBottom: 8 }}>
            § 26–28 ZDP 595/2003 Z.z.
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: "#f0f4f8",
            letterSpacing: -0.5, marginBottom: 4 }}>
            Kalkulačka odpisov
          </h1>
          <p style={{ fontSize: 14, color: "#6b7a94", fontWeight: 300 }}>
            Účtovné a daňové odpisy hmotného a nehmotného majetku
          </p>
        </div>

        {/* Input Card */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div className="input-group" style={{ gridColumn: "1 / 3" }}>
              <label>Názov majetku</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="napr. Výrobná linka" />
            </div>
            <div className="input-group">
              <label>Vstupná cena (€)</label>
              <input type="number" value={entryPrice} onChange={e => setEntryPrice(+e.target.value)} min={0} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div className="input-group">
              <label>Odpisová skupina</label>
              <select value={groupId} onChange={e => { setGroupId(+e.target.value); if(+e.target.value < 2 || +e.target.value > 3) setMethod("straight"); }}>
                {GROUPS.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
              </select>
            </div>
            <div className="input-group">
              <label>Mesiac zaradenia</label>
              <select value={startMonth} onChange={e => setStartMonth(+e.target.value)}>
                {MONTHS.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div className="input-group">
              <label>Rok zaradenia</label>
              <input type="number" value={startYear} onChange={e => setStartYear(+e.target.value)} min={2000} max={2030} />
            </div>
            <div className="input-group">
              <label>Účtovná doba (roky)</label>
              <input type="number" value={acctYears} onChange={e => setAcctYears(+e.target.value)} min={1} max={50} />
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1.5, color: "#8a9ab5", fontWeight: 600 }}>
              Daňová metóda
            </span>
            <button className={`method-btn ${method === "straight" ? "active" : ""}`}
              onClick={() => setMethod("straight")}>Rovnomerná (§27)</button>
            <button className={`method-btn ${method === "accelerated" && canAccelerate ? "active" : ""}`}
              onClick={() => canAccelerate && setMethod("accelerated")}
              style={!canAccelerate ? { opacity: 0.3, cursor: "not-allowed" } : {}}>
              Zrýchlená (§28)
            </button>
            {!canAccelerate && method !== "straight" && (
              <span style={{ fontSize: 11, color: "#f87171" }}>Len pre OS 2 a 3</span>
            )}
            <div style={{ flex: 1 }} />
            <button onClick={() => setShowHelp(!showHelp)}
              style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 8, padding: "6px 14px", color: "#8a9ab5", cursor: "pointer",
                fontSize: 12, fontFamily: "'Spectral', serif" }}>
              {showHelp ? "Skryť pomôcku" : "📘 Pomôcka"}
            </button>
          </div>

          {showHelp && (
            <div className="help-box fade-in">
              <strong>Rovnomerná metóda (§27):</strong> Ročný odpis = VC / doba odpisovania. V prvom roku pomerná časť podľa mesiacov.<br/>
              <strong>Zrýchlená metóda (§28):</strong> 1. rok = VC / koeficient. Ďalšie roky = (2 × ZC výpočtová) / (koeficient – rok).<br/>
              <strong>Prerušenie (§22/9):</strong> Kliknutím na ⏸ pri danom roku prerušíte daňové odpisovanie. Účtovné odpisy pokračujú.<br/>
              <strong>Účtovné vs. daňové:</strong> Ak sa účtovná doba líši od daňovej, vzniká rozdiel ovplyvňujúci základ dane.<br/>
              <span style={{ color: "#f87171" }}>+ Pripočítateľná položka</span> = ÚO &gt; DO (zvyšuje ZD). <span style={{ color: "#4ade80" }}>– Odpočítateľná položka</span> = DO &gt; ÚO (znižuje ZD).
            </div>
          )}
        </div>

        {/* Results Table */}
        {rows.length > 0 && (
          <div className="card fade-in" style={{ overflow: "auto" }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600, color: "#f0f4f8" }}>
                {name || "Majetok"} <span style={{ fontWeight: 300, color: "#6b7a94", fontSize: 14 }}>
                  — {group.label}, {method === "accelerated" && canAccelerate ? "zrýchlená" : "rovnomerná"} metóda
                </span>
              </h2>
              <div style={{ fontSize: 12, color: "#8a9ab5" }}>
                Daňová doba: <strong style={{color:"#e8a838"}}>{group.years} r.</strong> &nbsp;|&nbsp; Účtovná doba: <strong style={{color:"#e8a838"}}>{acctYears} r.</strong>
              </div>
            </div>
            <div className="glow-line" />

            <table>
              <thead>
                <tr>
                  <th style={{ width: 70 }}>Rok</th>
                  <th>Účt. odpis</th>
                  <th>Daň. odpis</th>
                  <th>Účt. ZC</th>
                  <th>Daň. ZC</th>
                  <th>Rozdiel</th>
                  <th style={{ width: 120 }}>Dopad na ZD</th>
                  <th style={{ width: 36, textAlign: "center" }}>⏸</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.year} className={r.interrupted ? "interrupted" : ""}>
                    <td style={{ fontWeight: 600 }}>{r.year}</td>
                    <td>{fmt(r.acctDep)}</td>
                    <td>{r.interrupted ? <span style={{color:"#fbbf24"}}>prerušenie</span> : fmt(r.taxDep)}</td>
                    <td style={{ color: "#8a9ab5" }}>{fmt(r.acctZC)}</td>
                    <td style={{ color: "#8a9ab5" }}>{fmt(r.taxZC)}</td>
                    <td className={r.diff > 0.01 ? "diff-pos" : r.diff < -0.01 ? "diff-neg" : "diff-zero"}>
                      {r.diff > 0 ? "+" : ""}{fmt(r.diff)}
                    </td>
                    <td>
                      {r.diff > 0.01 ? <span className="badge badge-add">+ pripočítateľná</span> :
                       r.diff < -0.01 ? <span className="badge badge-sub">– odpočítateľná</span> :
                       <span style={{ color: "#475569", fontSize: 11 }}>—</span>}
                      {r.interrupted && <span className="badge badge-int" style={{marginLeft:4}}>§22/9</span>}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {i > 0 && <button className={`int-btn ${r.interrupted ? "active" : ""}`}
                        onClick={() => toggleInterrupt(r.year)} title="Prerušiť daňové odpisovanie">
                        {r.interrupted ? "▶" : "⏸"}
                      </button>}
                    </td>
                  </tr>
                ))}
                <tr className="summary-row">
                  <td>Spolu</td>
                  <td>{fmt(round2(totalAcctDep))}</td>
                  <td>{fmt(round2(totalTaxDep))}</td>
                  <td></td><td></td>
                  <td className={totalDiff > 0.01 ? "diff-pos" : totalDiff < -0.01 ? "diff-neg" : "diff-zero"}>
                    {totalDiff > 0 ? "+" : ""}{fmt(totalDiff)}
                  </td>
                  <td colSpan={2}>
                    {Math.abs(totalDiff) > 0.01 && (
                      <span style={{ fontSize: 11, color: "#e8a838" }}>
                        Celkový dočasný rozdiel
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Summary Insight */}
            {rows.length > 0 && (
              <div style={{ marginTop: 16, padding: "12px 16px", background: "rgba(232,168,56,0.06)",
                borderRadius: 8, border: "1px solid rgba(232,168,56,0.15)",
                display: "flex", gap: 24, justifyContent: "center", flexWrap: "wrap" }}>
                {[
                  { label: "Vstupná cena", val: fmt(entryPrice) + " €", color: "#f0f4f8" },
                  { label: "Σ Účtovné odpisy", val: fmt(round2(totalAcctDep)) + " €", color: "#93c5fd" },
                  { label: "Σ Daňové odpisy", val: fmt(round2(totalTaxDep)) + " €", color: "#fcd34d" },
                  { label: "Celkový rozdiel", val: (totalDiff > 0 ? "+" : "") + fmt(totalDiff) + " €",
                    color: totalDiff > 0.01 ? "#f87171" : totalDiff < -0.01 ? "#4ade80" : "#64748b" },
                ].map((item, i) => (
                  <div key={i} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1.2,
                      color: "#6b7a94", marginBottom: 2 }}>{item.label}</div>
                    <div style={{ fontSize: 16, fontWeight: 600, color: item.color,
                      fontFamily: "'JetBrains Mono', monospace" }}>{item.val}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div style={{ textAlign: "center", marginTop: 24, fontSize: 11, color: "#475569", lineHeight: 1.6 }}>
          Kalkulačka odpisov · Účtovníctvo a dane právnických osôb I<br/>
          Zákon o dani z príjmov 595/2003 Z.z. · §22–29
        </div>
      </div>
    </div>
  );
}
