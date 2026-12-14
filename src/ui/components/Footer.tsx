import { useI18n } from '../../i18n/context'
import { LINKS } from '../links'
import { ExternalLink } from './ExternalLink'

export function Footer() {
  const { t } = useI18n()
  return (
    <footer className="border-t-2 border-line px-5 py-8 text-base text-ink-soft sm:px-10 wide:px-16">
      <div className="max-w-[46rem] space-y-3">
        <p>{t.footer.line}</p>
        <ul className="flex flex-wrap gap-x-8 gap-y-2 text-ink">
          <li>
            <ExternalLink href={LINKS.repo}>{t.footer.repo}</ExternalLink>
          </li>
          <li>
            <ExternalLink href={LINKS.newIssueChooser}>{t.footer.issues}</ExternalLink>
          </li>
        </ul>
      </div>
    </footer>
  )
}
