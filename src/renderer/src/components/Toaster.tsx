/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from 'react';

type ToastTone = 'error' | 'success';
type Toast = { id: string; tone: ToastTone; message: string };

let pushToast: (t: Omit<Toast, 'id'>) => void = () => {};

export function pushError(message: string): void {
  pushToast({ tone: 'error', message });
}

export function pushSuccess(message: string): void {
  pushToast({ tone: 'success', message });
}

export function Toaster(): React.JSX.Element {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, ...t }]);
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4000);
    };
    return () => {
      pushToast = () => {};
    };
  }, []);
  return (
    <div
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 200,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`status-banner status-banner--${t.tone === 'error' ? 'red' : 'green'}`}
          style={{ minWidth: 320, maxWidth: 480 }}
        >
          <div className="status-banner__body">
            <div className="status-banner__title">{t.tone === 'error' ? '出错了' : '成功'}</div>
            <div className="status-banner__desc">{t.message}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
