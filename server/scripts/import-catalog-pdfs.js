// One-off importer: reads the per-PDF JSON produced by the catalog PDF extractor
// (name / sku / price / description / photos per product) and creates Shop products.
//
// - Products are created UNPUBLISHED (isPublished:false) so they can be reviewed first.
// - Where a PDF gives no price, a deterministic pseudo-random price (per product) in a
//   category-appropriate range is assigned and flagged with attributes.priceEstimated=true.
// - Products whose SKU already exists in the shop, or that repeat within the import, are skipped.
//
// Usage:
//   node scripts/import-catalog-pdfs.js <importDir> --dry-run
//   node scripts/import-catalog-pdfs.js <importDir>            (writes to MongoDB)
//   node scripts/import-catalog-pdfs.js <importDir> --publish  (also publishes)

require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Product = require('../models/Product');
const Category = require('../models/Category');

const IMPORT_DIR = process.argv[2];
const DRY = process.argv.includes('--dry-run');
const PUBLISH = process.argv.includes('--publish');
const BATCH = 'catalog-pdf-2026-12';
if (!IMPORT_DIR) { console.error('importDir required'); process.exit(1); }

const BRANDS = [
  [/adidas|1786702706378|1786520341099/i, 'Adidas'],
  [/caslay/i, 'Caslay'],
  [/mafatlal/i, 'Mafatlal Trendz'],
  [/wenger/i, 'Wenger'],
  [/^b2b catalogue - fy26/i, 'Mokobara'],
  [/gifting catalogue\.pdf/i, 'Portronics'],
  [/corporate_gift_catalogue/i, 'Lewo'],
  [/sm_b2b/i, 'Swiss Military'],
  [/tun update/i, 'The Urban Nordic'],
  [/vip bags/i, 'VIP'],
  [/hg_ballpen|bottle catalogue/i, 'HG'],
];
const brandFor = (file) => { for (const [re, b] of BRANDS) if (re.test(file)) return b; return 'Adihuman'; };

const CAT_RULES = [
  ['Awards & Trophies', /trophy|trophies|medal|award|shield|plaque|memento/i],
  ['Diary & Notebooks', /notebook|diary|journal|planner|\bnote ?pad/i],
  ['Combo & Gift Sets', /combo|gift ?set|hamper|\b\d ?in ?1\b|\bkit\b/i],
  ['Pens & Writing', /\bpens?\b|ball ?pen|roller ?ball|gel pen|marker|stylus/i],
  ['Keychains & Cardholders', /key ?chain|key ?ring|card ?holder|lanyard/i],
  ['Luggage & Trolleys', /trolley|suitcase|luggage|trunk|cabin|check-?in|spinner|stroller/i],
  ['Bags & Backpacks', /\bbags?\b|backpack|duffel|pouch|wallet|tote|sling|rucksack|satchel|packing cubes|\bpack\b|briefcase|sleeve|folio/i],
  ['Drinkware', /bottle|\bmugs?\b|tumbler|flask|sipper|glass|\bcup\b|thermos|jug/i],
  ['Apparel & T-Shirts', /t-?shirt|polo|shirt|jacket|hoodie|sweat|pullover|shorts|track ?pant|pants?\b|trouser|\bcap\b|socks?|\btee\b|crew|jogger|innerwear|vest|shoe|sneaker|slipper|sandal|\btop\b|jersey|bra\b|legging|tights|track ?suit|wrist ?band|head ?band|belt\b/i],
  ['Electronics', /speaker|earphone|earbud|headphone|neckband|charger|power ?bank|cable|watch|bluetooth|mouse|keyboard|adapter|wireless|airpod|\btws\b|projector|soundbar|trimmer|\bfan\b/i],
  ['Gadgets', /lamp|humidifier|hour ?glass|gadget|clock|massager/i],
  ['Desk Accessories', /organi[sz]er|\bdesk|stand\b|holder|coaster|paperweight/i],
  ['Eco-Friendly', /\beco\b|bamboo|cork|wheat|jute|recycled/i],
];
const BRAND_DEFAULT_CAT = { Portronics: 'Electronics', Mokobara: 'Bags & Backpacks', Lewo: 'Office & Gifting', Adidas: 'Apparel & T-Shirts', VIP: 'Bags & Backpacks', Wenger: 'Bags & Backpacks', 'Swiss Military': 'Bags & Backpacks', Caslay: 'Apparel & T-Shirts', 'Mafatlal Trendz': 'Apparel & T-Shirts' };
const catFor = (text, brand, file) => { for (const [n, re] of CAT_RULES) if (re.test(text)) return n; if (/corporate gifting price list/i.test(file || '')) return 'Bags & Backpacks'; return BRAND_DEFAULT_CAT[brand] || 'Accessories'; };

const PRICE_RANGE = {
  'Awards & Trophies': [399, 2999], 'Diary & Notebooks': [149, 699], 'Pens & Writing': [49, 399],
  'Keychains & Cardholders': [79, 499], 'Luggage & Trolleys': [2499, 9999], 'Bags & Backpacks': [699, 3999],
  'Drinkware': [199, 999], 'Apparel & T-Shirts': [399, 2499], 'Electronics': [499, 3999], 'Gadgets': [299, 1999],
  'Desk Accessories': [199, 1299], 'Combo & Gift Sets': [499, 2999], 'Eco-Friendly': [149, 899], 'Accessories': [199, 1499],
};
function randomPrice(seed, cat) {
  const [lo, hi] = PRICE_RANGE[cat] || [199, 1499];
  const h = crypto.createHash('md5').update(seed).digest().readUInt32BE(0) / 0xffffffff;
  const raw = lo + h * (hi - lo);
  return Math.max(lo, Math.round(raw / 10) * 10 - 1);
}

