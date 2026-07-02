import { checkEmailImageBaseUrl } from "./html";
import type { SignatureInput } from "./signature-html";

const STORAGE_KEY = "voltify-signature-generator:v2";

export type PersistedState = {
  input: SignatureInput;
  theme: "light" | "dark";
  assetBaseUrl: string;
};

const defaultInput: SignatureInput = {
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
};

type LegacyInput = Partial<SignatureInput> & {
  phone?: string;
};

function migrateLegacyInput(raw: LegacyInput | undefined): Partial<SignatureInput> {
  if (!raw) return {};
  const next: Partial<SignatureInput> = {};

  const phone = raw.phone;
  if (
    phone &&
    typeof phone === "string" &&
    !String(raw.phone1National ?? "").trim()
  ) {
    const d = phone.replace(/\D/g, "");
    if (d.startsWith("972") && d.length >= 11) {
      next.phone1Country = "+972";
      next.phone1National = d.slice(3);
    } else if (d.startsWith("1") && d.length >= 11) {
      next.phone1Country = "+1";
      next.phone1National = d.slice(1);
    } else if (d.length >= 7) {
      next.phone1Country = "+972";
      next.phone1National = d;
    }
  }

  if (!next.phone1Country && !String(raw.phone1Country ?? "").trim()) {
    next.phone1Country = "+972";
  }
  if (!next.phone2Country && !String(raw.phone2Country ?? "").trim()) {
    next.phone2Country = "+972";
  }

  return next;
}

function stripLegacyFields(
  obj: Record<string, unknown> | undefined,
): Partial<SignatureInput> {
  if (!obj) return {};
  const { phone, ...rest } = obj;
  void phone;
  return rest as Partial<SignatureInput>;
}

export function loadPersisted(): Partial<PersistedState> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return loadLegacyV1();
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return null;
  }
}

function loadLegacyV1(): Partial<PersistedState> | null {
  try {
    const raw = window.localStorage.getItem("voltify-signature-generator:v1");
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return null;
  }
}

export function savePersisted(state: PersistedState): void {
  if (typeof window === "undefined") return;
  try {
    const withoutEmail: PersistedState = {
      ...state,
      input: { ...state.input, email: "" },
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutEmail));
  } catch {
    /* ignore quota */
  }
}

/** Set in Vercel / .env so local dev still exports Gmail-safe image URLs. */
function configuredPublicImageOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SIGNATURE_IMAGE_ORIGIN?.trim();
  if (!raw) return null;
  const t = raw.replace(/\/+$/, "");
  return checkEmailImageBaseUrl(t).ok ? t : null;
}

/**
 * Prefer a saved public https base; else the current site origin if public;
 * else NEXT_PUBLIC_SIGNATURE_IMAGE_ORIGIN. Avoids stuck localhost in
 * localStorage when you reopen the deployed app.
 */
export function resolveAssetBaseUrl(
  persisted: string | undefined,
  origin: string,
): string {
  const p = persisted?.trim().replace(/\/+$/, "") ?? "";
  const o = origin.trim().replace(/\/+$/, "");
  const canon = configuredPublicImageOrigin();

  if (p && checkEmailImageBaseUrl(p).ok) return p;
  if (o && checkEmailImageBaseUrl(o).ok) return o;
  if (canon) return canon;
  if (p) return p;
  if (o) return o;
  return "";
}

export function mergeWithDefaults(
  partial: Partial<PersistedState> | null,
  origin: string,
): PersistedState {
  const raw = partial?.input as (LegacyInput & Record<string, unknown>) | undefined;
  const migrated = migrateLegacyInput(raw);
  const stripped = stripLegacyFields(raw);
  const input: SignatureInput = {
    ...defaultInput,
    ...stripped,
    ...migrated,
    customFields: Array.isArray(partial?.input?.customFields)
      ? partial!.input!.customFields
      : [],
    /** Optional; not restored from storage (privacy + avoid stale autofill). */
    email: "",
  };

  if (!input.phone1Country.trim()) input.phone1Country = "+972";
  if (!input.phone2Country.trim()) input.phone2Country = "+972";

  return {
    input,
    theme: partial?.theme === "dark" ? "dark" : "light",
    assetBaseUrl: resolveAssetBaseUrl(partial?.assetBaseUrl, origin),
  };
}
