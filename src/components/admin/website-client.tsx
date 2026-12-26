"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Toast, useToast } from "@/components/admin/editor";
import { ErrorBox, Field, PageHeader, btnBrassClass, btnGhostClass, inputClass } from "@/components/ui";
import { publishWebsiteAction, saveWebsiteDraftAction } from "@/lib/actions/website";
import {
  SITE_PHOTOS,
  SITE_TOKENS,
  type SiteContent,
} from "@/lib/site-content";

type Upload = { id: string; filename: string };
type PhotoOption = { src: string; label: string };

const textareaClass =
  "min-h-24 w-full rounded-lg border-[1.5px] border-navy-900/30 bg-cream-50 px-3 py-2 text-[0.95rem] leading-relaxed text-ink-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ink-600/50 focus:border-brass-700 focus:ring-2 focus:ring-brass-400/40 disabled:opacity-60";

function formatStamp(ms: number): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}

function setFrameHash(win: Window | null | undefined, hash: string) {
  if (!win) return;
  try {
    win.location.hash = hash;
  } catch {
    return;
  }
}

export function WebsiteClient({
  initialContent,
  publishedAt: initialPublishedAt,
  initialUploads,
}: {
  initialContent: SiteContent;
  publishedAt: number | null;
  initialUploads: Upload[];
}) {
  const [content, setContent] = useState(initialContent);
  const [publishedAt, setPublishedAt] = useState(initialPublishedAt);
  const { toast, showToast } = useToast();
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [previewRev, setPreviewRev] = useState(0);
  const [activeSection, setActiveSection] = useState("top");
  const [viewport, setViewport] = useState<"desktop" | "phone">("desktop");
  const [uploads, setUploads] = useState<Upload[]>(initialUploads);
  const [paneWidth, setPaneWidth] = useState(0);

  const lastSavedRef = useRef(JSON.stringify(initialContent));
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    const update = () => setPaneWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const raw = JSON.stringify(content);
    if (raw === lastSavedRef.current) return;
    const timer = setTimeout(async () => {
      const result = await saveWebsiteDraftAction(raw);
      if (result.error) {
        setSaveState("error");
        setSaveError(result.error);
        return;
      }
      lastSavedRef.current = raw;
      setSaveState("saved");
      setSaveError(null);
      setSavedAt(result.savedAt ?? Date.now());
      setPreviewRev((rev) => rev + 1);
    }, 600);
    return () => clearTimeout(timer);
  }, [content]);

  useEffect(() => {
    setFrameHash(iframeRef.current?.contentWindow, activeSection);
  }, [activeSection]);

  function update(updater: (current: SiteContent) => SiteContent) {
    setSaveState("saving");
    setContent(updater);
  }

  function patch<K extends "hero" | "rates" | "inside" | "contact">(
    section: K,
    values: Partial<SiteContent[K]>,
  ) {
    update((current) => ({ ...current, [section]: { ...current[section], ...values } }));
  }

  function patchSheet(index: number, values: Partial<SiteContent["sheets"]["items"][number]>) {
    update((current) => ({
      ...current,
      sheets: {
        ...current.sheets,
        items: current.sheets.items.map((item, i) => (i === index ? { ...item, ...values } : item)),
      },
    }));
  }

  function patchAround(index: number, values: Partial<SiteContent["around"]["items"][number]>) {
    update((current) => ({
      ...current,
      around: {
        ...current.around,
        items: current.around.items.map((item, i) => (i === index ? { ...item, ...values } : item)),
      },
    }));
  }

  function patchFaq(index: number, values: Partial<SiteContent["faq"]["items"][number]>) {
    update((current) => ({
      ...current,
      faq: {
        ...current.faq,
        items: current.faq.items.map((item, i) => (i === index ? { ...item, ...values } : item)),
      },
    }));
  }

  function patchContactRow(index: number, values: Partial<SiteContent["contact"]["rows"][number]>) {
    update((current) => ({
      ...current,
      contact: {
        ...current.contact,
        rows: current.contact.rows.map((row, i) => (i === index ? { ...row, ...values } : row)),
      },
    }));
  }

  function addUpload(asset: Upload) {
    setUploads((list) => (list.some((item) => item.id === asset.id) ? list : [asset, ...list]));
  }

  async function handlePublish() {
    setPublishing(true);
    setActionError(null);
    const raw = JSON.stringify(content);
    const result = await publishWebsiteAction(raw);
    setPublishing(false);
    if (result.error) {
      setActionError(result.error);
      return;
    }
    const stamp = result.publishedAt ?? Date.now();
    lastSavedRef.current = raw;
    setPublishedAt(stamp);
    setSavedAt(stamp);
    setSaveState("saved");
    setSaveError(null);
    showToast("Website published");
  }

  const photoOptions: PhotoOption[] = [
    ...SITE_PHOTOS.map((photo) => ({ src: photo.src, label: photo.label })),
    ...uploads.map((upload) => ({ src: `/api/media/${upload.id}`, label: upload.filename })),
  ];

  const frameWidth = viewport === "desktop" ? 1280 : 390;
  const frameHeight = viewport === "desktop" ? 800 : 700;
  const scale = paneWidth > 0 ? Math.min(1, paneWidth / frameWidth) : 1;
  const frameLeft = Math.max(0, (paneWidth - frameWidth * scale) / 2);

  const statusText =
    saveState === "saving"
      ? "Saving draft…"
      : saveState === "error"
        ? "Draft not saved"
        : savedAt
          ? `Draft saved ${formatStamp(savedAt)}`
          : "Draft saves as you type";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Website"
        description="Edit the public landing page. Changes save as a draft and appear in the live preview; press Publish to update the public site."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-ink-600" role="status">
              {statusText}
            </span>
            <Link href="/" target="_blank" rel="noreferrer" className={btnGhostClass}>
              View live site
            </Link>
            <button
              type="button"
              onClick={handlePublish}
              disabled={publishing || saveState === "saving"}
              aria-busy={publishing}
              className={btnBrassClass}
            >
              {publishing ? "Publishing…" : "Publish"}
            </button>
          </div>
        }
      />

      <p className="text-sm text-ink-600">
        {publishedAt
          ? `Live site last published ${formatStamp(publishedAt)}.`
          : "Not published yet — the live site currently shows the default content."}
      </p>

      {actionError ? <ErrorBox>{actionError}</ErrorBox> : null}
      {saveError ? <ErrorBox>{saveError}</ErrorBox> : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)] xl:items-start">
        <div className="flex flex-col gap-5">
          <section
            onFocusCapture={() => setActiveSection("top")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Shared</h2>
            <div className="mt-3 flex flex-col gap-3">
              <TextField
                id="call-label"
                label="Call button label"
                value={content.callLabel}
                maxLength={40}
                onChange={(value) => update((current) => ({ ...current, callLabel: value }))}
              />
              <details className="rounded-xl border border-dashed border-navy-900/20 bg-cream-100/50 p-3 text-sm">
                <summary className="cursor-pointer font-semibold text-ink-900">Live tokens</summary>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">
                  Type these in any text field and they fill from live rates and hotel details.
                </p>
                <ul className="mt-2 grid grid-cols-1 gap-1.5">
                  {SITE_TOKENS.map((item) => (
                    <li key={item.token} className="text-xs leading-relaxed text-ink-900">
                      <code className="rounded bg-navy-900/10 px-1.5 py-0.5 font-semibold">{item.token}</code>{" "}
                      <span className="text-ink-600">{item.label}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("top")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Hero</h2>
            <div className="mt-3 flex flex-col gap-3">
              <PhotoField
                id="hero-photo"
                label="Background photo"
                photo={content.hero.photo}
                photos={photoOptions}
                onSrcChange={(src) =>
                  patch("hero", { photo: { ...content.hero.photo, src } })
                }
                onAltChange={(alt) => patch("hero", { photo: { ...content.hero.photo, alt } })}
                onUploaded={addUpload}
              />
              <TextField
                id="hero-line-1"
                label="Location line"
                value={content.hero.line1}
                maxLength={100}
                onChange={(value) => patch("hero", { line1: value })}
              />
              <TextField
                id="hero-line-2"
                label="Second line"
                value={content.hero.line2}
                maxLength={100}
                onChange={(value) => patch("hero", { line2: value })}
              />
              <TextField
                id="hero-line-3"
                label="Third line"
                value={content.hero.line3}
                maxLength={100}
                onChange={(value) => patch("hero", { line3: value })}
              />
              <TextArea
                id="hero-intro"
                label="Intro paragraph"
                value={content.hero.intro}
                maxLength={500}
                onChange={(value) => patch("hero", { intro: value })}
              />
              <TextField
                id="hero-caption"
                label="Photo caption"
                value={content.hero.caption}
                maxLength={80}
                onChange={(value) => patch("hero", { caption: value })}
              />
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("stay")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Stay sheets</h2>
            <div className="mt-3 flex flex-col gap-3">
              <TextField
                id="sheets-heading"
                label="Section heading"
                value={content.sheets.heading}
                maxLength={80}
                onChange={(value) =>
                  update((current) => ({ ...current, sheets: { ...current.sheets, heading: value } }))
                }
              />
              {content.sheets.items.map((sheet, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-3 rounded-xl border border-navy-900/10 p-3"
                >
                  <p className="text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
                    Sheet {index + 1}
                  </p>
                  <TextField
                    id={`sheet-${index}-title`}
                    label="Title"
                    value={sheet.title}
                    maxLength={80}
                    onChange={(value) => patchSheet(index, { title: value })}
                  />
                  <TextArea
                    id={`sheet-${index}-body`}
                    label="Text"
                    value={sheet.body}
                    maxLength={800}
                    onChange={(value) => patchSheet(index, { body: value })}
                  />
                  <PhotoField
                    id={`sheet-${index}-photo`}
                    label="Photo"
                    photo={sheet.photo}
                    photos={photoOptions}
                    onSrcChange={(src) =>
                      patchSheet(index, { photo: { ...sheet.photo, src } })
                    }
                    onAltChange={(alt) => patchSheet(index, { photo: { ...sheet.photo, alt } })}
                    onUploaded={addUpload}
                  />
                </div>
              ))}
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("rates")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Rates ticket</h2>
            <div className="mt-3 flex flex-col gap-3">
              <TextField
                id="rates-heading"
                label="Heading"
                value={content.rates.heading}
                maxLength={80}
                onChange={(value) => patch("rates", { heading: value })}
              />
              <TextField
                id="rates-line-1"
                label="First line"
                value={content.rates.line1}
                maxLength={120}
                onChange={(value) => patch("rates", { line1: value })}
              />
              <TextField
                id="rates-line-2"
                label="Second line"
                value={content.rates.line2}
                maxLength={120}
                onChange={(value) => patch("rates", { line2: value })}
              />
              <TextArea
                id="rates-note"
                label="Ticket note"
                value={content.rates.note}
                maxLength={500}
                onChange={(value) => patch("rates", { note: value })}
              />
              <TextField
                id="rates-stub-caption"
                label="Price stub caption"
                value={content.rates.stubCaption}
                maxLength={60}
                onChange={(value) => patch("rates", { stubCaption: value })}
              />
              <TextArea
                id="rates-footer"
                label="Note under room rates"
                value={content.rates.footer}
                maxLength={300}
                onChange={(value) => patch("rates", { footer: value })}
              />
              <p className="text-xs leading-relaxed text-ink-600">
                The price ticket and the room tariff list fill from Rooms &amp; types and Rate plans.
              </p>
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("inside")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Inside the hotel</h2>
            <div className="mt-3 flex flex-col gap-3">
              <PhotoField
                id="inside-photo"
                label="Background photo"
                photo={content.inside.photo}
                photos={photoOptions}
                onSrcChange={(src) =>
                  patch("inside", { photo: { ...content.inside.photo, src } })
                }
                onAltChange={(alt) => patch("inside", { photo: { ...content.inside.photo, alt } })}
                onUploaded={addUpload}
              />
              <TextField
                id="inside-heading"
                label="Small heading"
                value={content.inside.heading}
                maxLength={80}
                onChange={(value) => patch("inside", { heading: value })}
              />
              <TextArea
                id="inside-title"
                label="Main line"
                value={content.inside.title}
                maxLength={600}
                onChange={(value) => patch("inside", { title: value })}
              />
              <TextArea
                id="inside-body"
                label="Paragraph"
                value={content.inside.body}
                maxLength={600}
                onChange={(value) => patch("inside", { body: value })}
              />
              <p className="text-xs leading-relaxed text-ink-600">
                The rate slips over the photo fill from Rate plans.
              </p>
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("around")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Around the hotel</h2>
            <div className="mt-3 flex flex-col gap-3">
              <TextField
                id="around-heading"
                label="Section heading"
                value={content.around.heading}
                maxLength={80}
                onChange={(value) =>
                  update((current) => ({ ...current, around: { ...current.around, heading: value } }))
                }
              />
              {content.around.items.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 rounded-xl border border-navy-900/10 p-3"
                >
                  <TextField
                    id={`around-${index}-figure`}
                    label="Figure"
                    value={item.figure}
                    maxLength={24}
                    onChange={(value) => patchAround(index, { figure: value })}
                  />
                  <TextField
                    id={`around-${index}-text`}
                    label="Text"
                    value={item.text}
                    maxLength={200}
                    onChange={(value) => patchAround(index, { text: value })}
                  />
                </div>
              ))}
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("faq")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">FAQ</h2>
            <div className="mt-3 flex flex-col gap-3">
              <TextField
                id="faq-heading"
                label="Section heading"
                value={content.faq.heading}
                maxLength={80}
                onChange={(value) =>
                  update((current) => ({ ...current, faq: { ...current.faq, heading: value } }))
                }
              />
              {content.faq.items.map((item, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-3 rounded-xl border border-navy-900/10 p-3"
                >
                  <p className="text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
                    Card {index + 1}
                  </p>
                  <TextField
                    id={`faq-${index}-topic`}
                    label="Tab label"
                    value={item.topic}
                    maxLength={30}
                    onChange={(value) => patchFaq(index, { topic: value })}
                  />
                  <TextField
                    id={`faq-${index}-question`}
                    label="Question"
                    value={item.question}
                    maxLength={140}
                    onChange={(value) => patchFaq(index, { question: value })}
                  />
                  <TextArea
                    id={`faq-${index}-answer`}
                    label="Answer"
                    value={item.answer}
                    maxLength={900}
                    onChange={(value) => patchFaq(index, { answer: value })}
                  />
                </div>
              ))}
            </div>
          </section>

          <section
            onFocusCapture={() => setActiveSection("contact")}
            className="rounded-2xl border border-navy-900/10 bg-cream-50 p-4 sm:p-5"
          >
            <h2 className="font-display text-lg font-bold text-ink-900">Visit card</h2>
            <div className="mt-3 flex flex-col gap-3">
              <PhotoField
                id="contact-photo"
                label="Background photo"
                photo={content.contact.photo}
                photos={photoOptions}
                onSrcChange={(src) =>
                  patch("contact", { photo: { ...content.contact.photo, src } })
                }
                onAltChange={(alt) => patch("contact", { photo: { ...content.contact.photo, alt } })}
                onUploaded={addUpload}
              />
              <TextField
                id="contact-heading"
                label="Heading"
                value={content.contact.heading}
                maxLength={80}
                onChange={(value) => patch("contact", { heading: value })}
              />
              {content.contact.rows.map((row, index) => (
                <div key={index} className="grid grid-cols-2 gap-2 rounded-xl border border-navy-900/10 p-3">
                  <TextField
                    id={`contact-${index}-label`}
                    label="Label"
                    value={row.label}
                    maxLength={30}
                    onChange={(value) => patchContactRow(index, { label: value })}
                  />
                  <TextField
                    id={`contact-${index}-value`}
                    label="Value"
                    value={row.value}
                    maxLength={60}
                    onChange={(value) => patchContactRow(index, { value: value })}
                  />
                </div>
              ))}
              <p className="text-xs leading-relaxed text-ink-600">
                Address and phone come from{" "}
                <Link href="/admin/hotel" className="font-semibold text-brass-700 underline underline-offset-2">
                  Hotel details
                </Link>
                .
              </p>
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-2 xl:sticky xl:top-6">
          <div className="overflow-hidden rounded-2xl border border-navy-900/10 bg-cream-50">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-900/10 px-3 py-2">
              <div className="flex items-center gap-1" role="group" aria-label="Preview size">
                <button
                  type="button"
                  aria-pressed={viewport === "desktop"}
                  onClick={() => setViewport("desktop")}
                  className={`h-9 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 ${
                    viewport === "desktop"
                      ? "bg-navy-900 text-cream-50"
                      : "text-ink-900 hover:bg-navy-900/5"
                  }`}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  aria-pressed={viewport === "phone"}
                  onClick={() => setViewport("phone")}
                  className={`h-9 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 ${
                    viewport === "phone"
                      ? "bg-navy-900 text-cream-50"
                      : "text-ink-900 hover:bg-navy-900/5"
                  }`}
                >
                  Phone
                </button>
              </div>
              <span className="text-xs text-ink-600">Live draft preview</span>
            </div>
            <div
              ref={paneRef}
              className="relative w-full overflow-hidden bg-navy-950/10"
              style={{ height: paneWidth > 0 ? frameHeight * scale : 320 }}
            >
              {paneWidth > 0 ? (
                <iframe
                  ref={iframeRef}
                  title="Website draft preview"
                  src={`/website-preview?rev=${previewRev}`}
                  onLoad={(event) =>
                    setFrameHash(event.currentTarget.contentWindow, activeSection)
                  }
                  style={{
                    width: frameWidth,
                    height: frameHeight,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left",
                    left: frameLeft,
                  }}
                  className="absolute top-0 border-0 bg-cream-50"
                />
              ) : null}
            </div>
          </div>
          <p className="text-xs leading-relaxed text-ink-600">
            The preview shows the saved draft. Publishing updates the public site immediately.
          </p>
        </div>
      </div>

      <Toast toast={toast} />
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  maxLength,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <input
        id={id}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </Field>
  );
}

