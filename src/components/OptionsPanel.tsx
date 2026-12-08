import type { ConvertOptions, Direction } from '../core/options';
import { STRINGS } from '../strings';

interface OptionsPanelProps {
  options: ConvertOptions;
  direction: Direction;
  onChange: <K extends keyof ConvertOptions>(key: K, value: ConvertOptions[K]) => void;
}

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-medium text-[#54656F] dark:text-[#8696A0]"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="min-h-10 w-full rounded-lg border border-[#D8E0DC] bg-white px-3 py-2 text-sm text-[#111B21] transition-colors hover:border-[#B6C5BE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:bg-[#111B21] dark:text-[#E9EDEF] dark:hover:border-[#3D505C] dark:focus-visible:outline-[#00A884]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function OptionsPanel({ options, direction, onChange }: OptionsPanelProps) {
  const s = STRINGS.options;

  return (
    <section
      id="conversion-options-panel"
      aria-label={s.heading}
      className="border-b border-[#E1E7E4] bg-[#F9FBFA] px-5 py-5 dark:border-[#222E35] dark:bg-[#141D24]"
    >
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">
          {s.heading}
        </h2>
        <p className="max-w-xl text-xs text-[#54656F] dark:text-[#8696A0]">
          {direction === 'md-to-wa' ? s.subtitle : s.waToMdNote}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SelectField
          id="opt-headings"
          label={s.headings.label}
          value={options.headings}
          onChange={(val) => onChange('headings', val)}
          options={[
            { value: 'bold', label: s.headings.bold },
            { value: 'bold-uppercase', label: s.headings.boldUppercase },
            { value: 'plain', label: s.headings.plain },
          ]}
        />

        <SelectField
          id="opt-links"
          label={s.links.label}
          value={options.links}
          onChange={(val) => onChange('links', val)}
          options={[
            { value: 'text-and-url', label: s.links.textAndUrl },
            { value: 'url-only', label: s.links.urlOnly },
            { value: 'text-only', label: s.links.textOnly },
          ]}
        />

        <SelectField
          id="opt-images"
          label={s.images.label}
          value={options.images}
          onChange={(val) => onChange('images', val)}
          options={[
            { value: 'alt-and-url', label: s.images.altAndUrl },
            { value: 'drop', label: s.images.drop },
          ]}
        />

        <SelectField
          id="opt-tables"
          label={s.tables.label}
          value={options.tables}
          onChange={(val) => onChange('tables', val)}
          options={[
            { value: 'monospace', label: s.tables.monospace },
            { value: 'list', label: s.tables.list },
            { value: 'drop', label: s.tables.drop },
          ]}
        />

        <SelectField
          id="opt-hr"
          label={s.horizontalRule.label}
          value={options.horizontalRule}
          onChange={(val) => onChange('horizontalRule', val)}
          options={[
            { value: 'line', label: s.horizontalRule.line },
            { value: 'drop', label: s.horizontalRule.drop },
          ]}
        />

        <SelectField
          id="opt-bullet"
          label={s.bulletMarker.label}
          value={options.bulletMarker}
          onChange={(val) => onChange('bulletMarker', val)}
          options={[
            { value: '-', label: s.bulletMarker.dash },
            { value: '*', label: s.bulletMarker.asterisk },
          ]}
        />
      </div>

      <div className="mt-5 border-t border-[#E1E7E4] pt-4 dark:border-[#222E35]">
        <label
          htmlFor="opt-protect-markers"
          className="flex cursor-pointer items-start gap-3"
        >
          <input
            id="opt-protect-markers"
            type="checkbox"
            checked={options.protectLiteralMarkers}
            onChange={(e) => onChange('protectLiteralMarkers', e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#B6C5BE] accent-[#008069] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#3D505C] dark:accent-[#00A884] dark:focus-visible:outline-[#00A884]"
          />
          <span className="flex max-w-2xl flex-col gap-0.5">
            <span className="text-sm font-medium text-[#111B21] dark:text-[#E9EDEF]">
              {s.protectLiteralMarkers.label}
            </span>
            <span className="text-xs leading-relaxed text-[#54656F] dark:text-[#8696A0]">
              {s.protectLiteralMarkers.description}
            </span>
          </span>
        </label>
      </div>
    </section>
  );
}
