import yellowStar from "@/assets/images/yellow_star.png";

/** A row of yellow stars, one per star of rarity. */
export function RarityStars({ rarity }: { rarity: number }) {
  return (
    <div className="flex gap-0.5" role="img" aria-label={"★".repeat(rarity)}>
      {Array.from(
        {
          length: rarity,
        },
        (_, idx) => (
          <img
            key={idx}
            src={yellowStar.src}
            alt=""
            aria-hidden
            className="w-7"
          />
        ),
      )}
    </div>
  );
}