function TextArea({
  id,
  label,
  value,
  maxLength,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  maxLength: number;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <textarea
        id={id}
        rows={3}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={textareaClass}
      />
    </Field>
  );
}

function PhotoField({
  id,
  label,
  photo,
  photos,
  onSrcChange,
  onAltChange,
  onUploaded,
}: {
  id: string;
  label: string;
  photo: { src: string; alt: string };
  photos: PhotoOption[];
  onSrcChange: (src: string) => void;
  onAltChange: (alt: string) => void;
  onUploaded: (asset: Upload) => void;
}) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Photo is larger than 5 MB.");
      event.target.value = "";
      return;
    }
    setUploading(true);
    setUploadError(null);
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await fetch("/api/admin/media", { method: "POST", body });
      const data = (await response.json().catch(() => null)) as
        | { asset?: Upload; error?: string }
        | null;
      if (!response.ok || !data?.asset) {
        setUploadError(data?.error ?? "Upload failed. Try again.");
        return;
      }
      onUploaded(data.asset);
      onSrcChange(`/api/media/${data.asset.id}`);
      setOpen(false);
    } catch {
      setUploadError("Upload failed. Check your connection.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-navy-900/10 p-3">
      <div className="flex items-start gap-3">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-cream-200">
          <Image src={photo.src} alt="" fill sizes="112px" className="object-cover" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink-900">{label}</p>
            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              className={`${btnGhostClass} h-9 px-3`}
            >
              {open ? "Close photos" : "Change photo"}
            </button>
          </div>
          <Field label="Alt text" htmlFor={`${id}-alt`}>
            <input
              id={`${id}-alt`}
              value={photo.alt}
              maxLength={200}
              onChange={(event) => onAltChange(event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      </div>

      {open ? (
        <div className="flex flex-col gap-3 border-t border-navy-900/10 pt-3">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((option) => (
              <button
                key={option.src}
                type="button"
                title={option.label}
                aria-label={`Use ${option.label}`}
                aria-pressed={photo.src === option.src}
                onClick={() => {
                  onSrcChange(option.src);
                  setOpen(false);
                }}
                className={`relative aspect-[4/3] overflow-hidden rounded-lg border-2 ${
                  photo.src === option.src
                    ? "border-brass-500"
                    : "border-transparent hover:border-navy-900/20"
                }`}
              >
                <Image src={option.src} alt="" fill sizes="120px" className="object-cover" />
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-upload`} className="text-[0.8125rem] font-semibold text-ink-900">
              Upload a new photo
            </label>
            <input
              id={`${id}-upload`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              disabled={uploading}
              className="text-sm text-ink-900 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-cream-50 hover:file:bg-navy-800 disabled:opacity-60"
            />
            <p className="text-xs text-ink-600">JPEG, PNG or WebP, up to 5 MB.</p>
            {uploading ? <p className="text-xs text-ink-600">Uploading…</p> : null}
            {uploadError ? (
              <p role="alert" className="text-xs font-medium text-danger-700">
                {uploadError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
