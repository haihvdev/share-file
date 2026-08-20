"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, X } from "lucide-react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";

interface ShareState {
  path: string;
  name: string;
}

interface ShareLinkContextValue {
  openShare: (path: string, name: string) => void;
}

const ShareLinkContext = createContext<ShareLinkContextValue | null>(null);

export function useShareLink() {
  const ctx = useContext(ShareLinkContext);
  if (!ctx) throw new Error("useShareLink must be used within ShareLinkProvider");
  return ctx;
}

function ShareModal({ state, onClose }: { state: ShareState; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setUrl(`${window.location.origin}${state.path}`);
    setCopied(false);
  }, [state.path]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadQr() {
    const canvas = qrCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `qr-${state.name.replace(/[^\w-]+/g, "_")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="share-modal-overlay" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Chia sẻ liên kết ${state.name}`}
        className="vb-card relative w-full max-w-md bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Chia sẻ liên kết</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{state.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-md p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            className="vb-input"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
            aria-label="Liên kết chia sẻ"
          />
          <button type="button" onClick={copyUrl} className="vb-btn-secondary shrink-0 gap-1.5">
            {copied ? (
              <Check className="size-4 text-emerald-600" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            {copied ? "Đã sao chép" : "Sao chép"}
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center gap-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700">
            <QRCodeSVG value={url} size={192} marginSize={2} title={`Mã QR ${state.name}`} />
          </div>
          <button type="button" onClick={downloadQr} className="vb-btn-secondary gap-1.5 text-sm">
            <Download className="size-4" aria-hidden /> Tải mã QR
          </button>
          <p className="text-center text-xs text-slate-500">
            Tài liệu nội bộ: người mở liên kết hoặc mã QR cần đăng nhập và có quyền truy cập.
          </p>
        </div>

        <div style={{ position: "absolute", left: -9999, top: 0 }} aria-hidden>
          <QRCodeCanvas ref={qrCanvasRef} value={url} size={512} marginSize={2} />
        </div>
      </div>
    </div>
  );
}

export function ShareLinkProvider({ children }: { children: ReactNode }) {
  const [share, setShare] = useState<ShareState | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const openShare = useCallback((path: string, name: string) => {
    setShare({ path, name });
  }, []);

  const closeShare = useCallback(() => {
    setShare(null);
  }, []);

  const modal =
    mounted && share
      ? createPortal(<ShareModal state={share} onClose={closeShare} />, document.body)
      : null;

  return (
    <ShareLinkContext.Provider value={{ openShare }}>
      {children}
      {modal}
    </ShareLinkContext.Provider>
  );
}
