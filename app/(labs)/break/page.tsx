"use client";

// Temporary /break harness for CompactCard. Delete this folder when done.
// Adds only: labels, fixed container widths, fixture props.
// Update this import to wherever TestimonialsBoard lives in your app.
import { CompactCard, type Row } from "@/components/testimonials/board";

// Swap in a real stroke sample from your DB. Every scenario shares it, so
// signature rendering is the constant and the text is the variable.
const STROKES: unknown = [];

// After you look at the page, mark breaks here: one line per scenario id.
const NOTES: Record<string, string> = {
  empty:
    "Header shows only a dash, the quote mark floats over a blank body, the footer is empty",
  "unbreakable-text":
    "Cut off mid-word at the card's right edge, no wrap and no ellipsis",
  "unbreakable-url":
    "Both lines are cut at the right edge, the middle of the URL is lost with no ellipsis",
  "long-header":
    "Index number and institute each wrap to 3 lines, the header grows and the footer gets tight; the raw institute slug is shown in caps",
  rtl: "Testimonial hugs the right edge while the quote mark and name stay left",
  "container-320-long":
    "Unbreakable text is cut mid-word at the card's right edge, the long name is truncated with an ellipsis",
  "container-squeezed":
    "Card shrinks to about 120px: index wraps to ICT-/0142, the quote shows only 'Donaudamp', the signature has no room",
};

function row(over: Partial<Row> = {}): Row {
  return {
    id: "fixture",
    testimonial:
      "Sir explains every lesson step by step and the worksheets really helped me before the exam.",
    signature_strokes: STROKES,
    created_at: "2026-11-01T00:00:00Z",
    student_name: "Nimal Perera",
    index_number: "ICT-0142",
    institute: "maxicon",
    ...over,
  };
}

type Scenario = {
  id: string;
  label: string;
  width?: number;
  squeezed?: boolean;
  row: Row;
};

