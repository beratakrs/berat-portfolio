import { ArrowUpRight } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="border-t border-white/[0.08] py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <ul className="flex flex-row flex-wrap gap-5 text-sm text-[#9298A6]">
          <li>
            <a
              className="flex items-center gap-1 transition-colors hover:text-[#F4F4F6]"
              rel="noopener noreferrer"
              target="_blank"
              href="https://github.com/beratakrs"
            >
              <span>github</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </li>
          <li>
            <a
              className="flex items-center gap-1 transition-colors hover:text-[#F4F4F6]"
              rel="noopener noreferrer"
              target="_blank"
              href="https://www.linkedin.com/in/berat-akarsu-02b9bb223"
            >
              <span>linkedin</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </li>
        </ul>
        <p className="text-xs text-[#9298A6]">
          © {new Date().getFullYear()} Berat Akarsu
        </p>
      </div>
    </footer>
  )
}
