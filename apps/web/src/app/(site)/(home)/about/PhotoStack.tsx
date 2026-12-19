"use client";

import Image from "next/image";
import { SwipeableCards } from "@daformat/react-swipeable-cards";

// Drop the files into apps/web/public/about/ and list them here (last entry is the top card).
const photos = [
  { src: "/about/1.jpg", caption: "Replace me" },
  { src: "/about/2.jpg", caption: "Replace me" },
  { src: "/about/3.jpg", caption: "Replace me" },
];

const cards = photos.map(({ src, caption }) => ({
  id: src,
  card: (
    <figure className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <Image src={src} alt={caption} width={600} height={750} sizes="(min-width: 640px) 320px, 80vw" draggable={false} className="aspect-[4/5] w-full object-cover" />
      <figcaption className="px-4 py-3 text-sm text-muted">{caption}</figcaption>
    </figure>
  ),
}));

export function PhotoStack() {
  return (
    <SwipeableCards.Root cards={cards} loop swipeStyle="sendToBack" sendToBackMargin={16} className="mx-auto mt-12 w-full max-w-xs" aria-label="Photos. Drag a card aside to see the next.">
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
        <SwipeableCards.SwipeLeftButton aria-label="Previous photo" className="rounded-full border border-border px-4 py-2 text-sm">←</SwipeableCards.SwipeLeftButton>
        <SwipeableCards.SwipeRightButton aria-label="Next photo" className="rounded-full border border-border px-4 py-2 text-sm">→</SwipeableCards.SwipeRightButton>
      </div>
    </SwipeableCards.Root>
  );
}
