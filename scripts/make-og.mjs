// Draws the picture a link to the site shows in a group chat (1200 x 630). Run: node scripts/make-og.mjs
// The water is the same still the sign-in screen sits on (public/water.jpg, a frame of the intro clip).
import sharp from "sharp";

const W = 1200, H = 630;
const water = await sharp("public/water.jpg").resize(W, H, { fit: "cover", position: "top" }).blur(12).toBuffer();
const over = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0e1114" stop-opacity=".35"/><stop offset=".6" stop-color="#0e1114" stop-opacity=".9"/><stop offset="1" stop-color="#0e1114"/>
  </linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <text x="96" y="372" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="800" font-size="148" letter-spacing="-3" fill="#eef1f3">BAKE Pool</text>
  <rect x="100" y="196" width="120" height="12" rx="6" fill="#34c25a"/>
  <text x="100" y="446" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="400" font-size="40" fill="#98a2ab">Weekly picks, standings and eliminator</text>
</svg>`);
await sharp(water).composite([{ input: over }]).png({ compressionLevel: 9 }).toFile("public/og.png");
console.log("public/og.png written");
