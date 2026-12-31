import { cookies } from "next/headers";
import {
  CURRENCY_COOKIE,
  LOCALE_COOKIE,
  normalizeCurrency,
  normalizeLocale,
  type Currency,
  type Locale,
} from "@/lib/i18n";

export async function getServerPreferences(): Promise<{
  locale: Locale;
  currency: Currency;
}> {
  try {
    const cookieStore = await cookies();
    const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
    const currency = normalizeCurrency(cookieStore.get(CURRENCY_COOKIE)?.value);
    return { locale, currency };
  } catch {
    return { locale: "vi", currency: "VND" };
  }
}
