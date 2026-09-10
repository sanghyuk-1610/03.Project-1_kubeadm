import React from 'react';

/**
 * 백엔드가 실제 API 대신 Mock 데이터를 반환했을 때 표시하는 배지.
 *
 * 백엔드는 K8s / Jenkins / ArgoCD 연동에 실패하면 Mock으로 폴백하는데,
 * 표시가 없으면 화면만 보고는 실제 데이터인지 구분할 수 없다.
 * 응답에 mock=true 가 있을 때만 렌더링된다.
 *
 * data : 단일 객체 또는 배열 (배열이면 첫 항목의 mock 값을 본다)
 */
export function isMock(data) {
  if (!data) return false;
  if (Array.isArray(data)) return data.length > 0 && data[0]?.mock === true;
  return data.mock === true;
}

export default function MockBadge({ data, title }) {
  if (!isMock(data)) return null;
  return (
    <span
      className="badge badge-warning"
      title={title || '실제 API 연동 실패 — Mock 데이터를 표시 중입니다'}
      style={{ marginLeft: '.4rem', letterSpacing: '.06em' }}
    >
      MOCK
    </span>
  );
}
