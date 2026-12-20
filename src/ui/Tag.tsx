import type { Step } from '../agent/tools';

export const STEP_LABEL: Record<Step['kind'], string> = {
  thinking: 'Plan', sql: 'SQL', python: 'Python', chart: 'Chart', answer: 'Answer', error: 'Problem',
};

const TONE: Record<Step['kind'], string> = {
  thinking: 'text-muted', sql: 'text-sql', python: 'text-py', chart: 'text-chart', answer: 'text-accent', error: 'text-danger',
};
const DOT: Record<Step['kind'], string> = {
  thinking: 'bg-faint', sql: 'bg-sql', python: 'bg-py', chart: 'bg-chart', answer: 'bg-accent', error: 'bg-danger',
};

export function Tag({ kind }: { kind: Step['kind'] }) {
  return <span className={`font-mono text-[11px] font-medium uppercase tracking-wider ${TONE[kind]}`}>{STEP_LABEL[kind]}</span>;
}

export function RailDot({ kind }: { kind: Step['kind'] }) {
  return <span aria-hidden className={`absolute -left-[29px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-paper ${DOT[kind]}`} />;
}
