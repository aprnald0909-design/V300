import { useState, useEffect, useCallback, useRef } from "react";

const ACTIONS = [
  { id: "full_attack", label: "Full Attack", emoji: "🚀", color: "#e879a0" },
  { id: "safe_mode", label: "Safe Mode", emoji: "🛡️", color: "#c4b5fd" },
  { id: "stop_loss", label: "QQQ 손절", emoji: "🔴", color: "#fb7185" },
  { id: "rebound_200w", label: "리바운드 200주", emoji: "📈", color: "#67e8f9" },
  { id: "rebound_120w", label: "리바운드 120주", emoji: "📊", color: "#a78bfa" },
  { id: "rebound_60w", label: "리바운드 60주", emoji: "📉", color: "#c084fc" },
  { id: "profit_take", label: "수익 실현", emoji: "💰", color: "#fbbf24" },
  { id: "monthly_dca", label: "월 적립", emoji: "📅", color: "#94a3b8" },
  { id: "tax_payment", label: "세금 납부", emoji: "🏛️", color: "#f87171" },
  { id: "rebound_exit", label: "리바운드 청산", emoji: "⏏️", color: "#cbd5e1" },
  { id: "other", label: "기타", emoji: "📝", color: "#a1a1aa" },
];
const TRENDS = [
  { id: "bullish", label: "상승 추세", color: "#34d399", bg: "#ecfdf5" },
  { id: "bearish", label: "하락 추세", color: "#fb7185", bg: "#fff1f2" },
  { id: "neutral", label: "중립", color: "#a1a1aa", bg: "#f4f4f5" },
];
const SK = "v300-journal-v2";
const genId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
const fmt = (n, d = 0) => n == null || isNaN(n) ? "-" : Number(n).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtU = (n) => n == null || isNaN(n) ? "-" : "$" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 });

const defaultState = { entries: [], settings: { initialKRW: 30000000, monthlyDCA: 1000000 } };

function MiniLine({ data, w = 300, h = 80 }) {
  if (!data || data.length < 2) return <div style={{ width: w, height: h, display: "flex", alignItems: "center", justifyContent: "center", color: "#d4d4d8", fontSize: 11, fontStyle: "italic" }}>차트 데이터를 기록해주세요</div>;
  const vals = data.map(d => d.v);
  const mn = Math.min(...vals) * 0.97, mx = Math.max(...vals) * 1.03, rng = mx - mn || 1;
  const pts = vals.map((v, i) => ({ x: 8 + (i / (vals.length - 1)) * (w - 16), y: 8 + (1 - (v - mn) / rng) * (h - 16) }));
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  const chg = vals[vals.length - 1] >= vals[0];
  const c1 = chg ? "#34d399" : "#fb7185", c2 = chg ? "rgba(52,211,153,0.12)" : "rgba(251,113,133,0.12)";
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={c1} stopOpacity="0.3" /><stop offset="100%" stopColor={c1} stopOpacity="0" /></linearGradient></defs>
      <path d={d + ` L${pts[pts.length-1].x},${h} L${pts[0].x},${h} Z`} fill="url(#lg1)" />
      <path d={d} fill="none" stroke={c1} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[pts.length-1].x} cy={pts[pts.length-1].y} r="3" fill={c1} stroke="white" strokeWidth="1.5" />
    </svg>
  );
}