const JUNK_NAME = /^(catalogue|catalog|story\.?|fashion beyond barriers|qty\.?|b2b price|rate|size|image|outline|tax\b.*|gold|silver|bronze|[\d.]+\s*x\s*[\d.]*\s*"?|x\d+.*)$/i;
const GENERIC = /^(details?|unisex|men'?s?|women'?s?|male|female|features?|collection|ball ?pen|pen|product|catalog(ue)?|new|premium|\(.*\))$/i;
const titleCase = (s) => (s === s.toUpperCase() && /[A-Z]{4}/.test(s))
  ? s.toLowerCase().replace(/(^|[\s(\-\/])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : s;

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const cats = {};
  for (const c of await Category.find()) cats[c.name] = c;

  const existingSkus = new Set();
  for (const p of await Product.find({}).select('variants.sku').lean()) (p.variants || []).forEach((v) => v.sku && existingSkus.add(String(v.sku).toLowerCase()));

  const files = fs.readdirSync(IMPORT_DIR).filter((f) => f.endsWith('.json') && f !== 'dryrun-sample.json');
  const seen = new Set();
  const docs = [];
  const stats = { total: 0, dupSku: 0, dupInBatch: 0, noImages: 0, estimated: 0 };

  for (const f of files) {
    const data = JSON.parse(fs.readFileSync(path.join(IMPORT_DIR, f), 'utf8'));
    if (/trophy|trophies|medal/i.test(data.file)) { console.log('Skipping table-format sheet:', data.file); continue; }
    const brand = brandFor(data.file);
    for (const p of data.products) {
      stats.total++;
      const images = (p.images || []).filter((i) => fs.existsSync(path.join(IMPORT_DIR, 'images', i.replace('/uploads/products/', ''))));
      if (!images.length) { stats.noImages++; continue; }
      if (!p.sku) { const m = (p.name || '').match(/^([A-Z]{2,5} ?- ?[A-Z]?\d{2,4})\b/); if (m) p.sku = m[1].replace(/\s+/g, ''); }
      if (p.sku && existingSkus.has(String(p.sku).toLowerCase())) { stats.dupSku++; continue; }
      const keys = [p.sku, p.vendorCode].filter(Boolean).map((v) => `${brand}|${String(v).toLowerCase()}`);
      if (keys.some((k) => seen.has(k))) { stats.dupInBatch++; continue; }
      keys.forEach((k) => seen.add(k));
      if (JUNK_NAME.test((p.name || '').trim())) { stats.junk = (stats.junk || 0) + 1; continue; }

      let name = titleCase((p.name || '').replace(/\s+/g, ' ').trim());
      const cat = catFor(`${name} ${p.description || ''}`, brand, data.file);
      if (!name || name.length < 3 || GENERIC.test(name) || /^[A-Z]{2,6}[ -]+\d{2,6}[A-Z]?$/.test(name)) {
        name = `${brand} ${name && !/^[A-Z]{2,6}[ -]+\d/.test(name) ? name : cat.replace(/ &.*/, '')} ${p.sku || 'No. ' + p.page}`.replace(/\s+/g, ' ');
      }
      const listed = typeof p.price === 'number' ? p.price : null;
      const price = listed ?? randomPrice(p.code, cat);
      if (listed === null) stats.estimated++;

      docs.push({
        name, brand,
        category: cats[cat]?._id || null, categoryName: cat,
        categories: cats[cat] ? [cats[cat]._id] : [], categoryNames: [cat],
        description: p.description || null,
        variants: [{ sku: p.sku || null, mrp: listed, sellingPrice: price, heroImage: images[0] }],
        images: images.map((path_, i) => ({ path: path_, isPrimary: i === 0, source: 'embedded' })),
        attributes: {
          importBatch: BATCH, sourceFile: data.file, sourcePage: p.page,
          priceEstimated: listed === null, vendorCode: p.vendorCode || null,
        },
        status: 'approved', isPublished: PUBLISH, publishedAt: PUBLISH ? new Date() : null,
      });
    }
  }

  const byCat = {}; const byBrand = {};
  docs.forEach((d) => { byCat[d.categoryName] = (byCat[d.categoryName] || 0) + 1; byBrand[d.brand] = (byBrand[d.brand] || 0) + 1; });
  console.log({ ...stats, toImport: docs.length });
  console.log('By category', byCat); console.log('By brand', byBrand);
  if (process.argv.includes('--show-acc')) console.log(docs.filter((d) => d.categoryName === 'Accessories').map((d) => d.brand + ' | ' + d.name).slice(0, 70).join('\n'));
  const missingCats = [...new Set(docs.filter((d) => !d.category).map((d) => d.categoryName))];
  if (missingCats.length) console.warn('Categories missing in DB:', missingCats);

  fs.writeFileSync(path.join(IMPORT_DIR, 'used-dirs.txt'), [...new Set(docs.map((d) => d.images[0].path.split('/')[3]))].join('\n'));
  if (!DRY) {
    let n = 0;
    for (const d of docs) { await new Product(d).save(); n++; if (n % 200 === 0) console.log('  saved', n); }
    console.log('Inserted', n);
  } else {
    fs.writeFileSync(path.join(IMPORT_DIR, 'dryrun-sample.json'), JSON.stringify(docs.slice(0, 40), null, 1));
  }
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
