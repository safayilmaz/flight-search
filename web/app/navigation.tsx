// The Link of Next.js asks the web server for the next page, although the browser already has everything to show it.
// Prefetching does not solve this: it sends a request for every flight in the list, and a click before the answer still waits.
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

  // The new page has to be there before it can start at the top.
  flushSync(showAddress);
  window.scrollTo(0, 0);
}

// Next.js knows the address too. But when someone goes back after a reload, it waits for the web server first.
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

// A real link, so everything except a plain click is left to the browser, like opening a new tab.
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
