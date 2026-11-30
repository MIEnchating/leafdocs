"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return <div className="status-page"><h1>页面加载失败</h1><p>请重新加载页面。</p><button type="button" className="button button-primary" onClick={retry}>重新加载</button></div>;
}
