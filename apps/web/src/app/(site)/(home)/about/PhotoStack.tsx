"use client";

import Image from "next/image";
import { SwipeableCards } from "@daformat/react-swipeable-cards";

// Smaller copies (720x900, WebP) of the photos in apps/web/public/about/: photos here are sent as they are. The last entry is the top card.
const photos = [
  { src: "/about/small/IMG_3390.webp", caption: "Volunteering at the Chicago Marathon" },
  { src: "/about/small/marchingillini.webp", caption: "Quad Day with the Marching Illini" },
  { src: "/about/small/IMG_1836.webp", caption: "Among the redwoods" },
  { src: "/about/small/IMG_9856.webp", caption: "Smoked Sausage Gumbo" },
  // { src: "/about/small/IMG_7626.webp", caption: "Solar car in the shop" },
  { src: "/about/small/delos.webp", caption: "Illini Solar Car" },
  { src: "/about/small/IMG_9495.webp", caption: "100th Macy's Thanksgiving Day Parade" },
  { src: "/about/small/4599067971692794308.webp", caption: "Grainger Engineering" },
];

const cards = photos.map(({ src, caption }) => ({
  id: src,
  card: (
    <figure className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <Image src={src} alt={caption} width={600} height={750} unoptimized draggable={false} className="aspect-[4/5] w-full object-cover" />
      <figcaption className="px-4 py-3 text-sm text-muted">{caption}</figcaption>
    </figure>
  ),
}));

export function PhotoStack() {
  return (
    <SwipeableCards.Root cards={cards} loop swipeStyle="sendToBack" sendToBackMargin={16} className="mx-auto w-full max-w-xs" aria-label="Photos. Drag a card aside to see the next.">
      <SwipeableCards.Cards visibleStackLength={3} className="relative grid touch-none select-none">
        {(stack) =>
          stack.map((card) => (
            <SwipeableCards.CardWrapper
              key={card.id}
              card={card}
              className="pointer-events-none origin-top transition-[scale,translate] duration-300 [grid-area:1/1] [scale:calc(1_-_min(var(--stack-index0),3)_*_0.05)] [translate:0_calc(min(var(--stack-index0),3)*-12px)] data-[swipeable-cards-top-card=true]:pointer-events-auto data-[swipeable-cards-top-card=true]:cursor-grab data-[swipeable-cards-top-card=true]:active:cursor-grabbing"
            />
          ))
        }
      </SwipeableCards.Cards>
      <div className="mt-6 flex justify-center gap-4">
        <SwipeableCards.SwipeLeftButton aria-label="Previous photo" className="inline-flex size-11 items-center justify-center rounded-full border border-border-strong text-sm">←</SwipeableCards.SwipeLeftButton>
        <SwipeableCards.SwipeRightButton aria-label="Next photo" className="inline-flex size-11 items-center justify-center rounded-full border border-border-strong text-sm">→</SwipeableCards.SwipeRightButton>
      </div>
    </SwipeableCards.Root>
  );
}
