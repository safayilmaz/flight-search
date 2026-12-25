"use client";

import { PageLink, useAddress } from "./navigation";

export function Menu() {
  const { pathname } = useAddress();
  const links = [
    {
      address: "/",
      title: "Demo",
      isCurrent: pathname === "/" || pathname.startsWith("/flights/"),
    },
    {
      address: "/how-it-works",
      title: "How it works",
      isCurrent: pathname === "/how-it-works",
    },
  ];

  return (
    <nav className="mx-auto flex w-full max-w-5xl gap-6 px-4">
      {links.map(({ address, title, isCurrent }) => (
        <PageLink
          key={address}
          address={address}
          aria-current={isCurrent ? "page" : undefined}
          // The first link is as wide as its bold text, so the second one does not move.
          className="press my-1.5 flex h-11 min-w-12 items-center decoration-red decoration-2 underline-offset-8 hover:underline aria-[current]:font-bold aria-[current]:underline"
        >
          {title}
        </PageLink>
      ))}
    </nav>
  );
}
