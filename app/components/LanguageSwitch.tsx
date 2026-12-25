'use client'

import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export function LanguageSwitch() {
  const { locale, setLocale } = useLanguage()
  const label = UI_COPY[locale].nav.languageSwitchLabel

  return (
    <div
      className="lang-switch"
      role="group"
      aria-label={label}
      data-active={locale}
    >
      <span className="lang-switch-thumb" aria-hidden="true" />
      <button
        type="button"
        className="lang-switch-opt"
        data-lang="en"
        aria-pressed={locale === 'en'}
        onClick={() => setLocale('en')}
      >
        EN
      </button>
      <button
        type="button"
        className="lang-switch-opt"
        data-lang="tr"
        aria-pressed={locale === 'tr'}
        onClick={() => setLocale('tr')}
      >
        TR
      </button>
    </div>
  )
}
