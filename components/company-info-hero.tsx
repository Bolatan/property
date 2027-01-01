type CompanyInfoHeroProps = {
  title: string;
  description: string;
  image: '/hero/lagos-residential.jpg' | '/hero/lagos-skyline.jpg';
};

export default function CompanyInfoHero({ title, description, image }: CompanyInfoHeroProps) {
  return (
    <section className="oik-media-hero relative isolate overflow-hidden px-4 pb-20 pt-32 sm:px-6 lg:px-8 lg:pb-28 lg:pt-40">
      <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${image}')` }} />
      <div aria-hidden="true" className="oik-hero-overlay--uniform pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-7xl text-center">
        <div className="oik-hero-copy mx-auto max-w-3xl">
          <h1 className="font-display text-4xl font-semibold sm:text-5xl lg:text-6xl">{title}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white">{description}</p>
        </div>
      </div>
    </section>
  );
}
