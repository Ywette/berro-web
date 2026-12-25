import Image from "next/image";
import type { ReactElement, ReactNode } from "react";

type PageHeroProps = {
  image: string | ReactElement;
  title: string;
  intro?: string;
  children?: ReactNode;
  compact?: boolean;
};

export function PageHero({ image, title, intro, children, compact }: PageHeroProps) {
  return (
    <header className="page-hero">
      {typeof image === "string" ? (
        <Image src={image} alt="" fill sizes="100vw" loading="eager" className="object-cover object-[62%_42%]" />
      ) : image}
      <div className="relative z-10">
        {children}
        <h1 className={compact ? "page-title compact" : "page-title"}>{title}</h1>
        {intro && <p className="mt-5 max-w-xl text-lg leading-snug text-ivory/95 sm:text-xl">{intro}</p>}
      </div>
    </header>
  );
}
