import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { figureSeries } from "@/data/categories";
import SectionHeading from "@/components/ui/SectionHeading";

const SeriesShortcuts = () => (
  <section className="border-y border-slate-200 bg-white py-14 lg:py-16">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <SectionHeading eyebrow="Fandom first" title="Browse by series" />

      <div className="mt-8 flex flex-wrap gap-3">
        {figureSeries.map((series) => (
          <Link
            key={series.name}
            to={series.path}
            className="noEffect group hover:border-primary/30 hover:text-primary inline-flex items-center gap-2 rounded-full border border-gray-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-blue-50"
          >
            <span className="bg-primary h-2 w-2 rounded-full transition-transform group-hover:scale-125" />
            {series.name}
            <ArrowUpRight className="group-hover:text-primary h-3.5 w-3.5 text-gray-400 transition-colors" />
          </Link>
        ))}
      </div>
    </div>
  </section>
);

export default SeriesShortcuts;
