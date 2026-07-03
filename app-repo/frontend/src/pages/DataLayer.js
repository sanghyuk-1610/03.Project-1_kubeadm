import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine,
         PieChart, Pie } from 'recharts';
import { createOrder, getOrders, createBulkOrders,
         getProductsFromDb, getProductsCached, clearProductCache, getVisitors,
         getCacheInfo, getVisitorStats } from '../api';

const PIE_COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed'];

/* ── Latency Indicator ──────────────────────────────────── */
function LatencyBadge({ ms, label, type }) {
  const color = type === 'hit' ? 'var(--success)' : type === 'miss' ? 'var(--warning)' : 'var(--danger)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '9px', padding: '.6rem .9rem' }}>
      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: color, flexShrink: 0 }} />
      <div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text2)', letterSpacing: '.08em' }}>{label}</div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: '1.1rem', fontWeight: 800, color: 'var(--text)', lineHeight: 1.2 }}>{ms}ms</div>
      </div>
    </div>
  );
}

/* ── Custom Tooltip ─────────────────────────────────────── */
function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '.6rem .85rem', fontFamily: 'var(--mono)', fontSize: '.73rem' }}>
      <div style={{ color: payload[0].payload.color, fontWeight: 700 }}>{payload[0].payload.rawLabel}</div>
      <div style={{ color: 'var(--text)' }}>{payload[0].value}ms</div>
    </div>
  );
}

