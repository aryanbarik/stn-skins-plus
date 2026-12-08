const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../stn-skins-plus.user.js'), 'utf8');
function context(extra = {}) {
    const ctx = vm.createContext({URL, console, window:{location:{href:'https://stntrading.eu/item/tf2/Unusual+Burning+Flames+Team+Captain'}}, ...extra});
    vm.runInContext(source.slice(source.indexOf('const wears'), source.indexOf("if (document.readyState")) + '\nthis.api = ApiService; this.links = LinkGenerator; this.ui = UIController; this.app = App;', ctx);
    return ctx;
}

test('unusual SKU lookup removes the STN Unusual prefix and retains the effect', async () => {
    let url;
    const ctx = context({GM_xmlhttpRequest: options => {url = options.url; options.onload({status:200, response:{success:true, sku:'378;5;u13'}});}});
    assert.equal(await ctx.api.getMarketplaceSkuFromName('Unusual Burning Flames Team Captain'), '378;5;u13');
    assert.equal(decodeURIComponent(url.split('/').pop()), 'Burning Flames Team Captain');
    assert.equal(ctx.links.createManncoLink('Burning Flames Team Captain', 'Unusual Team Captain'), 'https://mannco.store/item/440-burning-flames-unusual-team-captain');
});

test('buttons sit immediately after the native backpack button and resolve exact item URLs', async () => {
    let inserted;
    const backpack = {href:'https://backpack.tf/stats/Unusual/Team%20Captain/Tradable/Craftable/13', textContent:'View on backpack.tf', parentElement:{}, after(...buttons){inserted = buttons;}};
    const ctx = context({itemData:{itemName:'Unusual Burning Flames Team Captain'}, document:{querySelector:()=>null, querySelectorAll:()=>[backpack]}});
    ctx.api.getMarketplaceSkuFromName = async () => '378;5;u13';
    ctx.api.getItemNameFromSKU = async sku => ({name:sku.includes('u13') ? 'Burning Flames Team Captain' : 'Unusual Team Captain'});
    const ui = new ctx.ui();
    ui.createButton = label => ({label, style:{}, classList:{remove(){}}, hasAttribute(name){return name === 'href' && !!this.href;}, addEventListener(){}});
    ui.initUnusual();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(inserted[0].label, 'Marketplace.tf');
    assert.equal(inserted[0].href, 'https://marketplace.tf/items/tf2/378;5;u13');
    assert.equal(inserted[1].label, 'Mannco.store');
    assert.equal(inserted[1].href, 'https://mannco.store/item/440-burning-flames-unusual-team-captain');
});

test('unusual painted weapons use the unusual route as well', async () => {
    const ctx = context({itemData:{itemName:'Unusual Hot Team Charged Rocket Launcher (Minimal Wear)'}, defCat:'skins'});
    let unusual = false;
    ctx.ui.prototype.initUnusual = () => {unusual = true;};
    await new ctx.app().init();
    assert.ok(unusual);
});