function Bars({ data, w = 300, h = 100 }) {
  if (!data || !data.length) return null;
  const mx = Math.max(...data.map(d => Math.abs(d.v)), 0.1);
  const bw = Math.max(6, Math.min(20, (w - 40) / data.length - 3));
  const mid = h / 2;
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <line x1="16" y1={mid} x2={w - 16} y2={mid} stroke="#e4e4e7" strokeWidth="0.5" strokeDasharray="3,3" />
      {data.map((d, i) => {
        const bh = (Math.abs(d.v) / mx) * (mid - 12);
        const x = 20 + i * ((w - 40) / data.length);
        return (
          <g key={i}>
            <rect x={x} y={d.v >= 0 ? mid - bh : mid} width={bw} height={bh} fill={d.v >= 0 ? "#34d399" : "#fb7185"} rx="3" opacity="0.8" />
            {data.length <= 12 && <text x={x + bw / 2} y={h - 2} fill="#a1a1aa" fontSize="8" textAnchor="middle" fontFamily="monospace">{d.l}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export default function App() {
  const [state, setState] = useState(defaultState);
  const [view, setView] = useState("dash");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [market, setMarket] = useState(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState(null);
  const [form, setForm] = useState({ date: new Date().toISOString().split("T")[0], action: "monthly_dca", trend: "bullish", tqqqPrice: "", qqqPrice: "", tqqqMA200: "", tqqqMA20: "", tqqqShares: "", sgovValue: "", totalValueUSD: "", fxRate: "", realizedGainUSD: "", tradeAmountUSD: "", memo: "" });

  useEffect(() => { (async () => { try { const r = await window.storage.get(SK); if (r?.value) setState(JSON.parse(r.value)); } catch {} setLoading(false); })(); }, []);
  const save = useCallback(async (s) => { setState(s); try { await window.storage.set(SK, JSON.stringify(s)); } catch {} }, []);

  // Fetch real-time market data via Anthropic API
  const fetchMarket = useCallback(async () => {
    setMarketLoading(true);
    setMarketError(null);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: [{ role: "user", content: "Find the latest closing prices for TQQQ ETF, QQQ ETF, and the current USD/KRW exchange rate. Also find TQQQ's 20-day and 200-day moving averages. Respond ONLY with a JSON object, no markdown, no backticks: {\"tqqq\": number, \"qqq\": number, \"tqqq_ma20\": number, \"tqqq_ma200\": number, \"usdkrw\": number, \"date\": \"YYYY-MM-DD\", \"market_status\": \"open or closed\"}" }]
        })
      });
      const data = await res.json();
      const text = data.content?.map(b => b.type === "text" ? b.text : "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const match = clean.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        setMarket(parsed);
      } else {
        setMarketError("데이터 파싱 실패");
      }
    } catch (e) {
      setMarketError("연결 실패: " + e.message);
    }
    setMarketLoading(false);
  }, []);

  useEffect(() => { fetchMarket(); }, []);

  const resetForm = () => { setForm({ date: new Date().toISOString().split("T")[0], action: "monthly_dca", trend: "bullish", tqqqPrice: "", qqqPrice: "", tqqqMA200: "", tqqqMA20: "", tqqqShares: "", sgovValue: "", totalValueUSD: "", fxRate: "", realizedGainUSD: "", tradeAmountUSD: "", memo: "" }); setEditId(null); };

  const autoFillForm = () => {
    if (!market) return;
    const last = state.entries.length > 0 ? state.entries[state.entries.length - 1] : null;
    setForm(f => ({
      ...f,
      date: market.date || new Date().toISOString().split("T")[0],
      tqqqPrice: String(market.tqqq || ""),
      qqqPrice: String(market.qqq || ""),
      tqqqMA200: String(market.tqqq_ma200 || ""),
      tqqqMA20: String(market.tqqq_ma20 || ""),
      fxRate: String(market.usdkrw || ""),
      tqqqShares: last ? String(last.tqqqShares || "") : "",
      sgovValue: last ? String(last.sgovValue || "") : "",
      totalValueUSD: last ? String(last.totalValueUSD || "") : "",
      trend: market.tqqq > market.tqqq_ma200 && market.tqqq_ma20 > market.tqqq_ma200 ? "bullish" : market.tqqq < market.tqqq_ma200 && market.tqqq_ma20 < market.tqqq_ma200 ? "bearish" : (last?.trend || "neutral"),
    }));
  };

  const openNewForm = () => { resetForm(); setShowForm(true); setTimeout(autoFillForm, 50); };

  const handleSubmit = () => {
    const entry = { id: editId || genId(), ...form, tqqqPrice: parseFloat(form.tqqqPrice) || 0, qqqPrice: parseFloat(form.qqqPrice) || 0, tqqqMA200: parseFloat(form.tqqqMA200) || 0, tqqqMA20: parseFloat(form.tqqqMA20) || 0, tqqqShares: parseFloat(form.tqqqShares) || 0, sgovValue: parseFloat(form.sgovValue) || 0, totalValueUSD: parseFloat(form.totalValueUSD) || 0, fxRate: parseFloat(form.fxRate) || 1350, realizedGainUSD: parseFloat(form.realizedGainUSD) || 0, tradeAmountUSD: parseFloat(form.tradeAmountUSD) || 0 };
    let ne = editId ? state.entries.map(e => e.id === editId ? entry : e) : [...state.entries, entry];
    ne.sort((a, b) => new Date(a.date) - new Date(b.date));
    save({ ...state, entries: ne });
    setShowForm(false);
    resetForm();
  };

  const handleEdit = (e) => { setForm({ date: e.date, action: e.action, trend: e.trend, tqqqPrice: String(e.tqqqPrice || ""), qqqPrice: String(e.qqqPrice || ""), tqqqMA200: String(e.tqqqMA200 || ""), tqqqMA20: String(e.tqqqMA20 || ""), tqqqShares: String(e.tqqqShares || ""), sgovValue: String(e.sgovValue || ""), totalValueUSD: String(e.totalValueUSD || ""), fxRate: String(e.fxRate || ""), realizedGainUSD: String(e.realizedGainUSD || ""), tradeAmountUSD: String(e.tradeAmountUSD || ""), memo: e.memo || "" }); setEditId(e.id); setShowForm(true); };
  const handleDel = (id) => save({ ...state, entries: state.entries.filter(e => e.id !== id) });

  const entries = state.entries;
  const last = entries.length > 0 ? entries[entries.length - 1] : null;
  const totalInvKRW = state.settings.initialKRW + entries.filter(e => e.action === "monthly_dca").length * state.settings.monthlyDCA;
  const totalInvUSD = totalInvKRW / (last?.fxRate || market?.usdkrw || 1350);
  const curUSD = last?.totalValueUSD || 0;
  const retPct = totalInvUSD > 0 ? (curUSD / totalInvUSD - 1) * 100 : 0;
  const realGain = entries.reduce((s, e) => s + (e.realizedGainUSD || 0), 0);
  const tqVal = last ? last.tqqqShares * last.tqqqPrice : 0;
  const sgVal = last?.sgovValue || 0;
  const tqPct = curUSD > 0 ? tqVal / curUSD * 100 : 0;
  const chartData = entries.filter(e => e.totalValueUSD > 0).map(e => ({ v: e.totalValueUSD }));
  const monthlyRet = (() => { const m = {}; entries.forEach(e => { if (e.totalValueUSD > 0) m[e.date.substring(0, 7)] = e.totalValueUSD; }); const ks = Object.keys(m).sort(); return ks.map((k, i) => ({ l: k.substring(5), v: i > 0 ? (m[k] / m[ks[i - 1]] - 1) * 100 : 0 })).slice(-12); })();
  const actCounts = {}; entries.forEach(e => actCounts[e.action] = (actCounts[e.action] || 0) + 1);

  const ai = id => ACTIONS.find(a => a.id === id) || ACTIONS[10];
  const ti = id => TRENDS.find(t => t.id === id) || TRENDS[2];

  // Current market display values
  const mTqqq = market?.tqqq || last?.tqqqPrice || 0;
  const mQqq = market?.qqq || last?.qqqPrice || 0;
  const mMA200 = market?.tqqq_ma200 || last?.tqqqMA200 || 0;
  const mMA20 = market?.tqqq_ma20 || last?.tqqqMA20 || 0;
  const mFx = market?.usdkrw || last?.fxRate || 1350;
  const curTrend = mTqqq > mMA200 && mMA20 > mMA200 ? "bullish" : mTqqq < mMA200 && mMA20 < mMA200 ? "bearish" : "neutral";

  if (loading) return <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fafaf9" }}><div style={{ color: "#d4d4d8" }}>로딩 중...</div></div>;

  const S = {
    app: { minHeight: "100vh", background: "linear-gradient(180deg, #fdf2f8 0%, #faf5ff 40%, #f0f9ff 100%)", fontFamily: "'Pretendard', -apple-system, sans-serif", color: "#3f3f46", maxWidth: 640, margin: "0 auto" },
    head: { padding: "24px 20px 16px", textAlign: "center" },
    logo: { fontSize: 24, fontWeight: 800, letterSpacing: "-0.5px", background: "linear-gradient(135deg, #ec4899, #8b5cf6, #3b82f6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" },
    sub: { fontSize: 10, color: "#a1a1aa", marginTop: 2, letterSpacing: "2px", textTransform: "uppercase" },
    nav: { display: "flex", gap: 6, padding: "0 20px 12px", justifyContent: "center" },
    navB: (a) => ({ padding: "7px 18px", fontSize: 12, fontWeight: 600, border: "none", borderRadius: 20, cursor: "pointer", transition: "all 0.2s", background: a ? "white" : "transparent", color: a ? "#8b5cf6" : "#a1a1aa", boxShadow: a ? "0 2px 12px rgba(139,92,246,0.15)" : "none" }),
    pad: { padding: "0 20px 80px" },
    card: { background: "rgba(255,255,255,0.75)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.9)", borderRadius: 16, padding: "16px 18px", marginBottom: 12, boxShadow: "0 1px 8px rgba(0,0,0,0.04)" },
    cardAccent: (c) => ({ borderLeft: `3px solid ${c}` }),
    lbl: { fontSize: 10, color: "#a1a1aa", fontWeight: 600, letterSpacing: "0.5px", textTransform: "uppercase", marginBottom: 3 },
    val: { fontSize: 22, fontWeight: 700, fontFamily: "'SF Mono', 'JetBrains Mono', monospace", letterSpacing: "-0.5px" },
    valSm: { fontSize: 11, color: "#a1a1aa", marginTop: 1 },
    grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
    grid3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 },
    badge: (c) => ({ display: "inline-flex", alignItems: "center", gap: 3, padding: "3px 10px", borderRadius: 20, fontSize: 10, fontWeight: 600, background: c + "15", color: c, border: `1px solid ${c}20` }),
    dot: (c) => ({ width: 6, height: 6, borderRadius: "50%", background: c, display: "inline-block" }),
    secTitle: { fontSize: 13, fontWeight: 700, color: "#71717a", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 },
    fab: { position: "fixed", bottom: 24, right: "calc(50% - 300px + 20px)", width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(135deg, #ec4899, #8b5cf6)", border: "none", color: "white", fontSize: 26, cursor: "pointer", boxShadow: "0 4px 24px rgba(236,72,153,0.35)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", transition: "transform 0.2s" },
    overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.3)", backdropFilter: "blur(8px)", zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center" },
    modal: { background: "white", borderRadius: "24px 24px 0 0", padding: "24px 20px 32px", width: "100%", maxWidth: 640, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 -8px 40px rgba(0,0,0,0.1)" },
    inp: { width: "100%", padding: "10px 12px", background: "#fafafa", border: "1px solid #e4e4e7", borderRadius: 10, color: "#3f3f46", fontSize: 13, outline: "none", fontFamily: "monospace", transition: "border-color 0.2s" },
    sel: { width: "100%", padding: "10px 12px", background: "#fafafa", border: "1px solid #e4e4e7", borderRadius: 10, color: "#3f3f46", fontSize: 13, outline: "none", WebkitAppearance: "none" },
    fLabel: { fontSize: 10, color: "#a1a1aa", marginBottom: 4, display: "block", fontWeight: 600, letterSpacing: "0.5px" },
    btn: (v) => ({ padding: "10px 24px", fontSize: 13, fontWeight: 700, border: "none", borderRadius: 12, cursor: "pointer", transition: "all 0.2s", background: v === "p" ? "linear-gradient(135deg, #ec4899, #8b5cf6)" : v === "o" ? "transparent" : "#f4f4f5", color: v === "p" ? "white" : "#71717a", ...(v === "o" ? { border: "1px solid #e4e4e7" } : {}) }),
    empty: { textAlign: "center", padding: "32px 20px", color: "#d4d4d8" },
    liveTag: { display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 10, fontSize: 9, fontWeight: 700, background: "#dcfce7", color: "#16a34a", letterSpacing: "0.5px" },
    liveDot: { width: 5, height: 5, borderRadius: "50%", background: "#16a34a", animation: "pulse 2s infinite" },
  };

  const MarketCard = () => (
    <div style={{ ...S.card, background: "linear-gradient(135deg, rgba(255,255,255,0.9), rgba(250,245,255,0.9))", borderTop: "2px solid #c4b5fd" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={S.secTitle}>
          <span>📡</span> 실시간 시세
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {marketLoading ? (
            <span style={{ fontSize: 10, color: "#a1a1aa" }}>갱신 중...</span>
          ) : marketError ? (
            <span style={{ fontSize: 10, color: "#fb7185" }}>⚠️ {marketError}</span>
          ) : (
            <span style={S.liveTag}><span style={S.liveDot} /> LIVE</span>
          )}
          <button onClick={fetchMarket} style={{ background: "none", border: "1px solid #e4e4e7", borderRadius: 8, padding: "3px 8px", fontSize: 10, cursor: "pointer", color: "#8b5cf6" }}>↻</button>
        </div>
      </div>
      <div style={S.grid3}>
        <div>
          <div style={S.lbl}>TQQQ</div>
          <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "monospace", color: "#3f3f46" }}>${mTqqq?.toFixed(2)}</div>
        </div>
        <div>
          <div style={S.lbl}>QQQ</div>
          <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "monospace", color: "#3f3f46" }}>${mQqq?.toFixed(2)}</div>
        </div>
        <div>
          <div style={S.lbl}>환율</div>
          <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "monospace", color: "#3f3f46" }}>{fmt(mFx, 0)}</div>
        </div>
      </div>
      <div style={{ ...S.grid3, marginTop: 10 }}>
        <div>
          <div style={S.lbl}>200일선</div>
          <div style={{ fontSize: 13, fontFamily: "monospace", color: mTqqq > mMA200 ? "#16a34a" : "#dc2626" }}>${mMA200?.toFixed(2)} {mTqqq > mMA200 ? "▲" : "▼"}</div>
        </div>
        <div>
          <div style={S.lbl}>20일선</div>
          <div style={{ fontSize: 13, fontFamily: "monospace", color: mMA20 > mMA200 ? "#16a34a" : "#dc2626" }}>${mMA20?.toFixed(2)} {mMA20 > mMA200 ? "▲" : "▼"}</div>
        </div>
        <div>
          <div style={S.lbl}>추세 판단</div>
          <div><span style={S.badge(ti(curTrend).color)}><span style={S.dot(ti(curTrend).color)} /> {ti(curTrend).label}</span></div>
        </div>
      </div>
      <div style={{ marginTop: 8, padding: "6px 10px", background: curTrend === "bullish" ? "#ecfdf5" : curTrend === "bearish" ? "#fef2f2" : "#fafafa", borderRadius: 8, fontSize: 11, color: "#71717a" }}>
        {curTrend === "bullish" ? "✅ 종가 > 200일선 & 20일선 > 200일선 → Full Attack 조건 충족" : curTrend === "bearish" ? "⛔ 종가 < 200일선 & 20일선 < 200일선 → Safe Mode 조건 충족" : "⏸️ 상승/하락 조건 미충족 → 직전 추세 유지"}
      </div>
    </div>
  );

  return (
    <div style={S.app}>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}} @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}} input:focus,select:focus{border-color:#c4b5fd!important;box-shadow:0 0 0 3px rgba(196,181,253,0.2)} button:active{transform:scale(0.97)} *{box-sizing:border-box} ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-thumb{background:#e4e4e7;border-radius:4px}`}</style>
      <div style={S.head}>
        <div style={S.logo}>V300 Journal</div>
        <div style={S.sub}>TQQQ Trend Following Diary</div>
      </div>
      <div style={S.nav}>
        {[["dash", "홈"], ["log", "일지"], ["stats", "분석"]].map(([id, l]) => (
          <button key={id} style={S.navB(view === id)} onClick={() => setView(id)}>{l}</button>
        ))}
      </div>
      <div style={S.pad}>

        {view === "dash" && <>
          <MarketCard />

          {/* Status */}
          {last && (
            <div style={{ ...S.card, ...S.cardAccent(ti(last.trend).color) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={S.dot(ti(last.trend).color)} />
                <span style={{ fontSize: 13, fontWeight: 700 }}>{ti(last.trend).label}</span>
                <span style={{ fontSize: 11, color: "#d4d4d8" }}>·</span>
                <span style={{ fontSize: 11, color: "#a1a1aa" }}>최근: {last.date}</span>
                <span style={S.badge(ai(last.action).color)}>{ai(last.action).emoji} {ai(last.action).label}</span>
              </div>
            </div>
          )}

          {/* Metrics */}
          <div style={S.grid2}>
            <div style={S.card}>
              <div style={S.lbl}>내 포트폴리오</div>
              <div style={{ ...S.val, color: "#8b5cf6" }}>{fmtU(curUSD)}</div>
              <div style={S.valSm}>{fmt(curUSD * (last?.fxRate || mFx))}원</div>
            </div>
            <div style={S.card}>
              <div style={S.lbl}>총 수익률</div>
              <div style={{ ...S.val, color: retPct >= 0 ? "#16a34a" : "#dc2626" }}>{retPct >= 0 ? "+" : ""}{retPct.toFixed(1)}%</div>
              <div style={S.valSm}>{fmtU(curUSD - totalInvUSD)}</div>
            </div>
          </div>
          <div style={S.grid3}>
            <div style={S.card}>
              <div style={S.lbl}>투자금</div>
              <div style={{ fontSize: 15, fontWeight: 700, fontFamily: "monospace" }}>{fmtU(totalInvUSD)}</div>
            </div>
            <div style={S.card}>
              <div style={S.lbl}>실현 손익</div>
              <div style={{ fontSize: 15, fontWeight: 700, fontFamily: "monospace", color: realGain >= 0 ? "#16a34a" : "#dc2626" }}>{fmtU(realGain)}</div>
            </div>
            <div style={S.card}>
              <div style={S.lbl}>매매 횟수</div>
              <div style={{ fontSize: 15, fontWeight: 700, fontFamily: "monospace" }}>{entries.length}건</div>
            </div>
          </div>

          {/* Allocation */}
          <div style={S.card}>
            <div style={S.secTitle}>자산 배분</div>
            <div style={{ display: "flex", gap: 3, height: 10, borderRadius: 99, overflow: "hidden", background: "#f4f4f5" }}>
              <div style={{ width: `${tqPct}%`, background: "linear-gradient(90deg, #ec4899, #8b5cf6)", borderRadius: 99, transition: "width 0.5s" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontSize: 11 }}>
              <span>🩷 TQQQ {tqPct.toFixed(0)}% <span style={{ color: "#a1a1aa" }}>({fmtU(tqVal)} · {fmt(last?.tqqqShares || 0, 2)}주)</span></span>
              <span>💛 SGOV {(100 - tqPct).toFixed(0)}% <span style={{ color: "#a1a1aa" }}>({fmtU(sgVal)})</span></span>
            </div>
          </div>

          {/* Charts */}
          <div style={S.grid2}>
            <div style={S.card}>
              <div style={S.secTitle}>자산 추이</div>
              <MiniLine data={chartData} w={260} h={80} />
            </div>
            <div style={S.card}>
              <div style={S.secTitle}>월간 수익률</div>
              <Bars data={monthlyRet} w={260} h={80} />
            </div>
          </div>

          {/* Recent */}
          <div style={S.card}>
            <div style={S.secTitle}>최근 기록</div>
            {entries.length === 0 ? (
              <div style={S.empty}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>🌸</div>
                <div style={{ fontSize: 13, color: "#a1a1aa" }}>첫 매매를 기록해보세요</div>
              </div>
            ) : [...entries].reverse().slice(0, 6).map(e => (
              <div key={e.id} onClick={() => handleEdit(e)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "1px solid #fafafa", cursor: "pointer" }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: ai(e.action).color + "15", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>{ai(e.action).emoji}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{ai(e.action).label}</div>
                  <div style={{ fontSize: 10, color: "#a1a1aa" }}>{e.date} {e.memo && `· ${e.memo}`}</div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, fontFamily: "monospace" }}>{fmtU(e.totalValueUSD)}</div>
                  <div style={{ fontSize: 10, color: "#a1a1aa", fontFamily: "monospace" }}>TQQQ ${e.tqqqPrice?.toFixed(2)}</div>
                </div>
              </div>
            ))}
          </div>
        </>}

        {view === "log" && (
          <div style={S.card}>
            <div style={{ ...S.secTitle, marginBottom: 12 }}>전체 매매일지 <span style={{ fontWeight: 400, color: "#d4d4d8" }}>({entries.length})</span></div>
            {entries.length === 0 ? (
              <div style={S.empty}><div style={{ fontSize: 36, marginBottom: 8 }}>📋</div><div style={{ fontSize: 13, color: "#a1a1aa" }}>기록이 없습니다</div></div>
            ) : [...entries].reverse().map(e => (
              <div key={e.id} style={{ padding: "12px 0", borderBottom: "1px solid #f4f4f5" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 11, fontFamily: "monospace", color: "#a1a1aa", width: 76 }}>{e.date}</span>
                  <span style={S.badge(ai(e.action).color)}>{ai(e.action).emoji} {ai(e.action).label}</span>
                  <span style={S.dot(ti(e.trend).color)} />
                  <div style={{ flex: 1 }} />
                  <button onClick={() => handleEdit(e)} style={{ background: "none", border: "none", fontSize: 12, cursor: "pointer", padding: 4 }}>✏️</button>
                  <button onClick={() => handleDel(e.id)} style={{ background: "none", border: "none", fontSize: 12, cursor: "pointer", padding: 4, color: "#fb7185" }}>✕</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, fontSize: 10, fontFamily: "monospace" }}>
                  <div><span style={{ color: "#a1a1aa" }}>TQQQ </span>${e.tqqqPrice?.toFixed(2)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>QQQ </span>${e.qqqPrice?.toFixed(2)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>총자산 </span>{fmtU(e.totalValueUSD)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>환율 </span>{fmt(e.fxRate)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>MA200 </span>${e.tqqqMA200?.toFixed(2)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>MA20 </span>${e.tqqqMA20?.toFixed(2)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>주수 </span>{fmt(e.tqqqShares, 2)}</div>
                  <div><span style={{ color: "#a1a1aa" }}>SGOV </span>{fmtU(e.sgovValue)}</div>
                </div>
                {(e.tradeAmountUSD || e.realizedGainUSD || e.memo) && (
                  <div style={{ marginTop: 4, fontSize: 10 }}>
                    {e.tradeAmountUSD ? <span style={{ color: "#8b5cf6", marginRight: 8 }}>거래 {fmtU(e.tradeAmountUSD)}</span> : null}
                    {e.realizedGainUSD ? <span style={{ color: e.realizedGainUSD >= 0 ? "#16a34a" : "#dc2626", marginRight: 8 }}>실현 {fmtU(e.realizedGainUSD)}</span> : null}
                    {e.memo && <span style={{ color: "#a1a1aa", fontStyle: "italic", fontFamily: "sans-serif" }}>{e.memo}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {view === "stats" && <>
          <MarketCard />
          <div style={S.grid2}>
            <div style={S.card}>
              <div style={S.secTitle}>매매 유형</div>
              {ACTIONS.map(a => { const c = actCounts[a.id] || 0; if (!c) return null; const mx = Math.max(...Object.values(actCounts), 1); return (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
                  <span style={{ fontSize: 10, width: 72, color: "#71717a", flexShrink: 0 }}>{a.emoji} {a.label}</span>
                  <div style={{ flex: 1, height: 6, background: "#f4f4f5", borderRadius: 99, overflow: "hidden" }}><div style={{ width: `${c / mx * 100}%`, height: "100%", background: `linear-gradient(90deg, ${a.color}, ${a.color}88)`, borderRadius: 99 }} /></div>
                  <span style={{ fontSize: 10, fontFamily: "monospace", width: 20, textAlign: "right", color: "#71717a" }}>{c}</span>
                </div>
              ); })}
            </div>
            <div style={S.card}>
              <div style={S.secTitle}>월간 수익률</div>
              <Bars data={monthlyRet} w={260} h={110} />
              {monthlyRet.length > 0 && <div style={{ marginTop: 6, fontSize: 10, color: "#a1a1aa", display: "flex", justifyContent: "space-between" }}>
                <span>최고 <span style={{ color: "#16a34a" }}>{Math.max(...monthlyRet.map(m => m.v)).toFixed(1)}%</span></span>
                <span>최저 <span style={{ color: "#dc2626" }}>{Math.min(...monthlyRet.map(m => m.v)).toFixed(1)}%</span></span>
                <span>평균 <span style={{ color: "#8b5cf6" }}>{(monthlyRet.reduce((s, m) => s + m.v, 0) / monthlyRet.length).toFixed(1)}%</span></span>
              </div>}
            </div>
          </div>
          <div style={S.card}>
            <div style={S.secTitle}>포트폴리오 추이</div>
            <MiniLine data={chartData} w={560} h={140} />
          </div>
          <div style={S.card}>
            <div style={S.secTitle}>요약</div>
            <div style={S.grid3}>
              {[["총 기록", `${entries.length}건`], ["총 투자", fmtU(totalInvUSD)], ["현재 가치", fmtU(curUSD)], ["수익률", `${retPct >= 0 ? "+" : ""}${retPct.toFixed(1)}%`], ["실현손익", fmtU(realGain)], ["TQQQ비중", `${tqPct.toFixed(0)}%`], ["Full Attack", `${actCounts.full_attack || 0}회`], ["Safe Mode", `${actCounts.safe_mode || 0}회`], ["손절", `${(actCounts.stop_loss || 0)}회`]].map(([l, v], i) => (
                <div key={i} style={{ textAlign: "center", padding: 6 }}>
                  <div style={{ fontSize: 9, color: "#a1a1aa", marginBottom: 2 }}>{l}</div>
                  <div style={{ fontSize: 14, fontWeight: 700, fontFamily: "monospace" }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <button onClick={() => { if (confirm("모든 데이터를 초기화할까요?")) save(defaultState); }} style={{ ...S.btn(), fontSize: 11, color: "#fb7185" }}>🗑 전체 초기화</button>
          </div>
        </>}
      </div>

      {/* FAB */}
      <button style={S.fab} onClick={openNewForm}>+</button>

      {/* Form Modal */}
      {showForm && (
        <div style={S.overlay} onClick={e => { if (e.target === e.currentTarget) { setShowForm(false); resetForm(); } }}>
          <div style={S.modal}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, background: "linear-gradient(135deg, #ec4899, #8b5cf6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{editId ? "기록 수정" : "새 매매 기록"}</h3>
              <button onClick={() => { setShowForm(false); resetForm(); }} style={{ background: "none", border: "none", color: "#a1a1aa", fontSize: 20, cursor: "pointer" }}>✕</button>
            </div>
            {market && !editId && <div style={{ fontSize: 10, color: "#8b5cf6", marginBottom: 12, background: "#faf5ff", padding: "6px 10px", borderRadius: 8 }}>✨ 실시간 시세가 자동으로 입력되었습니다</div>}
            <div style={S.grid2}>
              <div><label style={S.fLabel}>날짜</label><input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>매매 유형</label><select value={form.action} onChange={e => setForm({ ...form, action: e.target.value })} style={S.sel}>{ACTIONS.map(a => <option key={a.id} value={a.id}>{a.emoji} {a.label}</option>)}</select></div>
              <div><label style={S.fLabel}>추세 상태</label><select value={form.trend} onChange={e => setForm({ ...form, trend: e.target.value })} style={S.sel}>{TRENDS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>
              <div><label style={S.fLabel}>TQQQ 가격</label><input type="number" step="0.01" value={form.tqqqPrice} onChange={e => setForm({ ...form, tqqqPrice: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>QQQ 가격</label><input type="number" step="0.01" value={form.qqqPrice} onChange={e => setForm({ ...form, qqqPrice: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>200일선</label><input type="number" step="0.01" value={form.tqqqMA200} onChange={e => setForm({ ...form, tqqqMA200: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>20일선</label><input type="number" step="0.01" value={form.tqqqMA20} onChange={e => setForm({ ...form, tqqqMA20: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>TQQQ 주수</label><input type="number" step="0.01" value={form.tqqqShares} onChange={e => setForm({ ...form, tqqqShares: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>SGOV 잔액 ($)</label><input type="number" step="0.01" value={form.sgovValue} onChange={e => setForm({ ...form, sgovValue: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>총 자산 ($)</label><input type="number" step="0.01" value={form.totalValueUSD} onChange={e => setForm({ ...form, totalValueUSD: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>거래 금액 ($)</label><input type="number" step="0.01" value={form.tradeAmountUSD} onChange={e => setForm({ ...form, tradeAmountUSD: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>실현 손익 ($)</label><input type="number" step="0.01" value={form.realizedGainUSD} onChange={e => setForm({ ...form, realizedGainUSD: e.target.value })} style={S.inp} /></div>
              <div><label style={S.fLabel}>환율</label><input type="number" step="1" value={form.fxRate} onChange={e => setForm({ ...form, fxRate: e.target.value })} style={S.inp} /></div>
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={S.fLabel}>메모</label>
              <textarea value={form.memo} onChange={e => setForm({ ...form, memo: e.target.value })} style={{ ...S.inp, height: 52, resize: "vertical", fontFamily: "sans-serif" }} placeholder="매매 근거, 시장 상황..." />
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end" }}>
              <button onClick={() => { setShowForm(false); resetForm(); }} style={S.btn("o")}>취소</button>
              <button onClick={handleSubmit} style={S.btn("p")}>{editId ? "수정 완료" : "✨ 저장"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
