import { useSyncExternalStore } from 'react';
import { LoaderCircle } from 'lucide-react';
import { connection } from '../api';

export default function ConnectionStatus() {
  const waiting = useSyncExternalStore(connection.subscribe, connection.isWaiting);
  if (!waiting) return null;

  return (
    <div role="status" className="connection-status flex items-center gap-3 rounded-xl border border-white/10 bg-surface-container-high px-4 py-3 text-sm shadow-xl">
      <LoaderCircle aria-hidden="true" size={21} className="shrink-0 animate-spin text-primary" />
      <div>
        <p className="font-semibold text-white">Connecting to IntelliCar…</p>
        <p className="text-secondary mt-1">The server may take about a minute to wake up.</p>
      </div>
    </div>
  );
}
