import { STRINGS } from '../strings';

export function SyntaxReference() {
  const ref = STRINGS.reference;

  return (
    <section
      id="syntax-reference"
      aria-labelledby="syntax-reference-heading"
      className="border-t border-[#D8E0DC] pt-10 dark:border-[#222E35]"
    >
      <div className="mb-6 max-w-2xl">
        <h2
          id="syntax-reference-heading"
          className="font-display text-xl font-semibold tracking-tight text-[#111B21] dark:text-[#E9EDEF]"
        >
          {ref.heading}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#54656F] dark:text-[#8696A0]">
          <strong className="font-semibold text-[#111B21] dark:text-[#E9EDEF]">
            {ref.sameLineRuleTitle}:
          </strong>{' '}
          {ref.sameLineRuleBody}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D8E0DC] text-xs font-medium text-[#54656F] dark:border-[#222E35] dark:text-[#8696A0]">
              <th className="py-3 pr-6 font-medium">{ref.columns.format}</th>
              <th className="py-3 pr-6 font-medium">{ref.columns.markdown}</th>
              <th className="py-3 pr-6 font-medium">{ref.columns.whatsapp}</th>
              <th className="py-3 font-medium">{ref.columns.notes}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4EAE7] dark:divide-[#1E2A31]">
            {ref.rows.map((row) => (
              <tr key={row.format}>
                <td className="whitespace-nowrap py-3 pr-6 font-medium text-[#111B21] dark:text-[#E9EDEF]">
                  {row.format}
                </td>
                <td className="whitespace-nowrap py-3 pr-6 font-mono text-xs text-[#3B4A54] dark:text-[#B1C0C9]">
                  {row.markdown}
                </td>
                <td className="whitespace-nowrap py-3 pr-6 font-mono text-xs font-medium text-[#008069] dark:text-[#00A884]">
                  {row.whatsapp}
                </td>
                <td className="py-3 text-xs text-[#54656F] dark:text-[#8696A0]">
                  {row.notes}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
