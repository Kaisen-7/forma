"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clipboard,
  Copy,
  Download,
  FileCode,
  Image as ImageIcon,
  Link as LinkIcon,
  Mail,
  QrCode,
  RefreshCw,
  Sparkles,
  Type,
  Wifi,
  X,
} from "lucide-react";
import QRCode from "qrcode";

type ContentType = "url" | "text" | "wifi" | "email";
type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

interface ColorPreset {
  id: string;
  name: string;
  fg: string;
  bg: string;
}

const COLOR_PRESETS: ColorPreset[] = [
  { id: "monochrome", name: "Classic Mono", fg: "#000000", bg: "#FFFFFF" },
  { id: "signal_orange", name: "Signal Orange", fg: "#E84C1E", bg: "#FFFFFF" },
  { id: "industrial_dark", name: "Carbon Dark", fg: "#F6F6F3", bg: "#0D0D0E" },
  { id: "blueprint", name: "Swiss Blue", fg: "#1D4ED8", bg: "#FFFFFF" },
];

export function QrGeneratorView() {
  const [contentType, setContentType] = useState<ContentType>("url");
  const [urlInput, setUrlInput] = useState("https://modul.app");
  const [textInput, setTextInput] = useState("");

  // WiFi fields
  const [wifiSsid, setWifiSsid] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [wifiEncryption, setWifiEncryption] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [wifiHidden, setWifiHidden] = useState(false);

  // Email fields
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  // QR Customizations
  const [size, setSize] = useState<number>(512);
  const [ecc, setEcc] = useState<ErrorCorrectionLevel>("M");
  const [margin, setMargin] = useState<number>(2);
  const [fgColor, setFgColor] = useState<string>("#000000");
  const [bgColor, setBgColor] = useState<string>("#FFFFFF");
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [showCenterLogo, setShowCenterLogo] = useState<boolean>(false);

  // Rendered outputs
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrSvgString, setQrSvgString] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Derive active payload string from form inputs
  const activePayload = useMemo(() => {
    switch (contentType) {
      case "url":
        return urlInput.trim();
      case "text":
        return textInput.trim();
      case "wifi":
        if (!wifiSsid.trim()) return "";
        return `WIFI:T:${wifiEncryption};S:${wifiSsid.trim()};P:${wifiPassword};H:${wifiHidden ? "true" : "false"};;`;
      case "email":
        if (!emailTo.trim()) return "";
        const params = new URLSearchParams();
        if (emailSubject) params.set("subject", emailSubject);
        if (emailBody) params.set("body", emailBody);
        const query = params.toString();
        return `mailto:${emailTo.trim()}${query ? `?${query}` : ""}`;
      default:
        return urlInput.trim();
    }
  }, [
    contentType,
    urlInput,
    textInput,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    emailTo,
    emailSubject,
    emailBody,
  ]);

  // Generate QR Code on canvas and SVG whenever payload or options change
  useEffect(() => {
    if (!activePayload) {
      setQrDataUrl("");
      setQrSvgString("");
      return;
    }

    setIsGenerating(true);

    const effectiveEcc = showCenterLogo && (ecc === "L" || ecc === "M") ? "H" : ecc;
    const effectiveBg = transparentBg ? "#00000000" : bgColor;

    // 1. Generate SVG String
    QRCode.toString(activePayload, {
      type: "svg",
      errorCorrectionLevel: effectiveEcc,
      margin: margin,
      color: {
        dark: fgColor,
        light: effectiveBg,
      },
    })
      .then((svg) => {
        setQrSvgString(svg);
      })
      .catch((err) => {
        console.error("SVG QR Generation error:", err);
      });

    // 2. Generate Canvas & DataURL
    QRCode.toDataURL(activePayload, {
      width: size,
      errorCorrectionLevel: effectiveEcc,
      margin: margin,
      color: {
        dark: fgColor,
        light: effectiveBg,
      },
    })
      .then((dataUrl) => {
        if (!showCenterLogo) {
          setQrDataUrl(dataUrl);
          setIsGenerating(false);
          return;
        }

        // Draw center logo onto the canvas
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            setQrDataUrl(dataUrl);
            setIsGenerating(false);
            return;
          }

          ctx.drawImage(img, 0, 0);

          // Draw Swiss "M" Logo badge in center
          const logoSize = Math.floor(size * 0.22);
          const logoX = (size - logoSize) / 2;
          const logoY = (size - logoSize) / 2;
          const radius = Math.floor(logoSize * 0.2);

          // Draw rounded background plate
          ctx.fillStyle = effectiveBg === "#00000000" ? "#FFFFFF" : effectiveBg;
          ctx.beginPath();
          ctx.roundRect(logoX - 4, logoY - 4, logoSize + 8, logoSize + 8, radius + 2);
          ctx.fill();

          // Draw Badge Fill
          ctx.fillStyle = "#E84C1E"; // Signal Orange badge
          ctx.beginPath();
          ctx.roundRect(logoX, logoY, logoSize, logoSize, radius);
          ctx.fill();

          // Draw "M" glyph
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `bold ${Math.floor(logoSize * 0.6)}px monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("M", size / 2, size / 2 + 1);

          setQrDataUrl(canvas.toDataURL("image/png"));
          setIsGenerating(false);
        };
        img.src = dataUrl;
      })
      .catch((err) => {
        console.error("Canvas QR Generation error:", err);
        setIsGenerating(false);
      });
  }, [
    activePayload,
    size,
    ecc,
    margin,
    fgColor,
    bgColor,
    transparentBg,
    showCenterLogo,
  ]);

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `qrcode_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSvg = () => {
    if (!qrSvgString) return;
    const blob = new Blob([qrSvgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qrcode_${Date.now()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyImage = async () => {
    if (!qrDataUrl) return;
    try {
      const res = await fetch(qrDataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob,
        }),
      ]);
      setCopyFeedback("image");
      setTimeout(() => setCopyFeedback(null), 1500);
    } catch {
      // Fallback
      handleCopyPayload();
    }
  };

  const handleCopyPayload = async () => {
    if (!activePayload) return;
    try {
      await navigator.clipboard.writeText(activePayload);
      setCopyFeedback("text");
      setTimeout(() => setCopyFeedback(null), 1500);
    } catch {
      // Fallback
    }
  };

  const handleApplyPreset = (preset: ColorPreset) => {
    setFgColor(preset.fg);
    setBgColor(preset.bg);
    setTransparentBg(false);
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-hairline pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary flex items-center gap-2">
            <QrCode className="w-5 h-5 text-signal-orange" />
            <span>Link to QR Utility</span>
          </h1>
          <p className="text-xs text-text-secondary mt-0.5 font-mono">
            High-precision vector & raster QR code engine with real-time industrial presets
          </p>
        </div>

        {/* Content Mode Selector */}
        <div className="inline-flex items-center p-0.5 rounded-lg bg-surface-subtle border border-border-hairline shrink-0">
          <button
            type="button"
            onClick={() => setContentType("url")}
            className={`px-3 py-1 rounded text-xs font-medium transition-all flex items-center gap-1.5 ${
              contentType === "url"
                ? "bg-surface text-text-primary shadow-sm border border-border-hairline/60"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>URL</span>
          </button>
          <button
            type="button"
            onClick={() => setContentType("text")}
            className={`px-3 py-1 rounded text-xs font-medium transition-all flex items-center gap-1.5 ${
              contentType === "text"
                ? "bg-surface text-text-primary shadow-sm border border-border-hairline/60"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Text</span>
          </button>
          <button
            type="button"
            onClick={() => setContentType("wifi")}
            className={`px-3 py-1 rounded text-xs font-medium transition-all flex items-center gap-1.5 ${
              contentType === "wifi"
                ? "bg-surface text-text-primary shadow-sm border border-border-hairline/60"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Wi-Fi</span>
          </button>
          <button
            type="button"
            onClick={() => setContentType("email")}
            className={`px-3 py-1 rounded text-xs font-medium transition-all flex items-center gap-1.5 ${
              contentType === "email"
                ? "bg-surface text-text-primary shadow-sm border border-border-hairline/60"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email</span>
          </button>
        </div>
      </div>

      {/* Main Two-Bay Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Column (Inputs & Customization) */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* 1. Payload Input Section */}
          <div className="bg-surface rounded-xl p-4 border border-border-hairline flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono font-medium text-text-secondary uppercase tracking-wider">
                Payload Input
              </label>
              <span className="text-[11px] font-mono text-text-secondary">
                {activePayload.length} bytes
              </span>
            </div>

            {contentType === "url" && (
              <div className="flex flex-col gap-2">
                <div className="relative flex items-center">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/target-path"
                    className="w-full bg-surface-subtle border border-border-hairline rounded-lg px-3 py-2 text-sm font-mono text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                  />
                  {urlInput && (
                    <button
                      onClick={() => setUrlInput("")}
                      className="absolute right-2.5 p-1 text-text-secondary hover:text-text-primary"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[10px] font-mono text-text-secondary py-0.5">
                    Quick test:
                  </span>
                  {[
                    "https://modul.app",
                    "https://youtube.com",
                    "https://github.com",
                  ].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setUrlInput(preset)}
                      className="px-2 py-0.5 text-[10px] font-mono rounded bg-surface-subtle hover:bg-surface-container border border-border-hairline text-text-secondary hover:text-text-primary transition-colors"
                    >
                      {preset.replace("https://", "")}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {contentType === "text" && (
              <div className="flex flex-col gap-2">
                <textarea
                  rows={4}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Enter any text, code, or cryptographic snippet to encode..."
                  className="w-full bg-surface-subtle border border-border-hairline rounded-lg p-3 text-sm font-mono text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-1 focus:ring-text-primary/20 resize-none"
                />
              </div>
            )}

            {contentType === "wifi" && (
              <div className="flex flex-col gap-3">
                <div>
                  <label className="text-[11px] font-mono text-text-secondary block mb-1">
                    Network SSID (Name)
                  </label>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="e.g. Workshop_Studio_5G"
                    className="w-full bg-surface-subtle border border-border-hairline rounded-lg px-3 py-1.5 text-sm font-mono text-text-primary focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-mono text-text-secondary block mb-1">
                      Password
                    </label>
                    <input
                      type="text"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      placeholder="WPA Password"
                      className="w-full bg-surface-subtle border border-border-hairline rounded-lg px-3 py-1.5 text-sm font-mono text-text-primary focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono text-text-secondary block mb-1">
                      Encryption
                    </label>
                    <select
                      value={wifiEncryption}
                      onChange={(e) => setWifiEncryption(e.target.value as any)}
                      className="w-full bg-surface-subtle border border-border-hairline rounded-lg px-2.5 py-1.5 text-sm font-mono text-text-primary focus:outline-none"
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Open (No Password)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {contentType === "email" && (
              <div className="flex flex-col gap-2.5">
                <div>
                  <label className="text-[11px] font-mono text-text-secondary block mb-1">
                    Recipient Address
                  </label>
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="contact@modul.app"
                    className="w-full bg-surface-subtle border border-border-hairline rounded-lg px-3 py-1.5 text-sm font-mono text-text-primary focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono text-text-secondary block mb-1">
                    Subject Line (Optional)
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Media Inquiry"
                    className="w-full bg-surface-subtle border border-border-hairline rounded-lg px-3 py-1.5 text-sm font-mono text-text-primary focus:outline-none focus:ring-1 focus:ring-text-primary/20"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. Precision Styling & Architecture Configuration */}
          <div className="bg-surface rounded-xl p-4 border border-border-hairline flex flex-col gap-4">
            <h3 className="text-xs font-mono font-medium text-text-secondary uppercase tracking-wider">
              Engine Parameters & Architecture
            </h3>

            {/* Color Presets & Custom Pickers */}
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-mono text-text-secondary">
                Palette Configuration
              </label>
              <div className="flex flex-wrap gap-2 items-center">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleApplyPreset(p)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-subtle border border-border-hairline text-xs font-mono text-text-primary hover:border-text-primary/30 transition-all"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/20"
                      style={{ backgroundColor: p.fg }}
                    />
                    <span>{p.name}</span>
                  </button>
                ))}

                <button
                  onClick={() => setTransparentBg(!transparentBg)}
                  className={`px-2.5 py-1 rounded-md border text-xs font-mono transition-all ${
                    transparentBg
                      ? "bg-signal-orange text-white border-signal-orange"
                      : "bg-surface-subtle text-text-secondary border-border-hairline hover:text-text-primary"
                  }`}
                >
                  Transparent BG
                </button>
              </div>

              {/* Custom Hex Pickers */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="w-7 h-7 rounded border border-border-hairline cursor-pointer bg-transparent"
                  />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-mono text-text-secondary">
                      Foreground
                    </span>
                    <span className="text-xs font-mono font-semibold uppercase text-text-primary">
                      {fgColor}
                    </span>
                  </div>
                </div>

                {!transparentBg && (
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-7 h-7 rounded border border-border-hairline cursor-pointer bg-transparent"
                    />
                    <div className="flex flex-col">
                      <span className="text-[10px] font-mono text-text-secondary">
                        Background
                      </span>
                      <span className="text-xs font-mono font-semibold uppercase text-text-primary">
                        {bgColor}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Error Correction & Redundancy Level */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-border-hairline">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-mono text-text-secondary">
                  Error Correction Redundancy (ECC)
                </label>
                <span className="text-[10px] font-mono text-text-secondary">
                  {ecc === "L" && "Low (7% recovery)"}
                  {ecc === "M" && "Medium (15% recovery)"}
                  {ecc === "Q" && "Quality (25% recovery)"}
                  {ecc === "H" && "High (30% max recovery)"}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(["L", "M", "Q", "H"] as ErrorCorrectionLevel[]).map((level) => (
                  <button
                    key={level}
                    onClick={() => setEcc(level)}
                    className={`py-1.5 text-xs font-mono font-medium rounded-md border transition-all ${
                      ecc === level
                        ? "bg-text-primary text-surface border-text-primary"
                        : "bg-surface-subtle text-text-secondary border-border-hairline hover:text-text-primary"
                    }`}
                  >
                    Level {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Resolution Scale & Quiet Zone */}
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border-hairline">
              <div>
                <label className="text-[11px] font-mono text-text-secondary block mb-1">
                  Raster Dimension
                </label>
                <div className="flex gap-1">
                  {[256, 512, 1024].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSize(s)}
                      className={`flex-1 py-1 text-xs font-mono rounded border transition-all ${
                        size === s
                          ? "bg-text-primary text-surface border-text-primary font-medium"
                          : "bg-surface-subtle text-text-secondary border-border-hairline hover:text-text-primary"
                      }`}
                    >
                      {s}px
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-mono text-text-secondary block mb-1">
                  Quiet Zone (Border)
                </label>
                <div className="flex gap-1">
                  {[0, 1, 2, 4].map((m) => (
                    <button
                      key={m}
                      onClick={() => setMargin(m)}
                      className={`flex-1 py-1 text-xs font-mono rounded border transition-all ${
                        margin === m
                          ? "bg-text-primary text-surface border-text-primary font-medium"
                          : "bg-surface-subtle text-text-secondary border-border-hairline hover:text-text-primary"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Swiss Brand Emblem Toggle */}
            <div className="pt-2 border-t border-border-hairline flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-text-primary block">
                  Swiss "M" Center Emblem
                </span>
                <span className="text-[11px] font-mono text-text-secondary">
                  Embeds industrial emblem (automatically locks ECC to High)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCenterLogo(!showCenterLogo)}
                className={`w-11 h-6 rounded-full transition-colors relative flex items-center p-1 ${
                  showCenterLogo ? "bg-signal-orange" : "bg-surface-subtle border border-border-hairline"
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    showCenterLogo ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Right Output Bay (Live Preview & Export Options) */}
        <div className="lg:col-span-5 flex flex-col gap-4 sticky top-24">
          <div className="bg-surface rounded-xl p-5 border border-border-hairline flex flex-col items-center justify-center gap-4 shadow-sm">
            {/* Live QR Stage */}
            <div className="relative p-3 rounded-lg border border-border-hairline bg-surface-subtle flex items-center justify-center min-h-[280px] w-full">
              {qrDataUrl ? (
                <div className="relative group max-w-[260px] aspect-square rounded overflow-hidden">
                  <img
                    src={qrDataUrl}
                    alt="Generated QR Code"
                    className="w-full h-full object-contain"
                  />
                  {isGenerating && (
                    <div className="absolute inset-0 bg-surface/60 backdrop-blur-xs flex items-center justify-center">
                      <RefreshCw className="w-5 h-5 text-signal-orange animate-spin" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-text-secondary text-center p-6 gap-2">
                  <QrCode className="w-12 h-12 opacity-30 stroke-1" />
                  <p className="text-xs font-mono">Enter a valid URL or payload to render QR code.</p>
                </div>
              )}
            </div>

            {/* Technical Readout Metric Strip */}
            <div className="w-full grid grid-cols-3 gap-2 py-2 px-3 rounded-lg bg-surface-subtle border border-border-hairline text-center">
              <div>
                <span className="text-[9px] font-mono uppercase text-text-secondary block">
                  Format
                </span>
                <span className="text-xs font-mono font-bold text-text-primary">
                  {size}x{size}
                </span>
              </div>
              <div className="border-x border-border-hairline">
                <span className="text-[9px] font-mono uppercase text-text-secondary block">
                  ECC Tier
                </span>
                <span className="text-xs font-mono font-bold text-signal-orange">
                  {showCenterLogo ? "H (Emblem)" : ecc}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-mono uppercase text-text-secondary block">
                  Status
                </span>
                <span className="text-xs font-mono font-bold text-green-600 dark:text-green-400">
                  Ready
                </span>
              </div>
            </div>

            {/* Primary Action Trigger Stack */}
            <div className="w-full flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={!qrDataUrl}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-text-primary text-surface font-medium text-xs hover:bg-text-primary/90 disabled:opacity-40 transition-colors shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={!qrSvgString}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-surface-subtle hover:bg-surface-container border border-border-hairline text-text-primary font-medium text-xs disabled:opacity-40 transition-colors"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Download SVG</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={!qrDataUrl}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-surface-subtle hover:bg-surface-container border border-border-hairline text-text-secondary hover:text-text-primary font-mono text-xs transition-colors"
                >
                  {copyFeedback === "image" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-500" />
                      <span>Copied Image!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Image</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyPayload}
                  disabled={!activePayload}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-surface-subtle hover:bg-surface-container border border-border-hairline text-text-secondary hover:text-text-primary font-mono text-xs transition-colors"
                >
                  {copyFeedback === "text" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-500" />
                      <span>Copied Text!</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3.5 h-3.5" />
                      <span>Copy Payload</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