/* ── Main ───────────────────────────────────────────────── */
export default function DataLayer() {
  const [visitors, setVisitors] = useState([]);
  const [orders,   setOrders]   = useState([]);
  const [cacheData, setCacheData] = useState([]);
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState({});
  const [lastCache, setLastCache] = useState(null);
  const [cacheInfo, setCacheInfo] = useState(null);
  const [visitorStats, setVisitorStats] = useState(null);

  const setLoad = (k, v) => setLoading(p => ({ ...p, [k]: v }));
  const setRes  = (k, v) => setResults(p => ({ ...p, [k]: v }));

  useEffect(() => {
    getVisitors().then(r => setVisitors(r.data)).catch(() => {});
    getOrders().then(r => setOrders(r.data.orders || [])).catch(() => {});
    getVisitorStats().then(r => setVisitorStats(r.data)).catch(() => {});
    const refreshCache = () => getCacheInfo().then(r => setCacheInfo(r.data)).catch(() => {});
    refreshCache();
    const t = setInterval(refreshCache, 5000);
    return () => clearInterval(t);
  }, []);

  const act = async (key, fn) => {
    setLoad(key, true); setRes(key, null);
    try {
      const res = await fn();
      setRes(key, { ok: true, data: res.data });
      return res.data;
    } catch (e) {
      setRes(key, { ok: false, msg: e.message });
    } finally { setLoad(key, false); }
  };

  const handleWrite = async () => {
    const data = await act('write', createOrder);
    if (data) { getOrders().then(r => setOrders(r.data.orders || [])); }
  };

  const handleRead = async () => {
    const data = await act('read', getOrders);
    if (data) setOrders(data.orders || []);
  };

  const handleBulk = async () => {
    await act('bulk', () => createBulkOrders(1000));
    getOrders().then(r => setOrders(r.data.orders || []));
  };

  const handleDbFetch = async () => {
    const data = await act('dbFetch', getProductsFromDb);
    if (data) {
      pushChart('DB Direct', data.elapsedMs, 'var(--danger)', 'db');
      setLastCache({ type: 'db', ms: data.elapsedMs });
    }
  };

  const handleCacheFetch = async () => {
    const data = await act('cacheFetch', getProductsCached);
    if (data) {
      const hit = data.source === 'CACHE_HIT';
      const color = hit ? 'var(--success)' : 'var(--warning)';
      pushChart(hit ? 'Cache HIT' : 'Cache MISS', data.elapsedMs, color, hit ? 'hit' : 'miss');
      setLastCache({ type: hit ? 'hit' : 'miss', ms: data.elapsedMs, source: data.source });
    }
    getCacheInfo().then(r => setCacheInfo(r.data)).catch(() => {});
  };

  const handleClearCache = async () => {
    await act('clearCache', clearProductCache);
    setCacheData([]);
    setLastCache(null);
    getCacheInfo().then(r => setCacheInfo(r.data)).catch(() => {});
  };

  const pushChart = (label, ms, color, type) => {
    setCacheData(prev => [...prev.slice(-7), { label: `${label}\n(${ms}ms)`, ms, color, rawLabel: label, type }]);
  };

  const totalOrders = orders.length;
  const recentOrder = orders[orders.length - 1];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">Data Layer</div>
        <div className="page-desc">MySQL 8.0 · Redis 7 · 직접 Write/Read 테스트 및 Cache Hit/Miss 비교</div>
      </div>

      {/* Summary Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.25rem' }}>
        {[
          { label: 'TOTAL VISITORS', value: visitors.length, icon: '👤' },
          { label: 'TOTAL ORDERS', value: totalOrders, icon: '📦' },
          { label: 'LAST ORDER', value: recentOrder ? recentOrder.productName.split(' ')[0] : '—', icon: '🛒' },
          { label: 'CACHE CALLS', value: cacheData.length, icon: '⚡' },
        ].map((s, i) => (
          <div key={s.label} className="card" style={{ textAlign: 'center', padding: '1rem', animationDelay: `${i * 0.06}s` }}>
            <div style={{ fontSize: '1.3rem', marginBottom: '.3rem' }}>{s.icon}</div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--accent)', lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: '.57rem', color: 'var(--text2)', letterSpacing: '.1em', marginTop: '.3rem' }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
        {/* MySQL */}
        <div className="card">
          <div className="card-title">MYSQL — WRITE / READ</div>

          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button className="btn btn-primary" onClick={handleWrite} disabled={loading.write}>
              {loading.write ? <span className="spinner" /> : '✚'} Write
            </button>
            <button className="btn btn-ghost" onClick={handleRead} disabled={loading.read}>
              {loading.read ? <span className="spinner" /> : '↓'} Read
            </button>
            <button className="btn btn-warning" onClick={handleBulk} disabled={loading.bulk}>
              {loading.bulk ? <span className="spinner" /> : '⟫'} 1,000건 Insert
            </button>
          </div>

          {results.write && (
            <div className={`result-box ${results.write.ok ? 'success' : 'error'}`}>
              {results.write.ok
                ? `✓ INSERT OK | ${results.write.data.elapsedMs}ms\n상품: ${results.write.data.order.productName} × ${results.write.data.order.quantity}개`
                : `✗ ${results.write.msg}`}
            </div>
          )}
          {results.read && (
            <div className={`result-box ${results.read.ok ? 'success' : 'error'}`}>
              {results.read.ok
                ? `✓ SELECT OK | ${results.read.data.elapsedMs}ms  ·  ${results.read.data.count}건 조회`
                : `✗ ${results.read.msg}`}
            </div>
          )}
          {results.bulk && (
            <div className={`result-box ${results.bulk.ok ? 'success' : 'error'}`}>
              {results.bulk.ok
                ? `✓ ${results.bulk.data.created}건 INSERT | ${results.bulk.data.elapsedMs}ms`
                : `✗ ${results.bulk.msg}`}
            </div>
          )}

          <div className="divider" />

          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>상품명</th>
                  <th>수량</th>
                  <th>시간</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(-8).reverse().map(o => (
                  <tr key={o.id}>
                    <td className="mono">{o.id}</td>
                    <td>{o.productName}</td>
                    <td className="mono">{o.quantity}</td>
                    <td className="mono" style={{ fontSize: '.7rem', color: 'var(--text2)' }}>
                      {o.createdAt?.substring(0, 16).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {orders.length === 0 && (
              <div style={{ textAlign: 'center', fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text2)', padding: '1.5rem 0' }}>
                데이터 없음. Write 버튼을 눌러보세요.
              </div>
            )}
          </div>
        </div>

        {/* Redis Cache */}
        <div className="card">
          <div className="card-title">REDIS — CACHE HIT / MISS</div>

          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button className="btn btn-danger" onClick={handleDbFetch} disabled={loading.dbFetch}>
              {loading.dbFetch ? <span className="spinner" /> : '🔴'} DB Direct
            </button>
            <button className="btn btn-success" onClick={handleCacheFetch} disabled={loading.cacheFetch}>
              {loading.cacheFetch ? <span className="spinner" /> : '🟢'} Cache 조회
            </button>
            <button className="btn btn-ghost" onClick={handleClearCache} disabled={loading.clearCache}>
              ✕ Cache 초기화
            </button>
          </div>

          {/* 캐시 키 상태 (TTL) */}
          {cacheInfo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '.55rem .8rem', marginBottom: '.75rem' }}>
              <span className={`badge ${cacheInfo.cached ? 'badge-success' : 'badge-warning'}`}>
                {cacheInfo.cached ? 'CACHED' : 'EMPTY'}
              </span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', color: 'var(--text2)' }}>key: {cacheInfo.key}</span>
              {cacheInfo.cached && cacheInfo.ttlSeconds >= 0 && (
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', fontWeight: 700, color: 'var(--accent)', marginLeft: 'auto' }}>
                  TTL {Math.floor(cacheInfo.ttlSeconds / 60)}m {cacheInfo.ttlSeconds % 60}s
                </span>
              )}
              {!cacheInfo.cached && (
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text3)', marginLeft: 'auto' }}>다음 조회는 MISS</span>
              )}
            </div>
          )}

          {/* Last result indicator */}
          {lastCache && (
            <div style={{ display: 'flex', gap: '.5rem', marginBottom: '.75rem' }}>
              <LatencyBadge
                ms={lastCache.ms}
                label={lastCache.type === 'db' ? 'DB Direct' : lastCache.type === 'hit' ? 'Cache HIT' : 'Cache MISS'}
                type={lastCache.type}
              />
              {lastCache.source && (
                <span className={`badge ${lastCache.source === 'CACHE_HIT' ? 'badge-success' : 'badge-warning'}`} style={{ alignSelf: 'center' }}>
                  {lastCache.source}
                </span>
              )}
            </div>
          )}

          {results.dbFetch && (
            <div className="result-box error">
              {results.dbFetch.ok ? `DB Direct | ${results.dbFetch.data.elapsedMs}ms` : `✗ ${results.dbFetch.msg}`}
            </div>
          )}
          {results.cacheFetch && (
            <div className={`result-box ${results.cacheFetch.ok ? (results.cacheFetch.data?.source === 'CACHE_HIT' ? 'success' : 'warning') : 'error'}`}>
              {results.cacheFetch.ok
                ? `${results.cacheFetch.data.source} | ${results.cacheFetch.data.elapsedMs}ms`
                : `✗ ${results.cacheFetch.msg}`}
            </div>
          )}

          {cacheData.length > 0 && (
            <>
              <div className="divider" />
              <div style={{ fontFamily: 'var(--mono)', fontSize: '.6rem', color: 'var(--text2)', marginBottom: '.5rem', letterSpacing: '.1em' }}>LATENCY COMPARISON (ms)</div>
              <div style={{ height: '180px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cacheData} margin={{ top: 5, right: 5, bottom: 35, left: -10 }}>
                    <XAxis dataKey="rawLabel"
                      tick={{ fill: 'var(--text2)', fontSize: 9, fontFamily: 'var(--mono)' }}
                      angle={-30} textAnchor="end" interval={0} />
                    <YAxis tick={{ fill: 'var(--text2)', fontSize: 9 }} unit="ms" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="ms" radius={[5, 5, 0, 0]} maxBarSize={40}>
                      {cacheData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Cache explanation */}
              <div style={{ marginTop: '.5rem', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '8px', padding: '.65rem' }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', color: 'var(--text2)', lineHeight: 1.7 }}>
                  <span style={{ color: 'var(--danger)' }}>●</span> <span style={{ color: 'var(--text)' }}>DB Direct</span> — MySQL 직접 조회 (상대적으로 느림)<br />
                  <span style={{ color: 'var(--warning)' }}>●</span> <span style={{ color: 'var(--text)' }}>Cache MISS</span> — Redis 미존재 → DB 조회 후 캐시 저장<br />
                  <span style={{ color: 'var(--success)' }}>●</span> <span style={{ color: 'var(--text)' }}>Cache HIT</span> — Redis 메모리 직접 조회 (매우 빠름)
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Visitors */}
      <div className="card">
        <div className="card-title">VISITOR LOG (MySQL visitors 테이블)</div>

        {/* 방문 목적 분포 */}
        {visitorStats && Object.keys(visitorStats.byPurpose || {}).length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <div style={{ width: '200px', height: '160px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={Object.entries(visitorStats.byPurpose).map(([name, value]) => ({ name, value }))}
                    dataKey="value" nameKey="name" cx="50%" cy="50%"
                    innerRadius={38} outerRadius={62} paddingAngle={3} isAnimationActive={false}>
                    {Object.keys(visitorStats.byPurpose).map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 11, fontFamily: 'var(--mono)', borderRadius: 8, border: '1px solid var(--border)' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '.58rem', color: 'var(--text2)', letterSpacing: '.08em', marginBottom: '.2rem' }}>
                방문 목적 분포 · 오늘 {visitorStats.today}명 / 전체 {visitorStats.total}명
              </div>
              {Object.entries(visitorStats.byPurpose).map(([name, cnt], i) => (
                <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '.45rem' }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '3px', background: PIE_COLORS[i % PIE_COLORS.length], display: 'inline-block', flexShrink: 0 }} />
                  <span style={{ fontSize: '.72rem' }}>{name}</span>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', fontWeight: 700, color: 'var(--accent)' }}>{cnt}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>이름</th>
                <th>방문 목적</th>
                <th>방문 시각</th>
              </tr>
            </thead>
            <tbody>
              {visitors.slice().reverse().map(v => (
                <tr key={v.id}>
                  <td className="mono">{v.id}</td>
                  <td style={{ fontWeight: 600 }}>{v.name}</td>
                  <td>{v.purpose}</td>
                  <td className="mono" style={{ fontSize: '.72rem', color: 'var(--text2)' }}>
                    {v.visitedAt?.substring(0, 16).replace('T', ' ')}
                  </td>
                </tr>
              ))}
              {visitors.length === 0 && (
                <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text2)', padding: '1.5rem', fontFamily: 'var(--mono)', fontSize: '.75rem' }}>방문자 없음</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
