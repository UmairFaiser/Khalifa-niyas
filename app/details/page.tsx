"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { toast } from "sonner";
import { StudentTestimonialDialog } from "@/components/students/student-testimonial-dialog";
import { createGenie, type Rect } from "@/lib/genie";
import { createClient } from "@/lib/supabase/client";

type StudentDetails = {
  id: string;
  index_number: string;
  name: string;
  phone_number: string;
  school: string | null;
  batch: number;
};

type FormErrors = {
  indexNumber?: string;
  name?: string;
  phoneNumber?: string;
  school?: string;
};

type Step = "lookup" | "form" | "submitting" | "success";

const label = "block text-sm font-medium text-gray-1200 mb-1.5";

const inputBase =
  "w-full px-5 py-3 rounded-full bg-gray-100 text-gray-1200 text-base min-h-[48px] " +
  "placeholder:text-gray-900 placeholder:tracking-wide focus:outline-none " +
  "transition-shadow duration-200 disabled:opacity-60 " +
  "[box-shadow:var(--shadow-border)] " +
  "focus:[box-shadow:0_0_0_2px_var(--color-focus-ring),0_0_0_1px_var(--color-gray-800)]";

const inputError =
  "[box-shadow:0_0_0_1px_var(--color-gray-800)] " +
  "focus:[box-shadow:0_0_0_2px_var(--color-focus-ring),0_0_0_1px_var(--color-gray-800)]";

const buttonBase =
  "w-full min-h-[48px] py-3 rounded-full font-medium cursor-pointer " +
  "flex items-center justify-center " +
  "transition-[transform,background-color,box-shadow] duration-150 " +
  "active:scale-[0.96] disabled:active:scale-100 disabled:cursor-not-allowed " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-1200/30 focus-visible:ring-offset-2";

const fieldError = "mt-1.5 text-sm text-gray-1100 leading-snug";

// Turn Supabase/PostgREST/network failures into something the student can act on.
function describeError(err: unknown, fallback: string): string {
  const raw =
    typeof err === "string"
      ? err
      : err && typeof err === "object" && "message" in err
        ? String((err as { message?: unknown }).message ?? "")
        : "";
  const message = raw.trim();
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code?: unknown }).code ?? "")
      : "";

  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
    return "Could not reach the server. Check your connection and try again.";
  }
  if (code === "23505") return "That index number is already in use.";
  if (code === "42501") return "You do not have permission to change this record.";
  if (message && message !== "{}" && message !== "null") return message;

  return fallback;
}

/* ─────────────────────────── SQL window (read-only) ─────────────────────────── */

type Field = "index" | "name" | "phone" | "school";
type Kind = "kw" | "col" | "tbl" | "str" | "num" | "cmt" | "punc";
type Token = [Kind, string];
type Line = { tokens: Token[]; field?: Field };

const tokenStyle: Record<Kind, string> = {
  kw: "text-syntax-keyword font-medium",
  col: "text-syntax-column",
  tbl: "text-syntax-table",
  str: "text-syntax-string bg-gray-300 rounded px-1",
  num: "text-syntax-number",
  cmt: "text-gray-900 italic",
  punc: "text-gray-1000",
};

const TABLE = "public.students-2027";
const q = (v: string) => `'${v.replace(/'/g, "''")}'`;
const cleanPhoneValue = (v: string) => v.replace(/\s|-/g, "");
const ln = (tokens: Token[], field?: Field): Line => ({ tokens, field });

