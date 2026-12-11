import { BuyingGuide, CategoryCard, CategoryHero, SeriesShortcuts } from "@/components/categories";
import SectionHeading from "@/components/ui/SectionHeading";
import { storeCategories } from "@/data/categories";
import { useSEO } from "@/lib/seo";

const Categories = () => {
  useSEO({
    title: "Browse categories",
    description:
      "Explore anime figures by category: scale figures, nendoroids, plushies, VTuber merch, game collectibles and more.",
    path: "/categories",
  });

  return (
    <div className="bg-background min-h-screen">
      <CategoryHero />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <SectionHeading eyebrow="Explore the vault" title="Pick your figure flavour" />

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {storeCategories.map((category, index) => (
            <CategoryCard key={category.name} category={category} priority={index < 4} />
          ))}
        </div>
      </section>

      <SeriesShortcuts />
      <BuyingGuide />
    </div>
  );
};

export default Categories;
