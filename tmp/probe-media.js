"use strict";
/* Exploratory probe: per-route image weight, intrinsic vs displayed size, lazy attrs. */
const { chromium } = require("/opt/appjet/browser/node_modules/playwright");

const ORIGINS = {
  ar: "https://auditdose.pages.dev",
  en: "https://auditdose-en.pages.dev"
};
const ROUTES = ["/", "/learn/", "/videos/", "/standards/", "/library/", "/reference/",
  "/calculators/", "/itemexam/", "/map/", "/reviewroom/", "/appliedcases/", "/socpaclinic/"];

(async () => {
  const browser = await chromium.launch();
  const out = [];
  for (const [loc, origin] of Object.entries(ORIGINS)) {
    for (const route of ROUTES) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      try {
        await page.goto(origin + route, { waitUntil: "load", timeout: 45000 });
        await page.waitForTimeout(2500);
        const data = await page.evaluate(() => {
          const rt = performance.getEntriesByType("resource")
            .filter(e => e.initiatorType === "img" || /\.(webp|png|jpe?g|gif|avif|svg)(\?|$)/i.test(e.name))
            .map(e => ({ url: e.name, transfer: e.transferSize, encoded: e.encodedBodySize, decoded: e.decodedBodySize }));
          const imgs = Array.from(document.images).map(img => {
            const r = img.getBoundingClientRect();
            return {
              url: img.currentSrc || img.src,
              natW: img.naturalWidth, natH: img.naturalHeight,
              dispW: Math.round(r.width), dispH: Math.round(r.height),
              top: Math.round(r.top + window.scrollY),
              loading: img.getAttribute("loading"),
              decoding: img.getAttribute("decoding"),
              fetchpriority: img.getAttribute("fetchpriority"),
              srcset: img.getAttribute("srcset"),
              sizes: img.getAttribute("sizes"),
              hasW: img.hasAttribute("width"), hasH: img.hasAttribute("height"),
              cls: img.className || ""
            };
          });
          const posters = Array.from(document.querySelectorAll("video[poster]")).map(v => {
            const r = v.getBoundingClientRect();
            return { url: v.poster, dispW: Math.round(r.width), dispH: Math.round(r.height), top: Math.round(r.top + window.scrollY), loading: v.getAttribute("loading") };
          });
          const bgs = [];
          for (const el of document.querySelectorAll("*")) {
            const bg = getComputedStyle(el).backgroundImage;
            if (bg && bg !== "none" && bg.includes("url(")) {
              const r = el.getBoundingClientRect();
              bgs.push({ url: bg.slice(bg.indexOf("url(") + 4, bg.lastIndexOf(")")).replace(/["']/g, ""), dispW: Math.round(r.width), dispH: Math.round(r.height) });
            }
          }
          return { rt, imgs, posters, bgs, vw: innerWidth, vh: innerHeight };
        });
        const imgBytes = data.rt.reduce((s, e) => s + (e.transfer || 0), 0);
        out.push({ loc, route, imgCount: data.rt.length, imgBytes, imgs: data.imgs, posters: data.posters, bgs: data.bgs, vh: data.vh, rt: data.rt });
        console.log(`${loc} ${route.padEnd(15)} imgs=${String(data.rt.length).padStart(3)} bytes=${String(imgBytes).padStart(9)} domImg=${data.imgs.length} poster=${data.posters.length} bg=${data.bgs.length}`);
      } catch (e) {
        console.log(`${loc} ${route} FAILED ${e.message.split("\n")[0]}`);
      }
      await ctx.close();
    }
  }
  await browser.close();
  require("fs").writeFileSync("/tmp/media-probe.json", JSON.stringify(out, null, 1));
  console.log("\nwrote /tmp/media-probe.json");
})();
