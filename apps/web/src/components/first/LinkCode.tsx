"use client";

import { useEffect, useState } from "react";

// Render the complete fragment locally, including the reply. Never ask an
// external QR service to read a private invitation.
function Matrix({ url, tr }: { url: string; tr: boolean }) {
  const [matrix, set] = useState<{ size: number; path: string } | null>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    import("qrcode-generator")
      .then(({ default: encode }) => {
        if (!live) return;
        const qr = encode(0, "M");
        qr.addData(url, "Byte");
        qr.make();
        const n = qr.getModuleCount();
        const cells: string[] = [];
        for (let y = 0; y < n; y++) {
          for (let x = 0; x < n; x++) {
            if (!qr.isDark(y, x)) continue;
            const start = x;
            while (x + 1 < n && qr.isDark(y, x + 1)) x++;
            cells.push("M" + (start + 4) + " " + (y + 4) + "h" + (x - start + 1) + "v1H" + (start + 4) + "z");
          }
        }
        set({ size: n + 8, path: cells.join("") });
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [url]);
  if (!matrix)
    return (
      <p role="status">
        {failed
          ? tr
            ? "Lütfen bağlantıyı kopyala."
            : "Please copy the link instead."
          : tr
            ? "Kod hazırlanıyor…"
            : "Preparing code…"}
      </p>
    );
  return (
    <svg
      data-link-code
      role="img"
      aria-label={tr ? "Bu bağlantı için QR kodu" : "QR code for this link"}
      style={{
        display: "block",
        width: "min(100%, 296px)",
        height: "auto",
        margin: "0 auto",
        background: "white",
      }}
      viewBox={"0 0 " + matrix.size + " " + matrix.size}
      shapeRendering="crispEdges"
    >
      <rect width="100%" height="100%" fill="white" />
      <path fill="black" d={matrix.path} />
    </svg>
  );
}

export default function LinkCode({ url, tr }: { url: string; tr: boolean }) {
  const [open, show] = useState(false);
  return (
    <details data-link-qr onToggle={(e) => show(e.currentTarget.open)} style={{ fontSize: 14 }}>
      <summary
        style={{
          minHeight: 42,
          lineHeight: "42px",
          cursor: "pointer",
          textDecoration: "underline",
          textUnderlineOffset: 4,
        }}
      >
        {tr ? "Başka bir telefonla tara" : "Scan with another phone"}
      </summary>
      {open && <Matrix url={url} tr={tr} key={url} />}
    </details>
  );
}
