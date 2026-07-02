import {
  checkEmailImageBaseUrl,
  escapeHtml,
  normalizeBaseUrl,
} from "./html";
import {
  digitsForTel,
  formatPhoneDisplay,
  hasPrimaryPhone,
} from "./phone";

/** Brand blue for links and separators (matches minimal signature spec). */
export const VOLTIFY_BLUE = "#0040FF";
export const WEBSITE_URL = "https://voltify.com";
export const COMPANY_LINKEDIN_URL =
  "https://www.linkedin.com/company/justvoltify/";

/** Personal profile URL when set; otherwise company page. */
export function resolvedLinkedInHref(raw: string): string {
  const t = raw.trim();
  if (!t) return COMPANY_LINKEDIN_URL;
  const lower = t.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:")) {
    return COMPANY_LINKEDIN_URL;
  }
  if (/^https?:\/\//i.test(t)) return t;
  if (t.startsWith("//")) return `https:${t}`;
  return `https://${t}`;
}

/** Outer shell is full width so Gmail won’t wrap the reply beside the signature (`align="left"` on a table floats content). Inner table stays content-width. */
const PAD = "0";
/**
 * Hanken Grotesk (Google Fonts) — same visual language as FK Grotesk in brand
 * specs; FK is commercial and not bundled. Load via layout + download wrapper.
 */
const FONT_STACK =
  "'Hanken Grotesk',-apple-system,'SF Pro Text','Segoe UI',system-ui,sans-serif";

const NAME_TITLE_TRACKING = "-0.03em";
/** Name + title: 14px / medium; links: 12px / regular. */
const NAME_FONT_PX = 14;
const LINK_FONT_PX = 12;
const NAME_LINE_HEIGHT_PX = 20;
const LINK_LINE_HEIGHT_PX = 17;
/** Title colour — design reference. */
const TITLE_COLOR = "#999999";
/** Vertical rhythm (px): tight gap name↔title (14px is type size); 12 around links. */
const SPACE_NAME_TO_ROLE = 4;
const SPACE_ROLE_TO_LINKS = 12;
const SPACE_LINKS_TO_LOGO = 12;
/** Two-phone layout: gap between LinkedIn / Website row and phone row. */
const SPACE_LINKS_ROW_TO_PHONE = 6;
/** Logo height 14px; width from `public/Logo.gif` (1920×228, blue on black). */
const LOGO_H = 14;
const LOGO_SRC_W = 1920;
const LOGO_SRC_H = 228;
const LOGO_W = Math.round((LOGO_SRC_W * LOGO_H) / LOGO_SRC_H);
/** Link row: "/" horizontal padding each side. */
const SEP_PAD_X = 6;

/**
 * Bump whenever you replace files under public/. Gmail/CDNs cache by URL;
 * a new query forces a fresh fetch.
 */
/** Bump when logo files under public/ change. */
const SIGNATURE_IMAGE_CACHE_BUST = "sig-logo-gif-v1";

/**
 * Dark *signature* layout (white name, etc.) only when the preview wrapper has
 * `data-signature-theme="dark"`. Do **not** key off `html.dark` — that tracks
 * the app shell and can get out of sync with the preview box, or match when
 * the name row still reads as “light” (white on white).
 * Single `Logo.gif` in markup — many clients ignore `<style>`/media rules for
 * swapping assets; one URL keeps rendering predictable.
 */
function signatureAdaptiveStyleBlock(previewTheme: "light" | "dark"): string {
  const appDarkTheme = `
  .voltify-signature td.vf-outer{background-color:transparent!important;}
  .voltify-signature .vf-name span{color:#ffffff!important;}
  .voltify-signature .vf-title span{color:#a3a3a3!important;}
  .voltify-signature .vf-links a.vf-link{color:${VOLTIFY_BLUE}!important;}
  .voltify-signature .vf-links span.vf-sep{color:${VOLTIFY_BLUE}!important;}
  .voltify-signature td.vf-custom{color:#a3a3a3!important;}
  .voltify-signature td.vf-custom .vf-custom-k{color:#8f8f8f!important;}
  .voltify-signature td.vf-logo-wrap{background-color:transparent!important;}
  .voltify-signature td.vf-logo-wrap a.vf-logo-link{background-color:transparent!important;padding:0!important;border-radius:0!important;display:inline-block!important;line-height:0!important;}
  `.replace(/\s+/g, " ");
  const darkHostScoped =
    `.voltify-signature-host[data-signature-theme="dark"] ${appDarkTheme.trim()}`.replace(
      /\s+/g,
      " ",
    );
  if (previewTheme !== "dark") return "";
  return `<style type="text/css">${darkHostScoped}</style>`;
}

