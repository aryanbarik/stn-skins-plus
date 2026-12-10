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
    const backpack = {href:'https://backpack.tf/stats/Unusual/Team%20Captain/Tradable/Craftable/13', textContent:'View on backpack.tf', parentElement:{}, after(group){inserted = group.children;}};
    const ctx = context({itemData:{itemName:'Unusual Burning Flames Team Captain'}, document:{querySelector:()=>null, querySelectorAll:()=>[backpack], createElement:()=>({children:[], append(...children){this.children.push(...children);}})}});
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


test('skin buttons keep Steam and Mannco links in one wrapping group even when schema fails', async () => {
    class Element {
        constructor(tag) {this.tagName=tag; this.children=[]; this.style={}; this.classList={remove(){}};}
        append(...children) {this.children.push(...children);}
        appendChild(child) {this.children.push(child);}
        remove() {this.removed=true;}
    }
    const ctx = context({itemData:{itemName:'Strange Army Guns War Paint (Factory New)'}, document:{createElement:tag=>new Element(tag)}});
    ctx.links.createLinks = async () => null;
    const ui = new ctx.ui();
    ui.target = new Element('div');
    await ui.createButtonsAsync();
    assert.equal(ui.target.children.length, 1);
    const group = ui.target.children[0];
    assert.equal(group.className, 'stn-market-buttons stn-market-buttons-row');
    const [marketplace, backpack, mannco, steam] = group.children;
    assert.equal(steam.href, 'https://steamcommunity.com/market/listings/440/Strange%20Army%20Guns%20War%20Paint%20(Factory%20New)');
    assert.equal(mannco.href, 'https://mannco.store/item/440-strange-army-guns-war-paint-factory-new');
    for (const button of [mannco, steam]) {
        assert.equal(button.tagName, 'a');
        assert.equal(button.style.pointerEvents, 'auto');
        assert.equal(button.style.cursor, 'pointer');
        assert.ok(!button.className.split(' ').includes('btn'));
        assert.ok(!button.removed);
    }
    assert.ok(marketplace.removed && backpack.removed);
});
