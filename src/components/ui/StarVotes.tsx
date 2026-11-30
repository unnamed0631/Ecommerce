import { Star } from "lucide-react";
import { ratingStats } from "@/helper/functions";
import type { Product } from "@/types";

const StarVotes = ({ product }: { product: Product }) => {
  const { average, votes } = ratingStats(product.ratings);

  return (
    <div className="mb-2 flex items-center">
      <div className="flex items-center">
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            className={`h-4 w-4 ${i < Math.floor(average) ? "text-yellow-400" : "text-gray-300"}`}
            fill="currentColor"
            strokeWidth={0}
          />
        ))}
      </div>
      <span className="ml-1 text-xs text-gray-500">({votes})</span>
    </div>
  );
};

export default StarVotes;