function buildSql(
  step: Step,
  index: string,
  name: string,
  phone: string,
  school: string,
): Line[] {
  const db = ln([["cmt", "-- database: khalifa-niyas-ict"]]);

  if (step === "lookup" || (step === "submitting" && !name)) {
    return [
      db,
      ln([["kw", "SELECT"]]),
      ln([
        ["punc", "  "],
        ["col", "index_number"],
        ["punc", ","],
      ]),
      ln([
        ["punc", "  "],
        ["col", "name"],
        ["punc", ","],
      ]),
      ln([
        ["punc", "  "],
        ["col", "phone_number"],
        ["punc", ","],
      ]),
      ln([
        ["punc", "  "],
        ["col", "school"],
      ]),
      ln([
        ["kw", "FROM "],
        ["tbl", TABLE],
      ]),
      ln(
        [
          ["kw", "WHERE "],
          ["col", "index_number "],
          ["punc", "= "],
          ["str", q(index.trim().toUpperCase())],
        ],
        "index",
      ),
      ln([
        ["kw", "LIMIT "],
        ["num", "1"],
        ["punc", ";"],
      ]),
    ];
  }

  return [
    db,
    ln([
      ["kw", "UPDATE "],
      ["tbl", TABLE],
    ]),
    ln([["kw", "SET"]]),
    ln(
      [
        ["punc", "  "],
        ["col", "name "],
        ["punc", "= "],
        ["str", q(name.trim())],
        ["punc", ","],
      ],
      "name",
    ),
    ln(
      [
        ["punc", "  "],
        ["col", "phone_number "],
        ["punc", "= "],
        ["str", q(cleanPhoneValue(phone))],
        ["punc", ","],
      ],
      "phone",
    ),
    ln(
      [
        ["punc", "  "],
        ["col", "school "],
        ["punc", "= "],
        ["str", q(school.trim())],
      ],
      "school",
    ),
    ln(
      [
        ["kw", "WHERE "],
        ["col", "index_number "],
        ["punc", "= "],
        ["str", q(index.trim())],
      ],
      "index",
    ),
    ln([
      ["kw", "RETURNING "],
      ["punc", "*;"],
    ]),
  ];
}

const light =
  "relative grid size-3 place-items-center rounded-full border " +
  "before:absolute before:-inset-1.5 transition-[filter] duration-100 active:brightness-90 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-1200/30 focus-visible:ring-offset-1";

const glyph =
  "size-2 opacity-0 transition-opacity duration-100 group-hover:opacity-100";

// The real macOS colours. Red and yellow both send the window to the Dock.
function TrafficLights({ onMinimise }: { onMinimise: () => void }) {
  return (
    <div className="group flex select-none items-center gap-3">
      <button
        type="button"
        onClick={onMinimise}
        aria-label="Close query window"
        className={`${light} cursor-pointer border-[#e0443e] bg-[#ff5f57] text-[#4c0002]`}
      >
        <svg
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          aria-hidden="true"
          className={glyph}
        >
          <path d="M3.5 3.5l5 5M8.5 3.5l-5 5" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onMinimise}
        aria-label="Minimise query window"
        className={`${light} cursor-pointer border-[#dea123] bg-[#febc2e] text-[#985600]`}
      >
        <svg
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          aria-hidden="true"
          className={glyph}
        >
          <path d="M3 6h6" />
        </svg>
      </button>
      <span
        aria-hidden="true"
        className={`${light} border-[#1aab29] bg-[#28c840] text-[#006500]`}
      >
        <svg
          viewBox="0 0 12 12"
          fill="currentColor"
          aria-hidden="true"
          className={glyph}
        >
          <path d="M3.2 3.2h4l-4 4zM8.8 8.8h-4l4-4z" />
        </svg>
      </span>
    </div>
  );
}

