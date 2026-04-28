import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { createOrder, getOrders, createBulkOrders,
         getProductsFromDb, getProductsCached, clearProductCache, getVisitors } from '../api';

export default function DataLayer() {
  const [visitors, setVisitors] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cacheData, setCacheData] = useState([]);
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState({});

  const setLoad = (k, v) => setLoading(p => ({ ...p, [k]: v }));
  const setRes = (k, v) => setResults(p => ({ ...p, [k]: v }));

  useEffect(() => {
    getVisitors().then(r => setVisitors(r.data)).catch(() => {});
    getOrders().then(r => setOrders(r.data.orders || [])).catch(() => {});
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
    if (data) { const res = await getOrders(); setOrders(res.data.orders || []); }
  };

  const handleRead = async () => {
    const data = await act('read', getOrders);
    if (data) setOrders(data.orders || []);
  };

  const handleBulk = async () => {
    await act('bulk', () => createBulkOrders(1000));
    const res = await getOrders(); setOrders(res.data.orders || []);
  };

  const handleDbFetch = async () => {
    const data = await act('dbFetch', getProductsFromDb);
    if (data) updateCacheChart('DB Direct', data.elapsedMs, '#ff3d5a');
  };

  const handleCacheFetch = async () => {
    const data = await act('cacheFetch', getProductsCached);
    if (data) updateCacheChart(data.source === 'CACHE_HIT' ? 'Cache HIT' : 'Cache MISS', data.elapsedMs,
      data.source === 'CACHE_HIT' ? '#00e676' : '#ffab00');
  };

  const handleClearCache = async () => {
    await act('clearCache', clearProductCache);
    setCacheData([]);
  };

  const updateCacheChart = (label, ms, color) => {
    setCacheData(prev => [...prev.slice(-5), { label: `${label}\n(${ms}ms)`, ms, color, rawLabel: label }]);
  };

  return (
    <div>
      <div style={styles.pageHeader}>
        <div style={styles.pageTitle}>Data Layer</div>
        <div style={styles.pageDesc}>MySQL · Redis Cache 직접 테스트</div>
      </div>

      <div className="grid-2" style={{ marginBottom: '1rem' }}>
        {/* MySQL */}
        <div className="card">
          <div className="card-title">⬙ MySQL — Write / Read</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button className="btn btn-primary" onClick={handleWrite} disabled={loading.write}>
              {loading.write ? <span className="spinner" /> : '✚'} Write
            </button>
            <button className="btn btn-ghost" onClick={handleRead} disabled={loading.read}>
              {loading.read ? <span className="spinner" /> : '↓'} Read
            </button>
            <button className="btn btn-ghost" onClick={handleBulk} disabled={loading.bulk}>
              {loading.bulk ? <span className="spinner" /> : '⟫'} 1000건 Insert
            </button>
          </div>

          {results.write && (
            <div className={`result-box ${results.write.ok ? 'success' : 'error'}`}>
              {results.write.ok
                ? `✓ INSERT OK | ${results.write.data.elapsedMs}ms\n상품: ${results.write.data.order.productName} × ${results.write.data.order.quantity}`
                : `✗ ${results.write.msg}`}
            </div>
          )}
          {results.read && (
            <div className={`result-box ${results.read.ok ? 'success' : 'error'}`}>
              {results.read.ok
                ? `✓ SELECT OK | ${results.read.data.elapsedMs}ms\n총 ${results.read.data.count}건 조회`
                : `✗ ${results.read.msg}`}
            </div>
          )}
          {results.bulk && (
            <div className={`result-box ${results.bulk.ok ? 'success' : 'error'}`}>
              {results.bulk.ok
                ? `✓ ${results.bulk.data.created}건 INSERT 완료 | ${results.bulk.data.elapsedMs}ms`
                : `✗ ${results.bulk.msg}`}
            </div>
          )}

          <div className="divider" />
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>{['ID', '상품명', '수량', '시간'].map(h => <th key={h} style={styles.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {orders.slice(-8).reverse().map(o => (
                  <tr key={o.id}>
                    <td style={styles.td} className="mono">{o.id}</td>
                    <td style={styles.td}>{o.productName}</td>
                    <td style={styles.td} className="mono">{o.quantity}</td>
                    <td style={styles.td} className="mono" title={o.createdAt}>
                      {o.createdAt?.substring(0, 16).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {orders.length === 0 && <div style={styles.empty}>데이터 없음. Write 버튼을 눌러보세요.</div>}
          </div>
        </div>

        {/* Redis */}
        <div className="card">
          <div className="card-title">⚡ Redis — Cache Hit / Miss</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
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

          {results.cacheFetch && (
            <div className={`result-box ${results.cacheFetch.ok ? (results.cacheFetch.data?.source === 'CACHE_HIT' ? 'success' : '') : 'error'}`}>
              {results.cacheFetch.ok
                ? `${results.cacheFetch.data.source} | ${results.cacheFetch.data.elapsedMs}ms`
                : `✗ ${results.cacheFetch.msg}`}
            </div>
          )}
          {results.dbFetch && (
            <div className="result-box error">
              {results.dbFetch.ok ? `DB Direct | ${results.dbFetch.data.elapsedMs}ms` : `✗ ${results.dbFetch.msg}`}
            </div>
          )}

          {cacheData.length > 0 && (
            <>
              <div className="divider" />
              <div style={{ height: '160px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cacheData} margin={{ top: 5, right: 10, bottom: 30, left: 0 }}>
                    <XAxis dataKey="rawLabel" tick={{ fill: 'var(--text2)', fontSize: 10, fontFamily: 'var(--mono)' }} />
                    <YAxis tick={{ fill: 'var(--text2)', fontSize: 10 }} unit="ms" />
                    <Tooltip
                      contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '0.75rem' }}
                      formatter={(v) => [`${v}ms`, 'Latency']}
                    />
                    <Bar dataKey="ms" radius={[4, 4, 0, 0]}>
                      {cacheData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Visitors */}
      <div className="card">
        <div className="card-title">👤 방문자 기록 (MySQL visitors 테이블)</div>
        <div style={styles.tableWrap}>
          <table style={styles.table}>
            <thead>
              <tr>{['ID', '이름', '방문 목적', '방문 시각'].map(h => <th key={h} style={styles.th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {visitors.slice().reverse().map(v => (
                <tr key={v.id}>
                  <td style={styles.td} className="mono">{v.id}</td>
                  <td style={styles.td}>{v.name}</td>
                  <td style={styles.td}>{v.purpose}</td>
                  <td style={styles.td} className="mono">{v.visitedAt?.substring(0, 16).replace('T', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visitors.length === 0 && <div style={styles.empty}>방문자 없음</div>}
        </div>
      </div>
    </div>
  );
}

const styles = {
  pageHeader: { marginBottom: '1.5rem' },
  pageTitle: { fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.3rem' },
  pageDesc: { color: 'var(--text2)', fontSize: '0.85rem' },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' },
  th: { textAlign: 'left', padding: '0.5rem 0.75rem', color: 'var(--text2)', fontFamily: 'var(--mono)', fontSize: '0.65rem', letterSpacing: '0.1em', borderBottom: '1px solid var(--border)' },
  td: { padding: '0.5rem 0.75rem', borderBottom: '1px solid var(--border)', color: 'var(--text)' },
  empty: { textAlign: 'center', color: 'var(--text2)', fontFamily: 'var(--mono)', fontSize: '0.8rem', padding: '1.5rem 0' },
};