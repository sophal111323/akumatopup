import siteLogo from "@/public/akuma-ui.webp";
import CatalogImage from "@/components/CatalogImage";
import { SOCIAL_LINKS } from "@/lib/brand";
import Link from "next/link";
import { getPublicSettings } from "@/lib/publicData";

export default async function Footer() {
  const { logoUrl, supportEmail } = await getPublicSettings();
  const { telegram, tiktok } = SOCIAL_LINKS;

  return (
    <footer className="relative border-t-2 border-pink-500 bg-fox-card">
      <div className="h-2 w-full" style={{ background: "linear-gradient(90deg, #c9b200, #ffe600, #c9b200)" }} />
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="grid gap-6 grid-cols-2 lg:grid-cols-4">
          <div className="col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2.5 mb-2.5">
              <CatalogImage
                src={logoUrl === "/Akumatopup.png" ? siteLogo : logoUrl}
                width={56}
                height={56}
                alt="Akuma Topup Logo"
                className="h-11 sm:h-13 w-auto object-contain"
              />
              <span className="font-display text-lg font-black text-purple-950">
                Akuma<span className="text-purple-600">Topup</span>
              </span>
            </div>
            <p className="text-xs text-pink-600 leading-relaxed font-medium">
              ការបញ្ចូលទឹកប្រាក់ហ្គេមលឿនបំផុតនៅកម្ពុជា។ ការដឹកជញ្ជូនភ្លាមៗ ការទូទាត់មានសុវត្ថិភាព។
            </p>
            <div className="flex gap-2 mt-3">
              <a
                href={telegram.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Telegram"
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-pink-200 bg-pink-50 text-pink-500 transition-all hover:border-pink-400 hover:bg-pink-100 hover:text-pink-700"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21.198 2.433a2.242 2.242 0 0 0-1.022.215l-8.609 3.33c-2.068.8-4.133 1.598-5.724 2.21a405.15 405.15 0 0 1-2.349.88 2.252 2.252 0 0 0 .28 4.402l1.504.308c.256.053.515.068.78.044l.85-.082 1.65 4.78c.114.332.415.554.764.554h.43c.35 0 .65-.222.764-.556l.908-2.636 4.354 3.226a2.24 2.24 0 0 0 3.345-1.09l3.12-9.545a2.253 2.253 0 0 0-.8-2.44z" />
                </svg>
              </a>
              <a
                href={tiktok.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok"
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-pink-200 bg-pink-50 text-pink-500 transition-all hover:border-pink-400 hover:bg-pink-100 hover:text-pink-700 text-xs font-bold"
              >
                ♪
              </a>
            </div>
          </div>

          {/* Quick Links Column (Left) */}
          <div className="col-span-1">
            <h4 className="font-extrabold mb-2.5 text-xs uppercase tracking-wider text-pink-600">Quick Links</h4>
            <ul className="space-y-1.5 text-xs">
              {[
                { label: "ទំព័រដើម", href: "/" },
                { label: "ហ្គេមទាំងអស់", href: "/#games" },
                { label: "តាមដានការបញ្ជាទិញ", href: "/order" },
                { label: "FAQ", href: "/faq" },
                { label: "Blog", href: "/blog" },
              ].map((it) => (
                <li key={it.label}>
                  <Link href={it.href} className="text-pink-800/85 transition-colors hover:text-pink-600 font-semibold inline-block py-0.5">
                    {it.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Right Column: Payment & Support */}
          <div className="col-span-1 lg:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            {/* Payment */}
            <div>
              <h4 className="font-extrabold mb-2.5 text-xs uppercase tracking-wider text-pink-600">ការទូទាត់</h4>
              <ul className="space-y-1.5 text-xs">
                <li>
                  <span className="text-pink-800/85 font-semibold inline-block py-0.5">
                    KHQR &amp; ABA
                  </span>
                </li>
              </ul>
            </div>

            {/* Support */}
            <div>
              <h4 className="font-extrabold mb-2.5 text-xs uppercase tracking-wider text-pink-600">ជំនួយ</h4>
              <ul className="space-y-1.5 text-xs">
                <li>
                  <a href={telegram.href} target="_blank" rel="noopener noreferrer" className="text-pink-800/85 transition-colors hover:text-pink-600 font-semibold inline-block py-0.5">
                    Telegram: {telegram.label}
                  </a>
                </li>
                <li>
                  <a
                    href={tiktok.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-pink-800/85 transition-colors hover:text-pink-600 font-semibold inline-block py-0.5"
                  >
                    TikTok: {tiktok.label}
                  </a>
                </li>
                <li>
                  <a
                    href={SOCIAL_LINKS.facebook.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-pink-800/85 transition-colors hover:text-pink-600 font-semibold inline-block py-0.5"
                  >
                    Facebook: {SOCIAL_LINKS.facebook.label}
                  </a>
                </li>
                {supportEmail && (
                  <li>
                    <a href={`mailto:${supportEmail}`} className="text-pink-800/85 transition-colors hover:text-pink-600 font-semibold inline-block py-0.5 break-all">
                      {supportEmail}
                    </a>
                  </li>
                )}
                <li>
                  <a href={telegram.href} target="_blank" rel="noopener noreferrer" className="text-pink-800/85 transition-colors hover:text-pink-600 font-semibold inline-block py-0.5">
                    សេវាកម្ម ២៤/៧
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Section matching user reference screenshot */}
        <div className="mt-8 pt-6 border-t-2 border-purple-100 flex flex-col items-center gap-3 text-center">
          {/* Row 1: Payment methods inline */}
          <div className="flex items-center justify-center gap-2.5 sm:gap-3">
            <span className="text-xs sm:text-sm font-bold text-slate-800 tracking-normal">
              ទូទាត់តាមរយៈ
            </span>
            <div className="flex items-center gap-2">
              <CatalogImage
                src="/aba-badge.png"
                alt="ABA"
                width={70}
                height={40}
                className="h-6 sm:h-7 w-auto object-contain rounded-md transition-transform hover:scale-105"
              />
              <CatalogImage
                src="/khqr-logo.png"
                alt="KHQR"
                width={70}
                height={40}
                className="h-6 sm:h-7 w-auto object-contain rounded-md transition-transform hover:scale-105"
              />
            </div>
          </div>

          {/* Row 2: Developer credit */}
          <div className="pt-0.5">
            <a
              href="https://t.me/thephal"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium transition-all hover:opacity-90"
            >
              <span className="font-mono font-bold text-purple-500 transition-transform group-hover:scale-110">
                &lt;/&gt;
              </span>
              <span className="text-slate-600">Developed by</span>
              <span className="font-extrabold text-purple-600 transition-colors group-hover:text-purple-700 underline-offset-2 group-hover:underline">
                SakuraAPI
              </span>
            </a>
          </div>

          {/* Row 3: Copyright */}
          <div>
            <p className="text-xs font-medium text-slate-500">
              &copy; {new Date().getFullYear()} AkumaTopup. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