export type CustomField = { id: string; key: string; value: string };

export type SignatureInput = {
  firstName: string;
  middleName: string;
  lastName: string;
  jobTitle: string;
  phone1Country: string;
  phone1National: string;
  phone2Country: string;
  phone2National: string;
  email: string;
  /** Optional; when empty the LinkedIn row links to the company page. */
  linkedInUrl: string;
  customFields: CustomField[];
};

/** Latin names must not start with ASCII a–z; other scripts / empty pass. */
function latinNameStartsCapital(s: string): boolean {
  const t = s.trim();
  if (!t) return true;
  const c = t[0]!;
  if (c >= "a" && c <= "z") return false;
  return true;
}

function isOptionalEmailValid(email: string): boolean {
  const t = email.trim();
  if (!t) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(t);
}

function isOptionalWebUrl(raw: string): boolean {
  const t = raw.trim();
  if (!t) return true;
  try {
    const withProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
    const u = new URL(withProto);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export type SignatureBlocker = { id: string; message: string };

/** Human-readable reasons export buttons stay disabled. */
export function getSignatureExportBlockers(
  input: SignatureInput,
): SignatureBlocker[] {
  const out: SignatureBlocker[] = [];
  const req = (s: string) => s.trim().length > 0;

  if (!req(input.firstName)) {
    out.push({ id: "fn", message: "First name is required." });
  } else if (!latinNameStartsCapital(input.firstName)) {
    out.push({
      id: "fn-cap",
      message: "First name should start with a capital letter (e.g. Igal).",
    });
  }

  if (!req(input.lastName)) {
    out.push({ id: "ln", message: "Last name is required." });
  } else if (!latinNameStartsCapital(input.lastName)) {
    out.push({
      id: "ln-cap",
      message: "Last name should start with a capital letter (e.g. Merom).",
    });
  }

  if (req(input.middleName) && !latinNameStartsCapital(input.middleName)) {
    out.push({
      id: "mn-cap",
      message:
        "Middle name should start with a capital letter when it begins with a Latin letter.",
    });
  }

  if (!req(input.jobTitle)) {
    out.push({ id: "title", message: "Job title is required." });
  }

  if (!hasPrimaryPhone(input.phone1Country, input.phone1National)) {
    out.push({
      id: "phone",
      message:
        "Primary phone needs a country code and at least eight national digits (+1 needs ten digits for US/Canada).",
    });
  }

  if (!isOptionalEmailValid(input.email)) {
    out.push({
      id: "email",
      message: "Email looks invalid — fix it or clear the field.",
    });
  }

  if (!isOptionalWebUrl(input.linkedInUrl)) {
    out.push({
      id: "li",
      message:
        "LinkedIn URL does not look like a valid web address — fix it or clear the field.",
    });
  }

  return out;
}

export function isSignatureValid(input: SignatureInput): boolean {
  return getSignatureExportBlockers(input).length === 0;
}

/**
 * Email clients fetch `img` from a public URL. Relative paths and localhost
 * break after paste. When the given base is missing, not HTTPS, or
 * private/local, fall back to the production site (same file as `public/Logo.gif`).
 */
export function resolveLogoAssetBaseUrl(assetBaseUrl: string): string {
  const base = normalizeBaseUrl(assetBaseUrl.trim());
  if (checkEmailImageBaseUrl(base).ok) return base;
  return normalizeBaseUrl(WEBSITE_URL);
}

function phoneLinkSegment(
  country: string,
  national: string,
): { href: string; displayText: string } | null {
  if (!hasPrimaryPhone(country, national)) return null;
  const href = digitsForTel(country, national);
  if (!href) return null;
  const display = formatPhoneDisplay(country, national);
  if (!display) return null;
  return {
    href: escapeHtml(href),
    displayText: escapeHtml(display),
  };
}

export function buildSignatureHtml(
  input: SignatureInput,
  assetBaseUrl: string,
  /** Preview app theme only — exported HTML without `.voltify-signature-host` ignores dark rules. */
  previewTheme: "light" | "dark" = "light",
): string {
  const base = resolveLogoAssetBaseUrl(assetBaseUrl);
  const q = `?v=${SIGNATURE_IMAGE_CACHE_BUST}`;
  /** Brand GIF — blue wordmark on black (`public/Logo.gif`). */
  const logoSrc = `${base}/Logo.gif${q}`;

  const fn = escapeHtml(input.firstName.trim());
  const mn = input.middleName.trim();
  const ln = escapeHtml(input.lastName.trim());
  const middlePart = mn ? ` ${escapeHtml(mn)}` : "";
  const fullName = `${fn}${middlePart} ${ln}`;
  const title = escapeHtml(input.jobTitle.trim());

  const font = FONT_STACK;
  const linkStyle = `color:${VOLTIFY_BLUE};text-decoration:none;font-family:${font};font-size:${LINK_FONT_PX}px;font-weight:400;line-height:${LINK_LINE_HEIGHT_PX}px;letter-spacing:${NAME_TITLE_TRACKING};mso-line-height-rule:exactly;white-space:nowrap;`;
  const phoneLinkStyle = `${linkStyle}word-break:keep-all;`;
  const sepStyle = `color:${VOLTIFY_BLUE};font-family:${font};font-size:${LINK_FONT_PX}px;font-weight:400;line-height:${LINK_LINE_HEIGHT_PX}px;letter-spacing:${NAME_TITLE_TRACKING};padding:0 ${SEP_PAD_X}px;mso-line-height-rule:exactly;`;
  const linkClass = 'class="vf-link"';
  const nameTitleBase = `font-family:${font};font-size:${NAME_FONT_PX}px;font-weight:500;line-height:${NAME_LINE_HEIGHT_PX}px;letter-spacing:${NAME_TITLE_TRACKING};mso-line-height-rule:exactly;`;

  const linkedInHref = escapeHtml(resolvedLinkedInHref(input.linkedInUrl));
  const p1 = phoneLinkSegment(input.phone1Country, input.phone1National);
  const p2 = phoneLinkSegment(input.phone2Country, input.phone2National);
  const rawTel1 = digitsForTel(input.phone1Country, input.phone1National);
  const rawTel2 = digitsForTel(input.phone2Country, input.phone2National);
  /** Dedupe when both lines resolve to the same dial string (compare raw tel, not escaped HTML). */
  const p2ToShow =
    p2 && p1 && rawTel1 && rawTel2 && rawTel1 !== rawTel2 ? p2 : null;

  const websiteHref = escapeHtml(WEBSITE_URL);
  const slash = `<span class="vf-sep" style="${sepStyle}">/</span>`;
  const linkedInA = `<a ${linkClass} href="${linkedInHref}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">LinkedIn</a>`;
  const websiteA = `<a ${linkClass} href="${websiteHref}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">Website</a>`;
  const tdLinksBase = `padding:0;border:0;vertical-align:top;text-align:left;line-height:${LINK_LINE_HEIGHT_PX}px;mso-line-height-rule:exactly;`;

  const linkRows: string[] = [];
  if (!p1) {
    linkRows.push(
      `<tr><td class="vf-links" style="${tdLinksBase}">${linkedInA} ${slash} ${websiteA}</td></tr>`,
    );
  } else if (!p2ToShow) {
    const phoneText = p1.displayText.replace(/ /g, "&nbsp;");
    const phoneA = `<a ${linkClass} href="tel:${p1.href}" style="${phoneLinkStyle}">${phoneText}</a>`;
    linkRows.push(
      `<tr><td class="vf-links" style="${tdLinksBase}">${linkedInA} ${slash} ${websiteA} ${slash} ${phoneA}</td></tr>`,
    );
  } else {
    linkRows.push(
      `<tr><td class="vf-links" style="${tdLinksBase}">${linkedInA} ${slash} ${websiteA}</td></tr>`,
    );
    const phone1Text = p1.displayText.replace(/ /g, "&nbsp;");
    const phone2Text = p2ToShow.displayText.replace(/ /g, "&nbsp;");
    const phone1A = `<a ${linkClass} href="tel:${p1.href}" style="${phoneLinkStyle}">${phone1Text}</a>`;
    const phone2A = `<a ${linkClass} href="tel:${p2ToShow.href}" style="${phoneLinkStyle}">${phone2Text}</a>`;
    linkRows.push(
      `<tr><td class="vf-links vf-links-phone" style="${tdLinksBase}padding:${SPACE_LINKS_ROW_TO_PHONE}px 0 0 0;">${phone1A} ${slash} ${phone2A}</td></tr>`,
    );
  }

  const linksRow = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="vf-links-inner" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;border:0;">${linkRows.join("")}</table>`;

  const customRows = input.customFields
    .filter((f) => f.key.trim() && f.value.trim())
    .map(
      (f) => `
        <tr>
          <td class="vf-custom" style="padding:8px 0 0 0;border:0;font-family:${font};font-size:${LINK_FONT_PX}px;line-height:1.35;color:#999999;mso-line-height-rule:exactly;">
            <span class="vf-custom-k" style="font-weight:500;color:#666666;">${escapeHtml(f.key.trim())}:</span>
            ${escapeHtml(f.value.trim())}
          </td>
        </tr>`,
    )
    .join("");

  const logoBlock = `<a class="vf-logo-link" href="${websiteHref}" style="text-decoration:none;display:inline-block;line-height:0;margin:0;padding:0;">
        <img class="vf-logo-img" src="${escapeHtml(logoSrc)}" width="${LOGO_W}" height="${LOGO_H}" alt="Voltify" style="display:block;border:0;width:${LOGO_W}px;height:${LOGO_H}px;max-width:100%;margin:0;padding:0;line-height:0;" loading="eager" decoding="async" />
      </a>`;

  const adaptiveStyle = signatureAdaptiveStyleBlock(previewTheme);
  const tableHtml = `<!-- Voltify signature — content-width table; no align so following content goes below it. -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="voltify-signature" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;border:0;max-width:100%;">
  <tr>
    <td class="vf-outer" style="padding:${PAD};background-color:transparent;vertical-align:top;text-align:left;border:0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;border:0;">
        <tr>
          <td class="vf-name" style="padding:0 0 ${SPACE_NAME_TO_ROLE}px 0;border:0;${nameTitleBase}color:#000000;">
            <span style="display:block;color:#000000;">${fullName}</span>
          </td>
        </tr>
        <tr>
          <td class="vf-title" style="padding:0 0 ${SPACE_ROLE_TO_LINKS}px 0;border:0;${nameTitleBase}color:${TITLE_COLOR};">
            <span style="display:block;">${title}</span>
          </td>
        </tr>
        <tr>
          <td class="vf-links" style="padding:0;border:0;vertical-align:top;text-align:left;line-height:${LINK_LINE_HEIGHT_PX}px;mso-line-height-rule:exactly;">
            ${linksRow}
          </td>
        </tr>
        ${customRows}
        <tr>
          <td class="vf-logo-wrap" style="padding:${SPACE_LINKS_TO_LOGO}px 0 0 0;background-color:transparent;vertical-align:top;text-align:left;line-height:0;mso-line-height-rule:exactly;border:0;">
            ${logoBlock}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
  return `${adaptiveStyle}\n${tableHtml}`;
}

/** Full document for downloaded .html so opening in a browser loads Hanken. */
export function wrapSignatureHtmlForDownload(fragment: string): string {
  const googleHanken =
    "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500&display=swap";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
<link href="${googleHanken}" rel="stylesheet"/>
<title>Voltify signature</title>
</head>
<body style="margin:0;background:#ffffff;padding:24px;">
${fragment}
</body>
</html>`;
}

export function downloadFilename(input: SignatureInput): string {
  const first = input.firstName.trim().toLowerCase().replace(/\s+/g, "_");
  const last = input.lastName.trim().toLowerCase().replace(/\s+/g, "_");
  const safe = (s: string) => {
    const t = s.replace(/[/\\?%*:|"<>]/g, "").replace(/\s+/g, "_");
    return t || "name";
  };
  return `${safe(first)}_${safe(last)}_signature.html`;
}
