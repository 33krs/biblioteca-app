import { AlertCircle } from 'lucide-react';

interface Props {
  message: string;
  requestId?: string | null;
  onRetry?: (() => void) | null;
  className?: string;
}

export default function ErrorNotice({ message, requestId, onRetry, className = '' }: Props) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-md border border-danger bg-white p-3 text-ink ${className}`}
    >
      <AlertCircle size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-medium">{message}</p>
        {requestId && (
          <p className="mt-0.5 break-all text-sm text-soft">ID de solicitud: {requestId}</p>
        )}
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-text">
            Reintentar
          </button>
        )}
      </div>
    </div>
  );
}
