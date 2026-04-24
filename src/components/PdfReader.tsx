import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

type Props = {
  fileUrl: string;
  page: number;
  scale: number;
  theme: "light" | "sepia" | "dark";
  onLoaded: (totalPages: number) => void;
  onTextExtracted?: (text: string) => void;
};

export function PdfReader({
  fileUrl,
  page,
  scale,
  theme,
  onLoaded,
  onTextExtracted,
}: Props) {
  const [width, setWidth] = useState(700);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.min(900, el.offsetWidth - 32));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const themeClass =
    theme === "dark"
      ? "bg-[oklch(0.18_0.015_40)]"
      : theme === "sepia"
        ? "bg-[oklch(0.92_0.04_75)]"
        : "bg-white";

  return (
    <div
      ref={containerRef}
      className={`flex justify-center rounded-xl border border-border p-4 shelf-shadow transition-colors ${themeClass}`}
    >
      <Document
        file={fileUrl}
        loading={<div className="py-20 text-muted-foreground">Loading book…</div>}
        error={<div className="py-20 text-destructive">Could not load PDF.</div>}
        onLoadSuccess={async (pdf) => {
          onLoaded(pdf.numPages);
          if (onTextExtracted) {
            try {
              let text = "";
              const max = Math.min(pdf.numPages, 30);
              for (let i = 1; i <= max; i++) {
                const p = await pdf.getPage(i);
                const c = await p.getTextContent();
                text += c.items.map((it) => ("str" in it ? it.str : "")).join(" ") + "\n\n";
                if (text.length > 14000) break;
              }
              onTextExtracted(text);
            } catch (e) {
              console.error("text extract failed", e);
            }
          }
        }}
      >
        <Page
          pageNumber={page}
          width={width * scale}
          renderAnnotationLayer={false}
          renderTextLayer
        />
      </Document>
    </div>
  );
}