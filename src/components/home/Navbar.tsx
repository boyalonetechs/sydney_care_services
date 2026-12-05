import CareHeartIcon from "./CareHeartIcon";

const BrandLogo = () => (
  <div className="flex items-center gap-2.5 select-none">
    <svg viewBox="0 0 44 48" className="w-9 h-10 shrink-0" fill="none">
      <circle cx="15" cy="11" r="4.5" fill="#1E5245" />
      <path
        d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
        fill="#1E5245"
      />
      <path
        d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
        fill="#9DBBAE"
      />
    </svg>
    <div className="flex flex-col leading-none">
      <span className="font-serif text-[26px] tracking-tight text-brand-dark font-normal">
        SIC
      </span>
      <span className="text-[9px] uppercase tracking-[0.14em] text-brand-muted mt-0.5 leading-[1.2]">
        Sydney Care
        <br />
        Services
      </span>
    </div>
  </div>
);

export default function Navbar() {
  return (
    <header className="w-full bg-white border-b border-black/[0.04]">
      <div className="max-w-[1240px] mx-auto px-6 md:px-12 h-20 flex items-center justify-between">
        <a href="#" aria-label="Home">
          <BrandLogo />
        </a>

        <nav className="hidden md:flex items-center gap-10 text-[14.5px] font-medium">
          <a
            href="#"
            className="text-brand-muted hover:text-brand-dark transition-colors"
          >
            Home
          </a>
          <a
            href="#about"
            className="text-brand-dark hover:opacity-80 transition-opacity"
          >
            About Us
          </a>
          <a
            href="#services"
            className="text-brand-dark hover:opacity-80 transition-opacity"
          >
            Services
          </a>
          <a
            href="#blog"
            className="text-brand-dark hover:opacity-80 transition-opacity"
          >
            Blog
          </a>
        </nav>

        <a
          href="#contact"
          className="inline-flex items-center gap-2.5 bg-brand-dark hover:bg-brand-darkHover text-white text-[13.5px] font-medium pl-4 pr-2.5 py-2 rounded-lg transition-colors shadow-xs"
        >
          <span>Contact Us</span>
          <span className="w-5 h-5 rounded bg-white text-brand-dark flex items-center justify-center">
            <CareHeartIcon className="w-3 h-3" />
          </span>
        </a>
      </div>
    </header>
  );
}
