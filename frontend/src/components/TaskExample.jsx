export default function TaskExample({ heading, description }) {
  return (
    <section className="relative isolate flex flex-col overflow-hidden rounded-2xl bg-primary px-6 pt-8 pb-12 text-primary-foreground sm:p-8 sm:pb-14">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute end-5 top-5 h-12 w-16 bg-[radial-gradient(circle,var(--secondary)_1px,transparent_1.5px)] bg-size-[9px_9px] opacity-40" />
        <div className="absolute -end-16 -bottom-30 size-64 rounded-full border border-secondary/55" />
        <div className="absolute -end-13 -bottom-32 size-60 rounded-full border border-secondary/35" />
        <div className="absolute -end-16 -bottom-31 size-52 rounded-full bg-[radial-gradient(circle_at_25%_20%,var(--secondary),var(--brand-accent)_48%,var(--ring)_85%)]" />
        <span className="absolute bottom-3 start-6 text-xl text-secondary/70">✦</span>
      </div>
      <h2 className="max-w-[85%] text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
        {heading}
      </h2>
      <p className="mt-3 max-w-sm text-sm leading-6 text-secondary">{description}</p>

      <div className="mt-6 rounded-xl border border-border border-s-4 border-s-[var(--brand-accent)] bg-card p-4 text-card-foreground shadow-lg sm:p-5">
        <p className="text-xs font-medium text-muted-foreground">Example task</p>
        <h3 className="mt-2 font-semibold">Review the onboarding checklist</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Check each step and flag any instructions that need updating.
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Assigned to</dt>
            <dd className="mt-1 font-medium">Asha Patel</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Due</dt>
            <dd className="mt-1 font-medium">Friday</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
