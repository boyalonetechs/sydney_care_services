const PRIVACY_RIGHTS = [
  {
    icon: "/rights/icon-file-document.svg",
    iconWidth: 20,
    iconHeight: 28,
    text: "Access and review the personal and health information we hold about you.",
  },
  {
    icon: "/rights/icon-compose.svg",
    iconWidth: 32,
    iconHeight: 32,
    text: "Request corrections to any inaccurate or incomplete information.",
  },
  {
    icon: "/rights/icon-hand-withdraw.svg",
    iconWidth: 32,
    iconHeight: 32,
    text: "Withdraw consent for data sharing, subject to legal and medical limitations.",
  },
  {
    icon: "/rights/icon-request-scale.svg",
    iconWidth: 32,
    iconHeight: 32,
    text: "Request deletion of your data where applicable.",
  },
];

export default function RightsContentSection() {
  return (
    <main className="w-full bg-brand-cream pb-16 pt-14 sm:pb-20 sm:pt-16 lg:pb-[73px] lg:pt-[110px]">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 xl:px-[70px]">
        <div className="mx-auto max-w-[899px]">
          <h1 className="text-center text-[42px] leading-[1.1] font-semibold text-brand-dark sm:text-[52px] lg:text-[64px] lg:leading-[72px]">
            Your Rights
          </h1>
        </div>

        <div className="mx-auto mt-10 max-w-[899px] overflow-hidden rounded-[20px] bg-stone-200 lg:mt-[60px]">
          <img
            src="/rights/hero.jpg"
            alt="Two people shaking hands across a desk in a bright office while a colleague watches"
            width={899}
            height={570}
            className="aspect-[899/570] w-full object-cover"
          />
        </div>

        <div className="mx-auto mt-10 max-w-[899px] lg:mt-10">
          <p className="text-[17px] leading-[1.6] font-normal text-black/70 sm:text-[20px] lg:text-[24px] lg:leading-8">
            You have the right to access the information we hold about you,
            request corrections if your data is inaccurate, and ask us to delete
            your data if it&apos;s no longer necessary for us to keep it. You can
            also withdraw your consent for marketing communications at any time
            by adjusting your preferences in the app or contacting our privacy
            team.
          </p>

          <p className="mt-[30px] text-[17px] leading-[1.6] font-normal text-black/70 sm:text-[20px] lg:text-[24px] lg:leading-8">
            To make a data request, simply email us at
            privacy@[yourdomain].com. We’ll respond promptly.
          </p>

          <ul className="mt-8 flex flex-col gap-5 lg:mt-8">
            {PRIVACY_RIGHTS.map((item) => (
              <li key={item.text} className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center">
                  <img
                    src={item.icon}
                    alt=""
                    width={item.iconWidth}
                    height={item.iconHeight}
                    className="shrink-0"
                  />
                </span>
                <span className="text-[17px] leading-[1.6] font-normal text-black/70 sm:text-[20px] lg:text-[24px] lg:leading-8">
                  {item.text}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-[30px] text-[20px] leading-[1.4] font-normal text-brand-dark sm:text-[24px] lg:text-[28px] lg:leading-9">
            Command: To exercise any of these rights, contact us at
            privacy@gmail.com
          </p>
        </div>
      </div>
    </main>
  );
}
