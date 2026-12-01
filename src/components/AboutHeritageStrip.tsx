export function AboutHeritageStrip() {
  const guilds = [
    {
      title: 'Jaipur Brass & Moorti Mohalla',
      detail:
        'Lost-wax brass idols, Pancharti lamps, and temple thalis cast by fifth-generation artisans in Old Jaipur.',
    },
    {
      title: 'Bikaner Meenakari & Enamel',
      detail:
        'Hand-embossed keepsake chests and royal enamelware finished with natural crimson, cobalt, and gold tones.',
    },
    {
      title: 'Jodhpur & Sanganer Crafts',
      detail:
        'Hand-pierced jali lanterns, quartz blue pottery, and zari brocade textiles delivered safely across India.',
    },
  ];

  return (
    <section
      id="about-heritage"
      className="border-t border-[#D4A64A]/40 bg-[#FBF5E9] py-10"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A67926]">
            Our Heritage &amp; Artisans
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#5C141B]">
            Crafted with Devotion in the Heart of Rajasthan
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {guilds.map((guild) => (
            <div
              key={guild.title}
              className="rounded-xl border border-[#DFC9A6] bg-[#FCF8F0] p-5"
            >
              <h3 className="font-display text-xl font-bold text-[#5C141B]">
                {guild.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6B4D40]">
                {guild.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
