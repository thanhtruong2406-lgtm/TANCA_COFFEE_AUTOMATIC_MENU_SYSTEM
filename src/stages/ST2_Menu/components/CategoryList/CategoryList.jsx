import CategoryCard from "../CategoryCard/CategoryCard.jsx";

function CategoryList({ categories = [], onSelectCategory }) {
  return (
    <div
      className="
        mx-auto flex flex-wrap justify-center
        w-full max-w-[890px]

        gap-3 lg:gap-4

        mt-4
        px-2
      "
    >
      {categories.map((category) => (
        <div
          key={category.id}
          className="w-[calc(50%-0.375rem)] sm:w-[calc(33.333%-0.5rem)] lg:w-[132px]"
        >
          <CategoryCard
            category={category}
            onClick={onSelectCategory}
          />
        </div>
      ))}
    </div>
  );
}

export default CategoryList;