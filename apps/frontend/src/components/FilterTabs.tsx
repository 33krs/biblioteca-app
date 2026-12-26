import { STATUSES, STATUS_LABEL } from '../lib/covers';
import type { ReadingStatus } from '../types';

type Filter = ReadingStatus | 'ALL';

const OPTIONS: [Filter, string][] = [
  ['ALL', 'Todos'],
  ...STATUSES.map((status): [Filter, string] => [status, STATUS_LABEL[status]]),
];

interface Props {
  value: Filter;
  onChange: (v: Filter) => void;
  counts?: Record<Filter, number>;
}

export default function FilterTabs({ value, onChange, counts }: Props) {
  return (
    <div
      role="group"
      aria-label="Filtrar por estado de lectura"
      className="mb-10 flex flex-wrap justify-between gap-x-3 gap-y-1 sm:justify-start sm:gap-x-6"
    >
      {OPTIONS.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`flex min-h-11 items-center gap-1.5 border-b-[3px] font-semibold transition-colors duration-150 ${
            value === key
              ? 'border-cobalt text-ink'
              : 'border-transparent text-soft hover:border-edge hover:text-ink'
          }`}
        >
          <span>{label}</span>
          {counts && <span className="font-normal text-soft">{counts[key]}</span>}
        </button>
      ))}
    </div>
  );
}
