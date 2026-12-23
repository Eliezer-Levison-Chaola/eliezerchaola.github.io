const fs = require("fs");
const FROM_YEAR = 2018;   // older records are skipped to keep the file small
const crops = [["Groundnuts", /groundnut/i], ["Soya beans", /soya ?bean|soybean/i],
  ["Pigeon peas", /pigeon/i], ["Cowpeas", /cow ?pea/i], ["Sweet potatoes", /sweet potato/i],
  ["Irish potatoes", /potato/i], ["Maize", /maize/i], ["Rice", /rice/i], ["Beans", /beans/i],
  ["Sorghum", /sorghum/i], ["Millet", /millet/i], ["Cassava", /cassava/i],
  ["Tomatoes", /tomato/i], ["Onions", /onion/i], ["Cabbage", /cabbage/i], ["Bananas", /banana/i]];
const districts = ("Chitipa,Karonga,Likoma,Mzimba,Nkhata Bay,Rumphi,Dedza,Dowa,Kasungu,Lilongwe,Mchinji," +
  "Nkhotakota,Ntcheu,Ntchisi,Salima,Balaka,Blantyre,Chikwawa,Chiradzulu,Machinga,Mangochi,Mulanje," +
  "Mwanza,Neno,Nsanje,Phalombe,Thyolo,Zomba").split(",");
const plain = s => (s || "").toLowerCase().replace(/[^a-z]/g, "");
const clean = s => (s || "").replace(/[<>&,"]/g, " ").trim();

(async () => {
  const api = "https://data.humdata.org/api/3/action/package_show?id=wfp-food-prices-for-malawi";
  const info = await (await fetch(api)).json();
  const file = info.result.resources.find(r =>
    /csv/i.test(r.format) && !/qc|quickcharts/i.test(r.name + r.url));
  const text = await (await fetch(file.url)).text();

  const rows = text.split(/\r?\n/).map(l =>
    l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(v => v.replace(/"/g, "").trim()));
  const head = rows[0].map(h => h.toLowerCase());
  const groups = {}, places = {};
  rows.slice(1).forEach(r => {
    const get = n => r[head.indexOf(n)] || "";
    const item = get("commodity"), date = get("date"), price = Number(get("price"));
    const match = crops.find(c => c[1].test(item));
    if (!match || /oil|flour|blend|unshelled|pieces/i.test(item)) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(date.slice(0, 4)) < FROM_YEAR) return;
    if (get("unit").toUpperCase() !== "KG" || get("currency") !== "MWK" ||
        get("pricetype").toLowerCase() !== "retail" || !(price > 0)) return;
    const market = clean(get("market"));
    const d = districts.find(x => plain(get("admin2")).includes(plain(x)));
    if (d) places[market] = d;
    const key = [match[0], market, date].join("|");
    (groups[key] = groups[key] || []).push(price);
  });
  const prices = Object.entries(groups).map(([key, v]) => {
    const [crop, market, date] = key.split("|");
    return { crop, market, date, price: Math.round(v.reduce((a, b) => a + b) / v.length) };
  });
  fs.writeFileSync("prices.json", JSON.stringify({ updated: new Date().toISOString(), prices, places }));
  console.log("Wrote", prices.length, "prices");
})();
