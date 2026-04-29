import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { BookOpen, Download, Loader2, AlertCircle, Sparkles } from "lucide-react";

/**
 * DiscoverBooks
 * Fetches books from the public Google Books API across multiple categories,
 * groups them, and lets the user open or download (PDF/EPUB when available)
 * directly from the library — no need to leave the app.
 */

const CATEGORIES = ["programming", "self-help", "fantasy", "science"] as const;
type Category = (typeof CATEGORIES)[number];

type GoogleBook = {
  id: string;
  volumeInfo: {
    title: string;
    authors?: string[];
    imageLinks?: { thumbnail?: string; smallThumbnail?: string };
    infoLink?: string;
    previewLink?: string;
    canonicalVolumeLink?: string;
  };
  accessInfo?: {
    pdf?: { isAvailable?: boolean; downloadLink?: string; acsTokenLink?: string };
    epub?: { isAvailable?: boolean; downloadLink?: string; acsTokenLink?: string };
    webReaderLink?: string;
  };
};

type Book = {
  id: string;
  title: string;
  author: string;
  thumbnail: string;
  readerLink: string;
  downloadLink: string | null;
  downloadKind: "pdf" | "epub" | "store";
  category: Category;
};

/** Normalize a Google Books API volume into the shape we render. */
function normalize(item: GoogleBook, category: Category): Book {
  const v = item.volumeInfo ?? ({} as GoogleBook["volumeInfo"]);
  const a = item.accessInfo ?? {};
  // Prefer https for thumbnails (Google sometimes returns http).
  const rawThumb = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || "";
  const thumbnail = rawThumb.replace(/^http:/, "https:");
  const pdf = a.pdf?.isAvailable ? a.pdf?.downloadLink ?? null : null;
  const epub = a.epub?.isAvailable ? a.epub?.downloadLink ?? null : null;
  const free = pdf || epub;
  // Fallback: send users to Google Play Books store page where they can
  // purchase / download the title officially when no free file exists.
  const storeLink = `https://play.google.com/store/books/details?id=${item.id}`;
  return {
    id: item.id,
    title: v.title || "Untitled",
    author: v.authors?.join(", ") || "Unknown author",
    thumbnail,
    readerLink: a.webReaderLink || v.previewLink || v.infoLink || v.canonicalVolumeLink || "#",
    downloadLink: free || storeLink,
    downloadKind: pdf ? "pdf" : epub ? "epub" : "store",
    category,
  };
}

/** Sleep helper that respects abort. */
function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("aborted", "AbortError"));
    });
  });
}

/**
 * Fetch one category from the Google Books API with retries.
 * The public endpoint is shared and frequently returns 429 — retry with backoff
 * and never throw, so one failed category doesn't break the whole section.
 */
async function fetchCategory(cat: Category, signal: AbortSignal): Promise<Book[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=subject:${encodeURIComponent(
    cat,
  )}&maxResults=12&printType=books`;

  const delays = [0, 600, 1500]; // 3 attempts, exponential-ish backoff
  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) await sleep(delays[i], signal);
    try {
      const res = await fetch(url, { signal });
      if (res.ok) {
        const data = (await res.json()) as { items?: GoogleBook[] };
        return (data.items ?? []).map((it) => normalize(it, cat));
      }
      // Only retry on rate-limit / transient server errors.
      if (res.status !== 429 && res.status < 500) {
        console.warn(`Discover: "${cat}" returned ${res.status}`);
        return [];
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      // Network blip — let the loop retry
    }
  }
  console.warn(`Discover: "${cat}" exhausted retries (likely rate-limited)`);
  return [];
}

export function DiscoverBooks() {
  const [grouped, setGrouped] = useState<Record<string, Book[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        // Fetch sequentially with a small gap to avoid tripping the public quota.
        const results: Book[][] = [];
        for (const c of CATEGORIES) {
          results.push(await fetchCategory(c, controller.signal));
        }
        if (cancelled) return;
        // Combine, then group by category using reduce.
        const all = results.flat();
        const groups = all.reduce<Record<string, Book[]>>((acc, b) => {
          (acc[b.category] ||= []).push(b);
          return acc;
        }, {});
        setGrouped(groups);
        if (all.length === 0) {
          setError(
            "The public book catalogue is busy right now (rate-limited). Please try again in a minute.",
          );
        }
      } catch (e) {
        const err = e as Error;
        // Ignore aborts (StrictMode double-mount, unmount, etc.)
        if (err.name === "AbortError" || /abort/i.test(err.message)) return;
        if (cancelled) return;
        setError((e as Error).message || "Could not load books.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  if (loading) {
    return (
      <div className="mt-12 flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card/40 px-6 py-10 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Discovering books across the catalogue…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-12 flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/5 px-6 py-6 text-sm text-destructive">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-medium">Couldn't reach the catalogue</p>
          <p className="mt-1 opacity-80">{error}</p>
        </div>
      </div>
    );
  }

  const categories = Object.keys(grouped);
  if (categories.length === 0) return null;

  return (
    <section className="mt-16">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-widest text-muted-foreground">
            Discover
          </p>
          <h2 className="font-display text-3xl font-semibold tracking-tight">
            Fresh from the catalogue
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse curated picks across categories. Read or download without leaving Folio.
          </p>
        </div>
        <Sparkles className="h-5 w-5 text-[var(--gold)]" />
      </div>

      <div className="space-y-12">
        {categories.map((cat) => (
          <div key={cat}>
            <div className="mb-4 flex items-baseline gap-3">
              <h3 className="font-display text-2xl capitalize">{cat}</h3>
              <span className="text-xs text-muted-foreground">
                {grouped[cat].length} books
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {grouped[cat].map((book, i) => (
                <DiscoverCard key={book.id} book={book} index={i} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function DiscoverCard({ book, index }: { book: Book; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3) }}
      className="group flex flex-col"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-secondary shelf-shadow">
        {book.thumbnail ? (
          <img
            src={book.thumbnail}
            alt={book.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-3 text-center text-xs text-muted-foreground">
            {book.title}
          </div>
        )}

        <div className="absolute inset-0 flex items-end justify-center gap-2 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
          <a
            href={book.readerLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--gold)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:brightness-95"
          >
            <BookOpen className="h-3.5 w-3.5" /> Read
          </a>
          <a
            href={book.downloadLink ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            download={book.downloadKind !== "store" ? `${book.title}.${book.downloadKind}` : undefined}
            title={
              book.downloadKind === "store"
                ? "No free file — opens Google Play Books to download"
                : `Download ${book.downloadKind.toUpperCase()}`
            }
            className="inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"
          >
            <Download className="h-3.5 w-3.5" />
            {book.downloadKind === "store" ? "Get" : "Download"}
          </a>
        </div>
      </div>
      <div className="mt-2 px-0.5">
        <div className="line-clamp-2 text-sm font-medium leading-snug">{book.title}</div>
        <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
          {book.author}
        </div>
        <a
          href={book.downloadLink ?? "#"}
          target="_blank"
          rel="noopener noreferrer"
          download={book.downloadKind !== "store" ? `${book.title}.${book.downloadKind}` : undefined}
          className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <Download className="h-3 w-3" />
          {book.downloadKind === "store" ? "Get on Google Play" : `Download ${book.downloadKind.toUpperCase()}`}
        </a>
      </div>
    </motion.div>
  );
}