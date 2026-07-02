"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { checkEmailImageBaseUrl } from "@/lib/html";
import { formatPhoneDisplay } from "@/lib/phone";
import {
  buildSignatureHtml,
  getSignatureExportBlockers,
  type CustomField,
  type SignatureInput,
  WEBSITE_URL,
} from "@/lib/signature-html";
import { mergeWithDefaults, savePersisted, loadPersisted } from "@/lib/storage";

function newField(): CustomField {
  return { id: crypto.randomUUID(), key: "", value: "" };
}

export function SignatureApp() {
  /** After persisted settings are applied (avoids overwriting localStorage before load). */
  const [ready, setReady] = useState(false);
  const [input, setInput] = useState<SignatureInput>({
    firstName: "",
    middleName: "",
    lastName: "",
    jobTitle: "",
    phone1Country: "+972",
    phone1National: "",
    phone2Country: "+972",
    phone2National: "",
    email: "",
    linkedInUrl: "",
    customFields: [],
  });
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [assetBaseUrl, setAssetBaseUrl] = useState("");
  /** Ensures logo/img URLs are absolute when Image base URL is cleared (preview / copy). */
  const [pageOrigin, setPageOrigin] = useState("");
  useEffect(() => {
    setPageOrigin(
      typeof window !== "undefined" ? window.location.origin : "",
    );
  }, []);

  useEffect(() => {
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const persisted = loadPersisted();
      const merged = mergeWithDefaults(persisted, origin);
      setInput(merged.input);
      setTheme(merged.theme);
      setAssetBaseUrl(merged.assetBaseUrl || origin);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    savePersisted({
      input,
      theme,
      assetBaseUrl: assetBaseUrl.trim() || window.location.origin,
    });
  }, [ready, input, theme, assetBaseUrl]);

  /** Prefer saved Image base URL; else current origin so `Logo.gif` is never a broken `/Logo.gif` path. */
  const effectiveBase = useMemo(() => {
    const t = assetBaseUrl.trim().replace(/\/+$/, "");
    if (t) return t;
    return pageOrigin.replace(/\/+$/, "");
  }, [assetBaseUrl, pageOrigin]);

  const signatureHtml = useMemo(
    () => buildSignatureHtml(input, effectiveBase, theme),
    [input, effectiveBase, theme],
  );

  const imageBaseStatus = useMemo(
    () => checkEmailImageBaseUrl(effectiveBase),
    [effectiveBase],
  );

  const exportBlockers = useMemo(
    () => getSignatureExportBlockers(input),
    [input],
  );
  const valid = exportBlockers.length === 0;

  const phone1Preview = useMemo(
    () => formatPhoneDisplay(input.phone1Country, input.phone1National),
    [input.phone1Country, input.phone1National],
  );
  const phone2Preview = useMemo(
    () => formatPhoneDisplay(input.phone2Country, input.phone2National),
    [input.phone2Country, input.phone2National],
  );

  /**
   * Chrome/Safari autofill often updates the DOM without firing `change`, so
   * controlled inputs look filled while React state stays empty. `input`
   * catches most autofill/paste cases; keep `change` for normal typing.
   */
  const syncField =
    <K extends keyof SignatureInput>(key: K) =>
    (
      e:
        | React.ChangeEvent<HTMLInputElement>
        | React.FormEvent<HTMLInputElement>,
    ) => {
      const v = e.currentTarget.value;
      setInput((s) => (s[key] === v ? s : { ...s, [key]: v }));
    };

  const syncAssetBaseUrl = (
    e:
      | React.ChangeEvent<HTMLInputElement>
      | React.FormEvent<HTMLInputElement>,
  ) => {
    setAssetBaseUrl(e.currentTarget.value);
  };

  const addField = () => {
    setInput((s) => ({
      ...s,
      customFields: [...s.customFields, newField()],
    }));
  };

  const updateField = (id: string, patch: Partial<CustomField>) => {
    setInput((s) => ({
      ...s,
      customFields: s.customFields.map((f) =>
        f.id === id ? { ...f, ...patch } : f,
      ),
    }));
  };

  const removeField = (id: string) => {
    setInput((s) => ({
      ...s,
      customFields: s.customFields.filter((f) => f.id !== id),
    }));
  };

  const fieldClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-voltify focus:ring-2 focus:ring-voltify/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500";

  return (
    <div className="min-h-screen pb-16">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-8 sm:flex-row sm:justify-between sm:py-10">
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <Image
              src="/Logo.gif"
              alt="Voltify"
              width={1920}
              height={228}
              className="h-auto w-[min(280px,70vw)]"
              priority
              unoptimized
            />
            <p className="text-center text-sm text-slate-600 dark:text-slate-400 sm:text-left">
              Email Signature Generator
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === "dark" ? "Light mode" : "Dark mode"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-10">
        <div className="mb-10 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Build your Voltify signature
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Live preview updates as you type. Export uses table-based HTML with
            inline styles for broad email client support.
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-500">
            The LinkedIn link uses your profile URL when you add one below;
            otherwise it points to the Voltify company page. Website links to
            voltify.com.
          </p>
        </div>

        <div className="flex w-full flex-col gap-12 lg:gap-16">
          <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Details
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Required fields are marked. Latin first and last names should start
              with a capital letter; Hebrew and other scripts are fine as-is.
              Email and LinkedIn are optional but validated when filled. Images use
              absolute URLs from the base URL below.
            </p>

            <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-x-12">
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  First name *
                  <input
                    className={`${fieldClass} mt-1`}
                    value={input.firstName}
                    onChange={syncField("firstName")}
                    onInput={syncField("firstName")}
                    autoComplete="given-name"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Middle name
                  <input
                    className={`${fieldClass} mt-1`}
                    value={input.middleName}
                    onChange={syncField("middleName")}
                    onInput={syncField("middleName")}
                    autoComplete="additional-name"
                  />
                </label>
                </div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Last name *
                <input
                  className={`${fieldClass} mt-1`}
                  value={input.lastName}
                  onChange={syncField("lastName")}
                  onInput={syncField("lastName")}
                  autoComplete="family-name"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Job title *
                <input
                  className={`${fieldClass} mt-1`}
                  value={input.jobTitle}
                  onChange={syncField("jobTitle")}
                  onInput={syncField("jobTitle")}
                  autoComplete="organization-title"
                />
              </label>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Primary phone *
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Country code and national number (digits only). Shown formatted
                  in the signature — for example +972 (52) 249 1312, or +1 (415)
                  555-0199 when you use +1 with ten national digits (US/Canada).
                </p>
                <div className="mt-3 grid grid-cols-[minmax(0,108px)_1fr] gap-2">
                  <input
                    className={fieldClass}
                    value={input.phone1Country}
                    onChange={syncField("phone1Country")}
                    onInput={syncField("phone1Country")}
                    inputMode="tel"
                    placeholder="+972 or +1"
                    autoComplete="tel-country-code"
                  />
                  <input
                    className={fieldClass}
                    value={input.phone1National}
                    onChange={syncField("phone1National")}
                    onInput={syncField("phone1National")}
                    inputMode="numeric"
                    placeholder="522491312 or 4155550199"
                    autoComplete="tel-national"
                  />
                </div>
                {phone1Preview ? (
                  <p className="mt-2 font-mono text-xs text-slate-600 dark:text-slate-400">
                    Preview: {phone1Preview}
                  </p>
                ) : null}
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Second phone (optional)
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Same rules as primary (+972 or +1 with ten digits for
                  US/Canada).
                </p>
                <div className="mt-3 grid grid-cols-[minmax(0,108px)_1fr] gap-2">
                  <input
                    className={fieldClass}
                    value={input.phone2Country}
                    onChange={syncField("phone2Country")}
                    onInput={syncField("phone2Country")}
                    inputMode="tel"
                    placeholder="+972 or +1"
                  />
                  <input
                    className={fieldClass}
                    value={input.phone2National}
                    onChange={syncField("phone2National")}
                    onInput={syncField("phone2National")}
                    inputMode="numeric"
                    placeholder="5220000000"
                  />
                </div>
                {phone2Preview ? (
                  <p className="mt-2 font-mono text-xs text-slate-600 dark:text-slate-400">
                    Preview: {phone2Preview}
                  </p>
                ) : null}
                </div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Email (optional)
                  <input
                    className={`${fieldClass} mt-1`}
                    type="email"
                    value={input.email}
                    onChange={syncField("email")}
                    onInput={syncField("email")}
                    autoComplete="off"
                    name="voltify-signature-email"
                  />
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Not added to the signature link row (brand layout); still
                  validated if you fill it.
                </p>
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    LinkedIn profile URL (optional)
                    <input
                      className={`${fieldClass} mt-1 font-mono text-xs`}
                      type="url"
                      value={input.linkedInUrl}
                      onChange={syncField("linkedInUrl")}
                      onInput={syncField("linkedInUrl")}
                      placeholder="https://www.linkedin.com/in/your-profile"
                      autoComplete="url"
                    />
                  </label>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Leave empty to keep the LinkedIn link pointing to the
                    Voltify company page.
                  </p>
                </div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Image base URL (optional)
                  <input
                    className={`${fieldClass} mt-1 font-mono text-xs`}
                    value={assetBaseUrl}
                    onChange={syncAssetBaseUrl}
                    onInput={syncAssetBaseUrl}
                    placeholder="https://your-site.vercel.app"
                  />
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  The logo in copied HTML always uses a public{" "}
                  <code className="font-mono">https://</code>{" "}
                  <code className="font-mono">Logo.gif</code> URL. If this field
                  is empty, not HTTPS, or localhost, the signature uses{" "}
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    {WEBSITE_URL}/Logo.gif
                  </span>{" "}
                  so Gmail and Outlook can load the image. Set a custom base only
                  if you host the file on another site.
                </p>
                {!imageBaseStatus.ok ? (
                  <div
                    className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-200"
                    role="status"
                  >
                    {imageBaseStatus.reason === "missing" && (
                      <>
                        <strong className="font-semibold">Using default logo host.</strong>{" "}
                        The signature will point to{" "}
                        <code className="font-mono">
                          {WEBSITE_URL}/Logo.gif
                        </code>{" "}
                        in exported HTML.
                      </>
                    )}
                    {imageBaseStatus.reason === "not_https" && (
                      <>
                        <strong className="font-semibold">Using default logo host.</strong>{" "}
                        Non-HTTPS bases are not used in email; the logo URL falls
                        back to{" "}
                        <code className="font-mono">
                          {WEBSITE_URL}/Logo.gif
                        </code>
                        .
                      </>
                    )}
                    {imageBaseStatus.reason === "local_or_private" && (
                      <>
                        <strong className="font-semibold">Using default logo host.</strong>{" "}
                        localhost and private IPs are not reachable from mail
                        servers, so the logo URL in the signature is{" "}
                        <code className="font-mono">
                          {WEBSITE_URL}/Logo.gif
                        </code>{" "}
                        instead of this field.
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Custom fields
                </h3>
                <button
                  type="button"
                  onClick={addField}
                  className="text-sm font-medium text-voltify hover:underline"
                >
                  + Add row
                </button>
              </div>
              <div className="mt-3 space-y-3">
                {input.customFields.length === 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Optional key/value lines (e.g. Office, Time zone).
                  </p>
                )}
                {input.customFields.map((f) => (
                  <div
                    key={f.id}
                    className="flex flex-col gap-2 rounded-lg border border-slate-100 p-3 dark:border-slate-800 sm:flex-row sm:items-end"
                  >
                    <label className="block flex-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Label
                      <input
                        className={`${fieldClass} mt-1`}
                        value={f.key}
                        onChange={(e) =>
                          updateField(f.id, { key: e.currentTarget.value })
                        }
                        onInput={(e) =>
                          updateField(f.id, { key: e.currentTarget.value })
                        }
                      />
                    </label>
                    <label className="block flex-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Value
                      <input
                        className={`${fieldClass} mt-1`}
                        value={f.value}
                        onChange={(e) =>
                          updateField(f.id, { value: e.currentTarget.value })
                        }
                        onInput={(e) =>
                          updateField(f.id, { value: e.currentTarget.value })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => removeField(f.id)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-10 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              When the form is valid, copy the signature directly from the{" "}
              <a
                href="#signature-preview"
                className="font-medium text-voltify underline-offset-2 hover:underline"
              >
                Preview
              </a>{" "}
              below. See{" "}
              <a
                href="#install-guide"
                className="font-medium text-voltify underline-offset-2 hover:underline"
              >
                how to paste in Gmail / Outlook
              </a>
              .
            </p>
            {!valid && (
              <div
                className="mt-3 rounded-lg border border-amber-200 bg-amber-50/90 px-4 py-3 text-left text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100"
                role="status"
              >
                <p className="font-semibold text-amber-900 dark:text-amber-50">
                  Fix the following to enable export:
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {exportBlockers.map((b) => (
                    <li key={b.id}>{b.message}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section
            id="signature-preview"
            className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800/50 dark:bg-transparent dark:shadow-none sm:p-8 lg:p-10"
          >
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Preview
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Check the result in your real inbox before you roll it out.
                </p>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  <strong>Copy from the preview:</strong> Click on the signature text
                  below (name, links, logo). Select all (
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    ⌘A
                  </kbd>{" "}
                  or{" "}
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    Ctrl+A
                  </kbd>
                  ), then copy (
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    ⌘C
                  </kbd>{" "}
                  or{" "}
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    Ctrl+C
                  </kbd>
                  ). Only the signature is copied—no page background.
                </p>
              </div>
            </div>

            <div className="mt-6 w-full overflow-x-auto">
              <div className="flex w-full min-w-0 justify-start px-0 py-1">
                <div
                  className="flex min-w-0 flex-col items-start justify-start"
                  suppressHydrationWarning
                >
                  <div className="inline-block w-max max-w-full origin-top [zoom:1] min-[640px]:[zoom:1.08] min-[900px]:[zoom:1.18]">
                    <div
                      className="voltify-signature-host inline-block w-max max-w-full"
                      data-signature-theme={theme}
                      suppressHydrationWarning
                      dangerouslySetInnerHTML={{ __html: signatureHtml }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              id="install-guide"
              className="mt-10 space-y-6 rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/40 sm:p-8"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  How to add this signature
                </h3>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Click inside the <strong>Preview</strong> above, select all (
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    ⌘A
                  </kbd>{" "}
                  /{" "}
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    Ctrl+A
                  </kbd>
                  ), then copy (
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    ⌘C
                  </kbd>{" "}
                  /{" "}
                  <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-900">
                    Ctrl+C
                  </kbd>
                  ). Paste into your mail app&apos;s signature editor.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-900">
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-voltify">
                    Gmail
                  </h4>
                  <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    <li>
                      In Gmail, open the <strong>Quick settings</strong> menu (the
                      gear icon, top right) and choose{" "}
                      <strong>See all settings</strong>.
                    </li>
                    <li>
                      Stay on the <strong>General</strong> tab and scroll until you
                      see the <strong>Signature</strong> section (several sections
                      appear above it, such as language and undo send).
                    </li>
                    <li>
                      Click <strong>Create new</strong> to add a fresh signature,
                      or select an existing one in the drop-down if you want to
                      replace it. Type any <strong>signature name</strong> you like
                      (for example &quot;Voltify&quot; or &quot;Work&quot;) — only
                      you see it; it is how you pick this signature when you write
                      a new email.
                    </li>
                    <li>
                      Click inside the <strong>Preview</strong> on this page,
                      press <strong>Select All</strong> (
                      <kbd className="rounded border border-slate-300 bg-slate-100 px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">
                        ⌘A
                      </kbd>{" "}
                      on Mac or{" "}
                      <kbd className="rounded border border-slate-300 bg-slate-100 px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">
                        Ctrl+A
                      </kbd>{" "}
                      on Windows), then <strong>Copy</strong> (
                      <kbd className="rounded border border-slate-300 bg-slate-100 px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">
                        ⌘C
                      </kbd>{" "}
                      /{" "}
                      <kbd className="rounded border border-slate-300 bg-slate-100 px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">
                        Ctrl+C
                      </kbd>
                      ).
                    </li>
                    <li>
                      Click inside Gmail&apos;s large signature editor box and paste (
                      <kbd className="rounded border border-slate-300 bg-slate-100 px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">
                        ⌘V
                      </kbd>{" "}
                      /{" "}
                      <kbd className="rounded border border-slate-300 bg-slate-100 px-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">
                        Ctrl+V
                      </kbd>
                      ). If you are updating an old signature, select everything in
                      that box first, delete it, then paste once so Gmail does not
                      keep stale layout or images.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-white">
                        Scroll to the very bottom of the Settings page (past
                        Vacation responder and other sections) and click Save
                        changes.
                      </strong>{" "}
                      If you close Settings without saving, Gmail discards your
                      new signature.
                    </li>
                  </ol>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-600 dark:bg-slate-900">
                  <h4 className="text-sm font-semibold uppercase tracking-wide text-voltify">
                    Outlook (Windows)
                  </h4>
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    <li>
                      <strong>File</strong> → <strong>Options</strong> →{" "}
                      <strong>Mail</strong> → <strong>Signatures</strong>.
                    </li>
                    <li>
                      <strong>New</strong>, name it, paste. If paste looks wrong,
                      try copying from the <strong>Preview</strong> on this page.
                    </li>
                    <li>Save and choose it for new messages.</li>
                  </ol>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-600 dark:bg-slate-900">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Broken images in sent mail?
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  The logo must load from a public <code className="font-mono text-xs">https://</code>{" "}
                  URL. If your <strong>Image base URL</strong> is empty or not
                  suitable, the signature uses{" "}
                  <code className="font-mono text-xs">
                    {WEBSITE_URL}/Logo.gif
                  </code>{" "}
                  by default. After changing settings, copy the signature again
                  and save in Gmail. Recipients may tap &quot;Display
                  images&quot; once — that is normal.
                </p>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Website in the signature:{" "}
                  <a
                    href={WEBSITE_URL}
                    className="font-medium text-voltify underline-offset-2 hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {WEBSITE_URL}
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50/80 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-400">
        Made with love —{" "}
        <span className="font-medium text-slate-700 dark:text-slate-300">
          Igal Tal
        </span>
      </footer>
    </div>
  );
}
