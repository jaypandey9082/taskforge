export function StatCard({
  label,
  tone = "neutral",
  value,
}: {
  label: string;
  tone?: "neutral" | "green" | "purple" | "warning";
  value: string;
}) {
  const classes =
    tone === "green"
      ? "border-success/35 bg-success/10"
      : tone === "purple"
        ? "border-accent/35 bg-accentSoft"
        : tone === "warning"
          ? "border-warning/35 bg-warning/10"
          : "border-borderSubtle bg-surface";

  return (
    <div className={`rounded-md border px-4 py-3 ${classes}`}>
      <p className="text-xs font-medium uppercase text-textMuted">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold text-textPrimary">{value}</p>
    </div>
  );
}
