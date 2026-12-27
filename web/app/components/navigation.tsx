// Not the Link of Next.js: it asks the web server for every page, so a click has to wait
// Prefetching does not help, because a click before its answer still waits
import { usePathname, useSearchParams } from "next/navigation";
import { type ComponentProps, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

const changeEvent = "addresschange";

export function openAddress(address: string, state?: { isFromList: boolean }) {
  const { pathname, search } = window.location;
  window.history[address === pathname + search ? "replaceState" : "pushState"](
    state,
    "",
    address,
  );
  const showAddress = () => window.dispatchEvent(new Event(changeEvent));
  if (pathname === window.location.pathname) {
    showAddress();
    return;
  }

  // The new page has to be there before it can start at the top
  flushSync(showAddress);
  window.scrollTo(0, 0);
}

// Not only from Next.js: after a reload, going back would wait for the web server
export function useAddress() {
  const firstAddress = `${usePathname()}?${useSearchParams()}`;
  const [pathname, query] = useSyncExternalStore(
    subscribe,
    readAddress,
    () => firstAddress,
  ).split("?");
  return { pathname, query };
}

function subscribe(onChange: () => void) {
  const events = [changeEvent, "popstate"];
  events.forEach((name) => window.addEventListener(name, onChange));
  return () =>
    events.forEach((name) => window.removeEventListener(name, onChange));
}

function readAddress() {
  const { pathname, search } = window.location;
  return `${pathname}?${new URLSearchParams(search)}`;
}

// A real link, so the browser handles everything except a plain click
export function PageLink({
  address,
  onOpen = openAddress,
  ...link
}: ComponentProps<"a"> & {
  address: string;
  onOpen?: (address: string) => void;
}) {
  return (
    <a
      {...link}
      href={address}
      onClick={(event) => {
        const { ctrlKey, metaKey, shiftKey, altKey } = event;
        if (!ctrlKey && !metaKey && !shiftKey && !altKey) {
          event.preventDefault();
          onOpen(address);
        }
      }}
    />
  );
}