// What RETURNING * sends back, in the shape psql prints with \x.
function QueryResult({ row }: { row: StudentDetails }) {
  const fields: [string, string][] = [
    ["id", row.id],
    ["index_number", row.index_number],
    ["name", row.name],
    ["phone_number", row.phone_number],
    ["school", row.school ?? "NULL"],
  ];

  return (
    <div
      aria-hidden="true"
      className="shrink-0 border-t border-border-overlay bg-gray-100 px-5 py-3 font-mono text-xs leading-5 motion-safe:animate-[fadeInUp_0.35s_cubic-bezier(0.2,0,0,1)_both]"
    >
      <div className="flex items-center justify-between">
        <span className="select-none text-gray-900">-[ RECORD 1 ]</span>
        <span className="rounded bg-gray-300 px-1.5 font-medium text-syntax-string">
          UPDATE 1
        </span>
      </div>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-2">
        {fields.map(([key, value]) => (
          <Fragment key={key}>
            <dt className="text-syntax-column">{key}</dt>
            <dd className="break-all text-gray-1200">
              <span className="text-gray-900">| </span>
              {value}
            </dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

function SqlWindow({
  lines,
  active,
  result,
  onMinimise,
}: {
  lines: Line[];
  active: Field | null;
  result: StudentDetails | null;
  onMinimise: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const activeIdx = active ? lines.findIndex((l) => l.field === active) : -1;
  const cursorIdx = activeIdx >= 0 ? activeIdx : lines.length - 1;
  const filler = Math.max(0, 28 - lines.length);

  // On a short screen the editor shrinks to make room for the result, so keep
  // the cursor line in view.
  useEffect(() => {
    const box = scroller.current;
    const row = box?.querySelector<HTMLElement>("[data-cursor]");
    if (!box || !row) return;
    const top = row.offsetTop - 20;
    const bottom = row.offsetTop + row.offsetHeight + 20;
    if (top < box.scrollTop) box.scrollTop = Math.max(top, 0);
    else if (bottom > box.scrollTop + box.clientHeight)
      box.scrollTop = bottom - box.clientHeight;
  }, [active, result, lines.length]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-xl bg-preview-bg after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:[box-shadow:inset_var(--shadow-border)]">
      {/* title bar */}
      <div className="flex items-center gap-1.5 border-b border-border-overlay bg-gray-200 px-5 py-3">
        <TrafficLights onMinimise={onMinimise} />
        <span
          className="ml-4 select-none rounded-md bg-preview-bg px-2.5 py-1 font-mono text-xs text-gray-1200"
          style={{ boxShadow: "var(--shadow-border)" }}
        >
          students-2027.sql
        </span>
      </div>

      {/* editor: fades at its edges and scrolls only when the screen is too short */}
      <div
        ref={scroller}
        aria-hidden="true"
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain font-mono text-[13px] leading-7 [mask-image:linear-gradient(to_bottom,transparent,#000_20px,#000_calc(100%-20px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="shrink-0 pt-5">
          {lines.map((line, i) => {
            const isActive = activeIdx === i;
            const dim = activeIdx >= 0 && !isActive;
            return (
              <div
                key={i}
                data-cursor={i === cursorIdx ? "" : undefined}
                className={`relative flex gap-5 px-5 transition-[background-color,opacity] duration-200 ${
                  isActive ? "bg-gray-200" : ""
                } ${dim ? "opacity-40" : ""}`}
              >
                {isActive && (
                  <span className="absolute inset-y-0 left-0 w-0.5 bg-gray-1200" />
                )}
                <span className="w-5 shrink-0 select-none text-right tabular-nums text-gray-800">
                  {i + 1}
                </span>
                <code className="whitespace-pre-wrap break-all">
                  {line.tokens.map(([kind, text], j) => (
                    <span key={j} className={tokenStyle[kind]}>
                      {text}
                    </span>
                  ))}
                  {i === cursorIdx && (
                    <span className="ml-1 inline-block h-4 w-0.5 translate-y-0.5 bg-gray-1200 motion-safe:animate-pulse" />
                  )}
                </code>
              </div>
            );
          })}
        </div>

        {/* empty line numbers fill whatever room is left, and never add scroll */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {Array.from({ length: filler }).map((_, i) => (
            <div key={`f${i}`} className="flex gap-5 px-5">
              <span className="w-5 shrink-0 select-none text-right tabular-nums text-gray-600">
                {lines.length + i + 1}
              </span>
            </div>
          ))}
        </div>
        <div className="h-4 shrink-0" />
      </div>

      {result && <QueryResult row={result} />}

      {/* status bar */}
      <div
        aria-hidden="true"
        className="flex shrink-0 items-center justify-between border-t border-border-overlay bg-gray-200 px-5 py-2.5 font-mono text-[11px] text-gray-1000"
      >
        <div className="flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-gray-1100 motion-safe:animate-pulse" />
          <span>khalifa-niyas-ict</span>
        </div>
        <div className="flex items-center gap-4">
          <span>read-only</span>
          <span>PostgreSQL</span>
          <span className="tabular-nums">Ln {cursorIdx + 1}</span>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────── Genie + Dock ─────────────────────────────── */

// How far the Dock sits below its resting place while it is hidden.
const DOCK_LIFT = 28;
const DOCK_EASE = [0.23, 1, 0.32, 1] as const;

// The easter egg hint shows once, a few seconds in, and never again after it
// has been seen, ignored for a while, or the window has been minimised.
const HINT_KEY = "sql-window-hint-seen";
const HINT_DELAY = 3000;
const HINT_TIME = 10000;

function useGenieWindow() {
  const windowRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLButtonElement>(null);
  const genie = useRef<ReturnType<typeof createGenie> | null>(null);
  const hintSeen = useRef(false);
  const [closed, setClosed] = useState(false);
  const [dockShown, setDockShown] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const instance = createGenie({
      source: () => windowRef.current,
      // Where the icon will rest, even while the Dock is still sliding up.
      icon: (): Rect | null => {
        const icon = iconRef.current;
        const dock = dockRef.current;
        if (!icon || !dock) return null;
        const box = icon.getBoundingClientRect();
        const lift = new DOMMatrixReadOnly(getComputedStyle(dock).transform).m42;
        return { x: box.left, y: box.top - lift, width: box.width, height: box.height };
      },
      reduced: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    genie.current = instance;
    return () => {
      instance.dispose();
      genie.current = null;
    };
  }, []);

  useEffect(() => {
    if (dockShown) iconRef.current?.focus({ preventScroll: true });
  }, [dockShown]);

  const endHint = useCallback(() => {
    hintSeen.current = true;
    setHint(false);
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {}
  }, []);

  useEffect(() => {
    try {
      hintSeen.current = localStorage.getItem(HINT_KEY) === "1";
    } catch {}
    if (hintSeen.current) return;

    let hide: ReturnType<typeof setTimeout> | undefined;
    const show = setTimeout(() => {
      if (hintSeen.current) return;
      setHint(true);
      hide = setTimeout(endHint, HINT_TIME);
    }, HINT_DELAY);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [endHint]);

  const minimise = useCallback(() => {
    // The copies are measured first, while the Dock is still down.
    genie.current?.play(1);
    setClosed(true);
    setDockShown(true);
    endHint();
  }, [endHint]);

  const restore = useCallback(() => {
    setClosed(false);
    genie.current?.play(0, () => {
      setDockShown(false);
      windowRef.current
        ?.querySelector<HTMLElement>("button")
        ?.focus({ preventScroll: true });
    });
  }, []);

  return { windowRef, dockRef, iconRef, closed, dockShown, hint, minimise, restore };
}

type GenieWindow = ReturnType<typeof useGenieWindow>;

function Dock({ genie }: { genie: GenieWindow }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-50 hidden justify-center lg:flex">
      <MotionConfig reducedMotion="user">
        <motion.div
          ref={genie.dockRef}
          initial={false}
          animate={genie.dockShown ? "show" : "hide"}
          variants={{
            hide: {
              opacity: 0,
              y: DOCK_LIFT,
              transition: { duration: 0.2, ease: DOCK_EASE },
            },
            show: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.32, ease: DOCK_EASE },
            },
          }}
          inert={!genie.dockShown}
          className={`relative rounded-2xl bg-gray-100/70 p-1.5 pb-2.5 backdrop-blur-xl ${
            genie.dockShown ? "pointer-events-auto" : ""
          }`}
          style={{ boxShadow: "var(--shadow-custom)" }}
        >
          <button
            ref={genie.iconRef}
            type="button"
            onClick={genie.restore}
            aria-label="Restore query window"
            className="grid size-11 cursor-pointer place-items-center rounded-xl bg-preview-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-1200/30 [&:active>svg]:scale-95 [&>svg]:transition-transform [&>svg]:duration-150"
          >
            <svg viewBox="0 0 28 28" aria-hidden="true" className="size-7">
              <rect
                x="3"
                y="5"
                width="22"
                height="18"
                rx="3.5"
                className="fill-gray-200 stroke-gray-800"
                strokeWidth="1"
              />
              <circle cx="7.5" cy="9.5" r="1" fill="#ff5f57" />
              <circle cx="10.5" cy="9.5" r="1" fill="#febc2e" />
              <circle cx="13.5" cy="9.5" r="1" fill="#28c840" />
              <rect x="7" y="13" width="7" height="1.6" rx="0.8" className="fill-syntax-keyword" />
              <rect x="7" y="16.2" width="13" height="1.6" rx="0.8" className="fill-syntax-column" />
              <rect x="7" y="19.4" width="9" height="1.6" rx="0.8" className="fill-syntax-string" />
            </svg>
          </button>
          <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-gray-1100" />
        </motion.div>
      </MotionConfig>
    </div>
  );
}

/* Form on the left, SQL window on the right (large screens only). Minimising
   the window sends it to the Dock and the form glides to the centre. */
function Shell({
  lines,
  active,
  result,
  genie,
  children,
}: {
  lines: Line[];
  active: Field | null;
  result: StudentDetails | null;
  genie: GenieWindow;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh">
      <div
        data-closed={genie.closed}
        className="flex min-h-dvh w-full items-center justify-center px-5 py-8 transition-transform duration-400 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none lg:w-1/2 lg:data-[closed=true]:translate-x-1/2"
      >
        <div className="flex w-full flex-col items-center">{children}</div>
      </div>

      <div className="pointer-events-none fixed inset-y-0 right-0 hidden w-1/2 items-center justify-center px-4 py-12 lg:flex">
        <MotionConfig reducedMotion="user">
          <AnimatePresence>
            {genie.hint && (
              <motion.div
                key="hint"
                aria-hidden="true"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.3, ease: DOCK_EASE }}
                className="absolute left-4 top-4 select-none rounded-full bg-gray-1200 px-3 py-1 text-xs font-medium text-gray-background after:absolute after:left-[22px] after:top-full after:border-x-4 after:border-t-4 after:border-x-transparent after:border-t-gray-1200"
              >
                Psst, try the red button
              </motion.div>
            )}
          </AnimatePresence>
        </MotionConfig>

        <div ref={genie.windowRef} className="pointer-events-auto h-full w-full">
          <SqlWindow
            lines={lines}
            active={active}
            result={result}
            onMinimise={genie.minimise}
          />
        </div>
      </div>

      <Dock genie={genie} />
    </main>
  );
}

/* ───────────────────────────────── Page ───────────────────────────────── */

export default function StudentDetailsPage() {
  const supabase = createClient();
  const indexRef = useRef<HTMLInputElement>(null);
  const genie = useGenieWindow();

  const [step, setStep] = useState<Step>("lookup");
  const [indexNumber, setIndexNumber] = useState("");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [school, setSchool] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [saved, setSaved] = useState<StudentDetails | null>(null);
  const [active, setActive] = useState<Field | null>(null);

  const [testimonialOpen, setTestimonialOpen] = useState(false);

  const isBusy = step === "submitting";

  const lines = buildSql(step, indexNumber, name, phoneNumber, school);

  const focusProps = (field: Field) => ({
    onFocus: () => setActive(field),
    onBlur: () => setActive(null),
  });

  const cleanPhone = (value: string) => value.replace(/\s|-/g, "");
  const validatePhone = (value: string) => /^07\d{8}$/.test(cleanPhone(value));

  // Back to the form with the saved values already filled in
  const handleEdit = () => {
    if (!saved) return;
    setIndexNumber(saved.index_number);
    setName(saved.name ?? "");
    setPhoneNumber(saved.phone_number ?? "");
    setSchool(saved.school ?? "");
    setErrors({});
    setActive(null);
    setStep("form");
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: FormErrors = {};
    const cleanedIndex = indexNumber.trim().toUpperCase();
    if (!cleanedIndex) next.indexNumber = "Enter your index number";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      indexRef.current?.focus();
      return;
    }

    setStep("submitting");

    try {
      // Exact match: `%` and `_` are plain characters here, not wildcards.
      const { data, error } = await supabase
        .from("students")
        .select("id,index_number,name,phone_number,school,batch")
        .eq("index_number", cleanedIndex)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        toast.error(
          "No student found with that index number. Check it and try again — index numbers look like 27FR0001.",
        );
        setStep("lookup");
        indexRef.current?.focus();
        return;
      }

      const row = data as StudentDetails;
      setIndexNumber(row.index_number);
      setName(row.name ?? "");
      setPhoneNumber(row.phone_number ?? "");
      setSchool(row.school ?? "");
      setStep("form");
    } catch (err: unknown) {
      toast.error(
        describeError(
          err,
          "Could not look up your record. Check your connection and try again.",
        ),
      );
      setStep("lookup");
    }
  };

  const validateDetails = () => {
    const next: FormErrors = {};
    if (!name.trim()) next.name = "Enter the full name";
    if (!phoneNumber.trim()) {
      next.phoneNumber = "Enter the phone number";
    } else if (!validatePhone(phoneNumber)) {
      next.phoneNumber = "Enter a valid mobile number, like 0771234567";
    }
    if (!school.trim()) next.school = "Enter the school name";
    else if (school.trim().length < 2)
      next.school = "Enter the full school name";
    setErrors(next);

    const firstInvalid: [keyof FormErrors, string][] = [
      ["name", "#name"],
      ["phoneNumber", "#phoneNumber"],
      ["school", "#school"],
    ];
    const target = firstInvalid.find(([key]) => next[key]);
    if (target) document.querySelector<HTMLElement>(target[1])?.focus();

    return Object.keys(next).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateDetails()) return;

    setStep("submitting");

    try {
      const { error } = await supabase.rpc("update_student_details", {
        p_index: indexNumber.trim(),
        p_name: name.trim(),
        p_phone: cleanPhone(phoneNumber),
        p_school: school.trim(),
      });

      if (error) throw error;

      // Fetch the canonical row so the UUID is always available for the FK.
      const { data: studentRow, error: studentError } = await supabase
        .from("students")
          .select("id,index_number,name,phone_number,school,batch")
          .eq("index_number", indexNumber.trim())
        .single();

      if (studentError) throw studentError;
      if (!studentRow?.id) {
        throw new Error("Your record was updated, but its student ID could not be loaded.");
      }

      setSaved(studentRow as StudentDetails);
      setStep("success");
    } catch (err: unknown) {
      toast.error(describeError(err, "Could not save your details. Try again."));
      setStep("form");
    }
  };

  const openTestimonial = () => setTestimonialOpen(true);

  if (step === "success" && saved) {
    const details = [
      { label: "Name", value: saved.name },
      { label: "Index number", value: saved.index_number },
      { label: "Batch", value: String(saved.batch) },
      { label: "Phone", value: saved.phone_number },
      { label: "School", value: saved.school },
    ];

    return (
      <Shell lines={lines} active={null} result={saved} genie={genie}>
        <section className="w-full max-w-sm motion-safe:animate-[fadeInUp_0.35s_cubic-bezier(0.2,0,0,1)_both]">
          <h1
            autoFocus
            tabIndex={-1}
            className="mb-5 text-center text-2xl font-[350] tracking-tight dark:text-green-300 text-green-700"
          >
            <span className="rounded-full bg-green-600/20 px-5 py-1.5">
              Details saved
            </span>
          </h1>

          <div
            className="overflow-hidden rounded-2xl bg-gray-100"
            style={{ boxShadow: "var(--shadow-border)" }}
          >
            {details.map((detail, index) => (
              <div
                key={detail.label}
                className={`flex items-start justify-between gap-5 px-4 py-4 ${
                  index !== details.length - 1 ? "border-b border-gray-400" : ""
                }`}
              >
                <span className="shrink-0 text-sm text-gray-1100">
                  {detail.label}
                </span>

                <span className="text-right text-sm font-medium text-gray-1200 wrap-break-word">
                  {detail.value || "—"}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleEdit}
            className={`${buttonBase} mt-5 bg-gray-1200 text-gray-background`}
            style={{ boxShadow: "var(--shadow-custom)" }}
          >
            Edit information
          </button>

          <button
            type="button"
            onClick={openTestimonial}
            className={`${buttonBase} mt-3 border border-gray-400 bg-gray-100 text-gray-1200`}
            style={{ boxShadow: "var(--shadow-custom)" }}
          >
            <span className="flex items-center gap-2">
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="size-4"
              >
                <path d="M12.5 3.5 16.5 7.5M3.5 16.5l3.2-.7L16 6.5a1.4 1.4 0 0 0-2-2L4.7 13.8l-1.2 2.7Z" />
              </svg>
              Add testimonial
            </span>
          </button>

          <StudentTestimonialDialog
            student={saved}
            open={testimonialOpen}
            onOpenChange={setTestimonialOpen}
          />
        </section>
      </Shell>
    );
  }

  if (step === "form" || (step === "submitting" && Boolean(name))) {
    return (
      <Shell lines={lines} active={active} result={null} genie={genie}>
        <h1 className="text-4xl tracking-tighter mb-10 text-center text-gray-1200 text-balance">
          {name}'s <span className="text-gray-1000 font-[450]">details</span>
        </h1>
        <form
          onSubmit={handleSave}
          noValidate
          className="w-full max-w-sm space-y-6 motion-safe:animate-[fadeInUp_0.35s_cubic-bezier(0.2,0,0,1)_both]"
        >
          <div>
            <label htmlFor="name" className={label}>
              Full name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              {...focusProps("name")}
              autoComplete="name"
              disabled={isBusy}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
              className={`${inputBase} ${errors.name ? inputError : ""}`}
            />
            {errors.name && (
              <p id="name-error" className={fieldError}>
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="phoneNumber" className={label}>
              Phone number
            </label>
            <input
              id="phoneNumber"
              type="tel"
              inputMode="numeric"
              value={phoneNumber}
              onChange={(e) => {
                setPhoneNumber(e.target.value);
              }}
              {...focusProps("phone")}
              autoComplete="tel"
              disabled={isBusy}
              aria-invalid={!!errors.phoneNumber}
              aria-describedby={errors.phoneNumber ? "phone-error" : undefined}
              className={`${inputBase} tabular-nums ${
                errors.phoneNumber ? inputError : ""
              }`}
            />
            {errors.phoneNumber && (
              <p id="phone-error" className={fieldError}>
                {errors.phoneNumber}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="school" className={label}>
              School
            </label>
            <input
              id="school"
              type="text"
              value={school}
              onChange={(e) => {
                setSchool(e.target.value);
              }}
              {...focusProps("school")}
              placeholder="Enter school name"
              autoComplete="organization"
              disabled={isBusy}
              aria-invalid={!!errors.school}
              aria-describedby={errors.school ? "school-error" : undefined}
              className={`${inputBase} ${errors.school ? inputError : ""}`}
            />
            {errors.school && (
              <p id="school-error" className={fieldError}>
                {errors.school}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className={`${buttonBase} bg-gray-1200 text-gray-background disabled:opacity-60`}
            style={{ boxShadow: "var(--shadow-custom)" }}
          >
            {isBusy ? "Saving…" : "Save details"}
          </button>
        </form>
      </Shell>
    );
  }

  return (
    <Shell lines={lines} active={active} result={null} genie={genie}>
      <h1 className="text-4xl tracking-tighter mb-3 font-[450] text-center text-gray-1200 text-balance">
        Find your record
      </h1>
      <p className="mb-8 text-sm text-text-paragraph text-center text-pretty max-w-sm">
        Enter the index number that was given to you. Then add your school,
        update your name and phone number if needed.
      </p>
      <form
        onSubmit={handleLookup}
        noValidate
        className="w-full max-w-sm space-y-6 motion-safe:animate-[fadeInUp_0.35s_cubic-bezier(0.2,0,0,1)_both]"
      >
        <div>
          <label htmlFor="indexNumber" className={label}>
            Index number
          </label>
          <input
            ref={indexRef}
            id="indexNumber"
            type="text"
            value={indexNumber}
            onChange={(e) => setIndexNumber(e.target.value.toUpperCase())}
            {...focusProps("index")}
            placeholder="Enter your index number"
            autoComplete="off"
            autoCapitalize="characters"
            disabled={isBusy}
            aria-invalid={!!errors.indexNumber}
            aria-describedby={errors.indexNumber ? "index-error" : undefined}
            className={`${inputBase} font-mono tabular-nums ${
              errors.indexNumber ? inputError : ""
            }`}
          />
          {errors.indexNumber && (
            <p id="index-error" className={fieldError}>
              {errors.indexNumber}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isBusy}
          className={`${buttonBase} bg-gray-1200 text-gray-background disabled:opacity-60`}
          style={{
            boxShadow:
              "0 1px 2px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.06)",
          }}
        >
          {isBusy ? "Looking up…" : "Find record"}
        </button>
        <p className="text-center text-sm text-gray-1100">
          Record not showing up?{" "}
          <Link
            href="https://wa.me/94754710993?text=Hi%2C%20I%20searched%20my%20registration%20record%20on%20the%20site%2C%20it%27s%20not%20visible.%20Could%20you%20sort%20it%20out%20please"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-gray-1200 underline"
          >
            Contact team
          </Link>
        </p>
      </form>
    </Shell>
  );
}