const GROUPS: { title: string; scenarios: Scenario[] }[] = [
  {
    title: "Content length",
    scenarios: [
      {
        id: "empty",
        label: "Empty testimonial, empty name, no index number, empty institute",
        row: row({ testimonial: "", student_name: "", index_number: null, institute: "" }),
      },
      {
        id: "one-word",
        label: "One word testimonial, one word name",
        row: row({ testimonial: "Great", student_name: "Nimal" }),
      },
      { id: "typical", label: "Typical content (baseline)", row: row() },
      {
        id: "several-sentences",
        label: "Several sentences (testimonial is clamped to 3 lines)",
        row: row({
          testimonial:
            "I joined the class not knowing anything about networking. Now I can explain the OSI layers without notes. The worksheets are clear, the tutes are fast, and every doubt gets answered the same day. I would tell every A/L student to join before the syllabus gets heavy, because the early lessons make the later ones so much easier.",
        }),
      },
      {
        id: "unbreakable-text",
        label: "Unbreakable 58-character testimonial, no spaces",
        row: row({
          testimonial: "Donaudampfschiffahrtsgesellschaftskapitaensmuetzenfabrikant",
        }),
      },
      {
        id: "unbreakable-url",
        label: "Testimonial that is one long URL",
        row: row({
          testimonial:
            "https://example.com/students/testimonials/very/long/path/that/never/breaks/anywhere?ref=whatsapp&utm_source=group",
        }),
      },
      {
        id: "long-name",
        label: "Very long student name with spaces (name is truncated, signature is shrink-0)",
        row: row({
          student_name:
            "Wickramasinghe Arachchige Dilshan Madushanka Jayawardena Perera",
        }),
      },
      {
        id: "unbreakable-name",
        label: "Unbreakable 40-character student name",
        row: row({ student_name: "Abcdefghijklmnopqrstuvwxyzabcdefghijklmn" }),
      },
      {
        id: "long-header",
        label: "Long index number and an institute value missing from INSTITUTE_LABEL",
        row: row({
          index_number: "ICT/2026/A-L/BATCH-07/000000142",
          institute: "international-college-of-technology",
        }),
      },
    ],
  },
  {
    title: "Content shape",
    scenarios: [
      {
        id: "emoji",
        label: "Emoji, alone and mixed into text and name",
        row: row({
          testimonial: "🔥🔥🔥 Best ICT class ever 😍 passed with an A 🎉",
          student_name: "Kavindu 🚀",
        }),
      },
      {
        id: "emoji-only",
        label: "Emoji only",
        row: row({ testimonial: "👍", student_name: "😎" }),
      },
      {
        id: "sinhala",
        label: "Sinhala testimonial and name (tall script)",
        row: row({
          testimonial:
            "ගුරුතුමා ඉතා හොඳින් උගන්වයි. ICT විෂය මට දැන් ඉතා පහසුයි, වැඩ පත්‍රිකා නිසා විභාගයට හොඳින් සූදානම් වුණා.",
          student_name: "කමල් පෙරේරා",
        }),
      },
      {
        id: "tamil",
        label: "Tamil testimonial and name (tall script)",
        row: row({
          testimonial:
            "ஆசிரியர் மிகவும் தெளிவாகக் கற்றுக்கொடுக்கிறார். ICT பாடம் எனக்கு இப்போது எளிதாக இருக்கிறது, வேலைத்தாள்கள் மிகவும் உதவியாக இருந்தன.",
          student_name: "அருண் குமார்",
        }),
      },
      {
        id: "rtl",
        label: "RTL testimonial and name (Arabic)",
        row: row({
          testimonial: "الأستاذ يشرح الدرس بوضوح تام، جزاه الله خيرا، والأوراق ساعدتني كثيرا.",
          student_name: "عمر فاروق",
        }),
      },
      {
        id: "mixed-direction",
        label: "Mixed direction: LTR terms inside an RTL sentence, and the reverse",
        row: row({
          testimonial:
            "الدرس عن Boolean logic و TCP/IP كان ممتازا. The best part was الأسئلة السابقة (past papers).",
          student_name: "Sara سارة",
        }),
      },
      {
        id: "diacritics",
        label: "Stacked diacritics and tall letters",
        row: row({
          testimonial: "Zażółć gęślą jaźń. Ångström, Đorđe, Ṭệṣṭ, Ếệ̃ Ṇguyễn Hoàng Ánh Ǻ",
          student_name: "Nguyễn Thị Hồng Ánh Ếệ",
        }),
      },
    ],
  },
  {
    title: "Container",
    scenarios: [
      {
        id: "container-320",
        label: "320px container, typical content",
        width: 320,
        row: row(),
      },
      {
        id: "container-320-long",
        label: "320px container, unbreakable testimonial and long name",
        width: 320,
        row: row({
          testimonial: "Donaudampfschiffahrtsgesellschaftskapitaensmuetzenfabrikant",
          student_name: "Wickramasinghe Arachchige Dilshan Madushanka",
        }),
      },
      {
        id: "container-squeezed",
        label: "Squeezed: 320px flex row with a 200px shrink-0 sibling, unbreakable text",
        width: 320,
        squeezed: true,
        row: row({
          testimonial: "Donaudampfschiffahrtsgesellschaftskapitaensmuetzenfabrikant",
        }),
      },
      {
        id: "container-wide",
        label: "Very wide container (1600px), typical content",
        width: 1600,
        row: row(),
      },
    ],
  },
];

function Instance({ s }: { s: Scenario }) {
  // The dashed outline only shows where the container ends.
  const box = {
    width: s.width,
    outline: s.width ? "1px dashed rgb(128 128 128 / 0.6)" : undefined,
  } as const;

  return (
    <div style={box} className={s.squeezed ? "flex" : undefined}>
      {s.squeezed && (
        <div
          className="flex h-56 w-50 shrink-0 items-center justify-center border border-dashed text-xs"
          style={{ borderColor: "rgb(128 128 128 / 0.6)" }}
        >
          sibling, 200px
        </div>
      )}
      <CompactCard item={s.row} index={0} />
    </div>
  );
}

export default function BreakPage() {
  return (
    <main className="mx-auto flex max-w-[1700px] flex-col gap-12 p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold">/break: CompactCard</h1>
        <p className="max-w-xl text-sm">
          Every scenario below renders the real card with fixture props. Dark
          mode, browser zoom and reduced motion are yours to toggle while you
          scroll. Tab through the page to check focus on the signatures.
        </p>
      </header>

      {GROUPS.map((g) => (
        <div key={g.title} className="flex flex-col gap-8">
          <h2 className="border-b pb-2 font-mono text-xs font-semibold uppercase">
            {g.title}
          </h2>
          {g.scenarios.map((s) => (
            <section key={s.id} className="flex flex-col gap-2">
              <p className="font-mono text-xs">{s.label}</p>
              {NOTES[s.id] && (
                <p className="font-mono text-xs font-semibold">
                  Broke: {NOTES[s.id]}
                </p>
              )}
              <div className="overflow-x-auto py-3">
                <Instance s={s} />
              </div>
            </section>
          ))}
        </div>
      ))}
    </main>
  );
}