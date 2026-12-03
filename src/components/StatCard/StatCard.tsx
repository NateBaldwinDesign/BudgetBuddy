import './StatCard.css';

export interface StatCardProps {
  label: string;
  value: string;
  detail?: string;
}

/** One number with a label, like a total. */
export function StatCard({ label, value, detail }: StatCardProps) {
  return (
    <div className="stat-card">
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
      {detail && <span className="stat-card__detail">{detail}</span>}
    </div>
  );
}
