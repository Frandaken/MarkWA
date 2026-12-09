import {
  ArrowLeftRight,
  FileText,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import {
  type ChangeEvent,
  type DragEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { EditorPanes } from './components/EditorPanes';
import { ImportFormatModal } from './components/ImportFormatModal';
import { OptionsPanel } from './components/OptionsPanel';
import { SyntaxReference } from './components/SyntaxReference';
import { WaPreview } from './components/WaPreview';
import { WarningsList } from './components/WarningsList';
import {
  type ConvertOptions,
  DEFAULT_OPTIONS,
  type Direction,
} from './core/options';
import { useConversion } from './hooks/useConversion';
import { copyText } from './lib/clipboard';
import { classifyImportFile, MAX_IMPORT_BYTES } from './lib/fileImport';
import {
  clearSavedState,
  loadState,
  loadThemePreference,
  saveState,
  saveThemePreference,
  type ThemePreference,
} from './lib/storage';
import { STRINGS } from './strings';

interface InitialState {
  direction: Direction;
  input: string;
  options: ConvertOptions;
}

function getInitialState(): InitialState {
  const saved = loadState();
  if (saved) {
    return {
      direction: saved.direction,
      input: saved.input,
      options: saved.options,
    };
  }
  return {
    direction: 'md-to-wa',
    input: STRINGS.samples.md,
    options: { ...DEFAULT_OPTIONS },
  };
}

export default function App() {
  const [initial] = useState<InitialState>(getInitialState);
  const [direction, setDirection] = useState<Direction>(initial.direction);
  const [input, setInput] = useState<string>(initial.input);
  const [options, setOptions] = useState<ConvertOptions>(initial.options);
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [themePref, setThemePref] = useState<ThemePreference>(loadThemePreference);
  const [pendingTxtImport, setPendingTxtImport] = useState<{
    fileName: string;
    content: string;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const outputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const { result, previewDoc } = useConversion({ input, direction, options });

  // Sync light/dark theme with system preference or explicit override
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        themePref === 'dark' || (themePref === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [themePref]);

  // Debounced persistence to localStorage (300 ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveState({
        v: 1,
        direction,
        input,
        options,
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [direction, input, options]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleOptionChange = useCallback(
    <K extends keyof ConvertOptions>(key: K, value: ConvertOptions[K]) => {
      setOptions((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleSwap = useCallback(() => {
    const nextDirection: Direction = direction === 'md-to-wa' ? 'wa-to-md' : 'md-to-wa';
    setInput(result.output);
    setDirection(nextDirection);
    setCopyStatus('idle');
  }, [direction, result.output]);

  const handleClear = useCallback(() => {
    setInput('');
    setCopyStatus('idle');
  }, []);

  const handleLoadSample = useCallback(() => {
    setInput(direction === 'md-to-wa' ? STRINGS.samples.md : STRINGS.samples.wa);
    setCopyStatus('idle');
  }, [direction]);

  const handleCopy = useCallback(async () => {
    if (!result.output) return;
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    const status = await copyText(result.output);
    if (status === 'copied') {
      setCopyStatus('copied');
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
      }, 2000);
    } else {
      setCopyStatus('fallback');
      if (outputRef.current) {
        outputRef.current.focus();
        outputRef.current.select();
      }
    }
  }, [result.output]);

  const handleResetAll = useCallback(() => {
    clearSavedState();
    setDirection('md-to-wa');
    setInput('');
    setOptions({ ...DEFAULT_OPTIONS });
    setOptionsOpen(false);
    setCopyStatus('idle');
  }, []);

  const handleThemeChange = useCallback((next: ThemePreference) => {
    setThemePref(next);
    saveThemePreference(next);
  }, []);

  const processImportedFile = useCallback(async (file: File) => {
    const kind = classifyImportFile(file.name);
    if (kind === 'unsupported') {
      setImportError(STRINGS.importFile.unsupportedError);
      return;
    }

    if (file.size > MAX_IMPORT_BYTES) {
      setImportError(STRINGS.importFile.tooLargeError);
      return;
    }

    try {
      const content = await file.text();
      setImportError(null);

      if (kind === 'markdown') {
        setDirection('md-to-wa');
        setInput(content);
        setCopyStatus('idle');
      } else {
        setPendingTxtImport({ fileName: file.name, content });
      }
    } catch {
      setImportError(STRINGS.importFile.readError);
    }
  }, []);

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) {
        void processImportedFile(file);
      }
    },
    [processImportedFile]
  );

  const handleDragOver = useCallback((event: DragEvent<HTMLElement>) => {
    if (event.dataTransfer.types.includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      setIsDraggingFile(true);
    }
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDraggingFile(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsDraggingFile(false);
      const file = event.dataTransfer.files?.[0];
      if (file) {
        void processImportedFile(file);
      }
    },
    [processImportedFile]
  );

  const handleTxtFormatSelect = useCallback(
    (selectedDirection: Direction) => {
      if (!pendingTxtImport) return;
      setDirection(selectedDirection);
      setInput(pendingTxtImport.content);
      setCopyStatus('idle');
      setPendingTxtImport(null);
    },
    [pendingTxtImport]
  );

  const handleTxtFormatCancel = useCallback(() => {
    setPendingTxtImport(null);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F7] text-[#111B21] dark:bg-[#111B21] dark:text-[#E9EDEF]">
      {/* Quiet, single-row masthead — no duplicate primary CTA */}
      <header className="border-b border-[#E1E7E4] bg-[#F6F8F7] dark:border-[#222E35] dark:bg-[#111B21]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
          <a
            href="#converter"
            className="font-display shrink-0 whitespace-nowrap text-xl font-bold tracking-tight text-[#111B21] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#008069] dark:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
          >
            {STRINGS.brand}
          </a>

          <nav
            aria-label="Page sections"
            className="flex items-center gap-6 text-sm font-medium text-[#54656F] dark:text-[#8696A0]"
          >
            <a
              href="#preview"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#111B21] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#008069] dark:hover:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
            >
              {STRINGS.nav.preview}
            </a>
            <a
              href="#syntax-reference"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#111B21] hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#008069] dark:hover:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
            >
              {STRINGS.nav.reference}
            </a>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="converter"
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10"
      >
        {/* Left-aligned editorial intro */}
        <section className="max-w-2xl">
          <h1 className="font-display text-balance text-2xl font-bold tracking-[-0.025em] text-[#111B21] sm:text-3xl dark:text-[#E9EDEF]">
            {STRINGS.hero.headline}
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#54656F] dark:text-[#8696A0]">
            {STRINGS.hero.subline}
          </p>
        </section>

        {/* Unified Translation Workbench Sheet */}
        <section
          aria-label="Text converter"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`overflow-hidden rounded-2xl border bg-white transition-colors dark:bg-[#182229] ${
            isDraggingFile
              ? 'border-dashed border-[#008069] ring-2 ring-[#008069]/20 dark:border-[#00A884] dark:ring-[#00A884]/25'
              : 'border-[#D8E0DC] dark:border-[#222E35]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label={STRINGS.importFile.button}
          />
          {/* Integrated Control Bar */}
          <div className="flex flex-col gap-3 border-b border-[#E1E7E4] bg-[#F9FBFA] px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between dark:border-[#222E35] dark:bg-[#141D24]">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label={STRINGS.direction.label}
                className="inline-flex items-center rounded-lg border border-[#D8E0DC] bg-[#EEF2F0] p-0.5 dark:border-[#2A3942] dark:bg-[#111B21]"
              >
                <button
                  type="button"
                  aria-pressed={direction === 'md-to-wa'}
                  onClick={() => {
                    setDirection('md-to-wa');
                    setCopyStatus('idle');
                  }}
                  className={`min-h-9 shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:focus-visible:outline-[#00A884] ${
                    direction === 'md-to-wa'
                      ? 'bg-white text-[#111B21] shadow-xs dark:bg-[#202C33] dark:text-[#E9EDEF]'
                      : 'text-[#54656F] hover:text-[#111B21] dark:text-[#8696A0] dark:hover:text-[#E9EDEF]'
                  }`}
                >
                  {STRINGS.direction.mdToWa}
                </button>
                <button
                  type="button"
                  aria-pressed={direction === 'wa-to-md'}
                  onClick={() => {
                    setDirection('wa-to-md');
                    setCopyStatus('idle');
                  }}
                  className={`min-h-9 shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:focus-visible:outline-[#00A884] ${
                    direction === 'wa-to-md'
                      ? 'bg-white text-[#111B21] shadow-xs dark:bg-[#202C33] dark:text-[#E9EDEF]'
                      : 'text-[#54656F] hover:text-[#111B21] dark:text-[#8696A0] dark:hover:text-[#E9EDEF]'
                  }`}
                >
                  {STRINGS.direction.waToMd}
                </button>
              </div>

              <button
                type="button"
                onClick={handleSwap}
                title={STRINGS.direction.swapTitle}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8E0DC] bg-white px-3.5 py-2 text-xs font-medium text-[#111B21] transition-colors hover:border-[#B6C5BE] hover:bg-[#F6F8F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:bg-[#182229] dark:text-[#E9EDEF] dark:hover:border-[#3D505C] dark:hover:bg-[#202C33] dark:focus-visible:outline-[#00A884]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{STRINGS.direction.swap}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={STRINGS.importFile.buttonTitle}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8E0DC] bg-white px-3.5 py-2 text-xs font-medium text-[#111B21] transition-colors hover:border-[#B6C5BE] hover:bg-[#F6F8F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:bg-[#182229] dark:text-[#E9EDEF] dark:hover:border-[#3D505C] dark:hover:bg-[#202C33] dark:focus-visible:outline-[#00A884]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{STRINGS.importFile.button}</span>
              </button>

              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8E0DC] bg-white px-3.5 py-2 text-xs font-medium text-[#111B21] transition-colors hover:border-[#B6C5BE] hover:bg-[#F6F8F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:bg-[#182229] dark:text-[#E9EDEF] dark:hover:border-[#3D505C] dark:hover:bg-[#202C33] dark:focus-visible:outline-[#00A884]"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{STRINGS.editor.loadSample}</span>
              </button>

              <button
                type="button"
                aria-expanded={optionsOpen}
                aria-controls="conversion-options-panel"
                onClick={() => setOptionsOpen((prev) => !prev)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:focus-visible:outline-[#00A884] ${
                  optionsOpen
                    ? 'border-[#008069] bg-[#008069]/10 text-[#005C4B] dark:border-[#00A884] dark:bg-[#00A884]/15 dark:text-[#6EE7B7]'
                    : 'border-[#D8E0DC] bg-white text-[#111B21] hover:border-[#B6C5BE] hover:bg-[#F6F8F7] dark:border-[#2A3942] dark:bg-[#182229] dark:text-[#E9EDEF] dark:hover:border-[#3D505C] dark:hover:bg-[#202C33]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{STRINGS.options.toggle}</span>
              </button>
            </div>
          </div>

          {/* Inline File Import Error Banner */}
          {importError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 border-b border-[#E1E7E4] bg-[#FEF2F2] px-5 py-2.5 text-xs text-[#991B1B] dark:border-[#222E35] dark:bg-[#2B1416] dark:text-[#FCA5A5]"
            >
              <span>{importError}</span>
              <button
                type="button"
                onClick={() => setImportError(null)}
                aria-label={STRINGS.importFile.dismissError}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#991B1B] transition-colors hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:text-[#FCA5A5] dark:hover:bg-[#3F1D20]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Collapsible Options Tray */}
          {optionsOpen && (
            <OptionsPanel
              options={options}
              direction={direction}
              onChange={handleOptionChange}
            />
          )}

          {/* Split Editor Sheet */}
          <EditorPanes
            direction={direction}
            input={input}
            output={result.output}
            copyStatus={copyStatus}
            outputRef={outputRef}
            onInputChange={(val) => {
              setInput(val);
              if (copyStatus !== 'idle') setCopyStatus('idle');
            }}
            onClear={handleClear}
            onCopy={handleCopy}
          />

          {/* Non-blocking Conversion Notices (aria-live="polite") */}
          <WarningsList warnings={result.warnings} />
        </section>

        {/* Live WhatsApp Message Bubble Preview */}
        <WaPreview
          doc={previewDoc}
          direction={direction}
          onLoadSample={handleLoadSample}
        />

        {/* Open Editorial Syntax Guide */}
        <SyntaxReference />
      </main>

      {/* Quiet Unboxed Footer */}
      <footer className="mt-10 border-t border-[#D8E0DC] dark:border-[#222E35]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-7 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p className="max-w-xl text-xs leading-relaxed text-[#54656F] dark:text-[#8696A0]">
            {STRINGS.footer.privacy}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label={STRINGS.footer.themeLabel}
              className="inline-flex items-center rounded-lg border border-[#D8E0DC] bg-[#EEF2F0] p-0.5 dark:border-[#2A3942] dark:bg-[#182229]"
            >
              {(
                [
                  { id: 'system', label: STRINGS.footer.themeSystem },
                  { id: 'light', label: STRINGS.footer.themeLight },
                  { id: 'dark', label: STRINGS.footer.themeDark },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={themePref === item.id}
                  onClick={() => handleThemeChange(item.id)}
                  className={`min-h-8 shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:focus-visible:outline-[#00A884] ${
                    themePref === item.id
                      ? 'bg-white text-[#111B21] shadow-xs dark:bg-[#202C33] dark:text-[#E9EDEF]'
                      : 'text-[#54656F] hover:text-[#111B21] dark:text-[#8696A0] dark:hover:text-[#E9EDEF]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D8E0DC] px-3 py-1.5 text-xs font-medium text-[#54656F] transition-colors hover:border-[#B6C5BE] hover:bg-white hover:text-[#111B21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008069] dark:border-[#2A3942] dark:text-[#8696A0] dark:hover:border-[#3D505C] dark:hover:bg-[#182229] dark:hover:text-[#E9EDEF] dark:focus-visible:outline-[#00A884]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{STRINGS.footer.resetAll}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Prompt when importing a .txt file */}
      {pendingTxtImport && (
        <ImportFormatModal
          fileName={pendingTxtImport.fileName}
          content={pendingTxtImport.content}
          onSelect={handleTxtFormatSelect}
          onCancel={handleTxtFormatCancel}
        />
      )}
    </div>
  );
}
