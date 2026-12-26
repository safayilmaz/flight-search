import { readFileSync } from "node:fs";
import { join } from "node:path";
import { colors } from "../theme";

const css = readFileSync(join(__dirname, "../../web/app/globals.css"), "utf8");

test.each(Object.entries(colors))(
  "has the same %s as the website",
  (name, color) => {
    const webName = name.replace(/[A-Z]/g, "-$&").toLowerCase();
    const [, webColor] =
      css.match(new RegExp(`--color-${webName}: (.+);`)) ?? [];
    expect(color.toLowerCase()).toBe(webColor);
  },
);
