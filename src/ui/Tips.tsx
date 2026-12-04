import { copy } from '../copy/en';

export function Tips() {
  return (
    <section className="card tips" aria-label="Tips">
      <ul>
        {copy.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}
