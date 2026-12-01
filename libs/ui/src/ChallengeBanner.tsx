export function ChallengeBanner(props: { title: string; message: string; readme?: string }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Challenge not implemented yet</p>
      <h2 className="mt-1 text-lg font-semibold text-amber-950">{props.title}</h2>
      <p className="mt-2 font-mono text-sm text-amber-900">{props.message}</p>
      {props.readme && (
        <p className="mt-3 text-sm text-amber-800">
          Instructions: <code className="rounded bg-amber-100 px-1.5 py-0.5">{props.readme}</code>
        </p>
      )}
    </div>
  );
}
