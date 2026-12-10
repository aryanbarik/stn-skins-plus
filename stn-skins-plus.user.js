// ==UserScript==
// @name         STN skins+
// @namespace    eeek
// @version      2.2.4
// @description  Marketplace buttons for TF2 skins and unusuals
// @author       eeek
// @updateURL    https://raw.githubusercontent.com/aryanbarik/stn-skins-plus/main/stn-skins-plus.user.js
// @downloadURL  https://raw.githubusercontent.com/aryanbarik/stn-skins-plus/main/stn-skins-plus.user.js
// @match        https://stntrading.eu/item/tf2/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=stntrading.eu
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @connect      schema.autobot.tf
// ==/UserScript==

const wears = {
    1: '(Factory New)',
    2: '(Minimal Wear)',
    3: '(Field-Tested)',
    4: '(Well-Worn)',
    5: '(Battle Scarred)'
}

class ApiService {
    static async getMarketplaceSkuFromName(itemName) {
        // STN places "Unusual" before the effect; the schema expects the effect alone.
        const schemaName = itemName.replace(/\bUnusual\s+/, '');
        return new Promise(resolve => GM_xmlhttpRequest({
            method: 'GET',
            url: `https://schema.autobot.tf/getSku/fromName/${encodeURIComponent(schemaName)}`,
            responseType: 'json', timeout: 10000,
            onload: response => {
                const data = response.response;
                resolve(response.status === 200 && data?.success && /^\d+;\d+(?:;[^;]+)*$/.test(data.sku) && !data.sku.includes('null') ? data.sku : null);
            },
            onerror: () => resolve(null),
            ontimeout: () => resolve(null),
        }));
    }

    static async getItemSkuFromAutobot(itemName) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                url: `https://schema.autobot.tf/getItemObject/fromName/${encodeURIComponent(itemName)}`,
                responseType: 'json',
                timeout: 5 * 1000,
                onload: (res) => {
                    if (res.status === 200) {
                        console.log('SKU data:', res.response.item);
                        resolve(res.response.item);
                    } else {
                        console.error('Failed to get SKU:', res.status);
                        resolve(null);
                    }
                },
                onerror: (err) => {
                    console.error('Error getting SKU:', err);
                    resolve(null);
                },
                ontimeout: () => {
                    console.log('Autobot endpoint is slow. Try again later!');
                    resolve(null);
                }
            })
        })
    }

    static async getItemNameFromSKU(itemSKU) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                url: `https://schema.autobot.tf/getName/fromSku/${encodeURIComponent(itemSKU)}?proper=true&usePipeForSkin=true`,
                responseType: 'json',
                timeout: 5 * 1000,
                onload: (res) => {
                    if (res.status === 200) {
                        console.log('Name data:', res.response);
                        resolve(res.response);
                    } else {
                        console.error('Failed to get name:', res.status);
                        resolve(null);
                    }
                },
                onerror: (err) => {
                    console.error('Error getting name:', err);
                    resolve(null);
                },
                ontimeout: () => {
                    console.log('Autobot endpoint is slow. Try again later!');
                    resolve(null);
                }
            })
        })
    }
}

class DataManager {
    constructor() {
        this.skuData = null;
        this.itemNameFromSku = null;
        this.processed = false;
    }

    async initialize() {
        if (this.processed) return;

        this.skuData = await ApiService.getItemSkuFromAutobot(itemData.itemName);
        if (!this.skuData) return false;

        const skuVals = Object.entries(this.skuData).map(e => e[1]);
        this.mpSKU = `${skuVals[0]};${skuVals[1]};w${skuVals[3]};pk${skuVals[4]}`;

        this.itemNameFromSku = await ApiService.getItemNameFromSKU(this.mpSKU);

        this.processed = true;
        return true;
    }

    getMarketplaceSKU() {
        return this.mpSKU;
    }

    getItemNameForBackpack() {
        return this.itemNameFromSku?.name || null;
    }
}

class LinkGenerator {
    static createManncoLink(itemName, baseName = null) {
        if (baseName?.includes('Unusual ')) {
            const plainName = baseName.slice(baseName.indexOf('Unusual ') + 'Unusual '.length);
            if (itemName.endsWith(plainName)) itemName = itemName.slice(0, -plainName.length) + 'Unusual ' + plainName;
        }
        itemName = itemName.replace(/Strange\(e\)/g, 'Strange');
        const slug = itemName.normalize('NFKD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
        return `https://mannco.store/item/440-${slug}`;
    }

    static async createLinks(dataManager) {
        if (!dataManager.processed) {
            const success = await dataManager.initialize();
            if (!success) return null;
        }

        const marketplaceLink = `https://marketplace.tf/items/tf2/${dataManager.getMarketplaceSKU()}`;

        const bpItemName = dataManager.getItemNameForBackpack();
        if (!bpItemName) return { marketplace: marketplaceLink, backpack: null };

        const isStrange = itemData.itemName.includes('Strange');
        const qualityType = isStrange ? 'Strange' : 'Decorated Weapon';
        const encodedName = encodeURIComponent(bpItemName.replace('Strange ', ''));
        const backpackLink = `https://backpack.tf/stats/${qualityType}/${encodedName}/Tradable/Craftable`;

        return {
            marketplace: marketplaceLink,
            backpack: backpackLink
        };
    }
}

class UIController {
    initUnusual() {
        if (document.querySelector('#stn-unusual-marketplace')) return;
        const backpack = Array.from(document.querySelectorAll('a[href]')).find(link => {
            const url = new URL(link.href, window.location.href);
            return (url.hostname === 'backpack.tf' || url.hostname.endsWith('.backpack.tf')) && /backpack|view on/i.test(link.textContent);
        });
        const target = backpack?.parentElement || document.querySelector('.px-3.px-sm-0');
        if (!target) return;
        const marketplace = this.createButton('Marketplace.tf', 'mp-tf-btn');
        const mannco = this.createButton('Mannco.store', 'mannco-btn');
        marketplace.id = 'stn-unusual-marketplace';
        mannco.id = 'stn-unusual-mannco';
        const group = document.createElement('div');
        group.className = 'stn-market-buttons';
        group.append(marketplace, mannco);
        if (backpack) backpack.after(group);
        else target.append(group);
        let loading = false;
        const setReady = (button, href) => {
            if (href) button.href = href;
            button.classList.remove('loading');
            button.style.pointerEvents = 'auto';
            button.title = href ? `View this item on ${button === marketplace ? 'Marketplace.tf' : 'Mannco.store'}` : 'Could not load the item link. Click to retry.';
        };
        const load = async () => {
            if (loading) return;
            loading = true;
            try {
                const sku = await ApiService.getMarketplaceSkuFromName(itemData.itemName);
                if (!sku) throw new Error('Could not resolve the unusual item.');
                setReady(marketplace, `https://marketplace.tf/items/tf2/${sku}`);
                const baseSku = sku.split(';').filter(part => !/^u\d+$/.test(part)).join(';');
                const [full, base] = await Promise.all([
                    ApiService.getItemNameFromSKU(sku),
                    ApiService.getItemNameFromSKU(baseSku),
                ]);
                if (!full?.name || !base?.name) throw new Error('Could not resolve the Mannco.store item.');
                setReady(mannco, LinkGenerator.createManncoLink(full.name, base.name));
            } catch (error) {
                console.error(error);
                for (const button of [marketplace, mannco]) if (!button.hasAttribute('href')) setReady(button, null);
            } finally {
                loading = false;
            }
        };
        for (const button of [marketplace, mannco]) button.addEventListener('click', event => {
            if (!button.hasAttribute('href')) { event.preventDefault(); load(); }
        });
        load();
    }

    init() {
        this.target = document.querySelector('.px-3.px-sm-0');
        if (!this.target) {
            console.error('Target element not found');
            return;
        }

       this.remakeWishlist();

        this.createButtonsAsync();
    }

    async createButtonsAsync() {
        const dataManager = new DataManager();

        const marketplaceButton = this.createButton('Marketplace.tf', 'mp-tf-btn');
        const backpackButton = this.createButton('Backpack.tf', 'bp-tf-btn');
        const manncoButton = this.createButton('Mannco.store', 'mannco-btn', false);
        const steamButton = this.createButton('Steam', 'scm-btn', false);

        manncoButton.href = LinkGenerator.createManncoLink(itemData.itemName);
        steamButton.href = `https://steamcommunity.com/market/listings/440/${encodeURIComponent(itemData.itemName)}`;

        const group = document.createElement('div');
        group.className = 'stn-market-buttons stn-market-buttons-row';
        group.append(marketplaceButton, backpackButton, manncoButton, steamButton);
        this.target.appendChild(group);

        const links = await LinkGenerator.createLinks(dataManager);

        if (links) {
            if (links.marketplace) {
                marketplaceButton.href = links.marketplace;
                marketplaceButton.classList.remove('loading');
                marketplaceButton.style.pointerEvents = 'auto';
            } else {
                marketplaceButton.remove();
            }

            if (links.backpack) {
                backpackButton.href = links.backpack;
                backpackButton.classList.remove('loading');
                backpackButton.style.pointerEvents = 'auto';
            } else {
                backpackButton.remove();
            }
        } else {
            marketplaceButton.remove();
            backpackButton.remove();
        }
    }

    createButton(siteName, cssClass, loading = true) {
        const button = document.createElement('a');
        button.className = `stn-market-button ${cssClass} ${loading ? 'loading' : ''}`;
        button.target = `_blank`;
        button.rel = 'noopener noreferrer';
        button.style.cursor = 'pointer';
        button.style.pointerEvents = loading ? 'none' : 'auto';

        const viewonContainer = document.createElement('div');
        viewonContainer.className = 'stn-market-button-label';
        const [viewOn, siteNameEl] = [document.createElement('div'), document.createElement('div')];

        viewonContainer.append(viewOn, siteNameEl);
        viewOn.innerText = 'View on';
        viewOn.className = 'stn-market-button-caption';
        siteNameEl.className = 'stn-market-button-name';
        siteNameEl.innerText = siteName;

        button.append(viewonContainer);
        return button;
    }

    remakeWishlist() {
        const fwBtn = this.target.querySelector('#wishlist_add');
        const unfwBtn = this.target.querySelector('#wishlist_remove');

        if (!fwBtn || !unfwBtn) return;
        const fwIcon = fwBtn.querySelector('i');
        const unfwIcon = unfwBtn.querySelector('i');

        fwBtn.textContent = '';
        unfwBtn.textContent = '';

        fwBtn.append(fwIcon);
        unfwBtn.append(unfwIcon);
    }
}

class App {
    async init() {
        if (typeof itemData !== 'undefined' && itemData.itemName &&
            (/\bUnusual\b/.test(itemData.itemName) || (typeof defCat !== 'undefined' && /unusual/i.test(defCat)))) {
            new UIController().initUnusual();
            return;
        }
        if (typeof defCat === 'undefined' || defCat !== 'skins') {
            console.log('Not a skin item or defCat not available');
            return;
        }

        if (typeof itemData === 'undefined' || !itemData.itemName) {
            console.log('itemData not available');
            return;
        }

        console.log('Initializing for item:', itemData.itemName);
        new UIController().init();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new App().init());
} else {
    new App().init();
}

GM_addStyle(`
    .stn-market-buttons {
        position: relative;
        display: inline-flex;
        flex-wrap: wrap;
        align-items: stretch;
        gap: 4px;
        max-width: 100%;
        min-width: 0;
        vertical-align: middle;
        isolation: isolate;
    }
    .stn-market-buttons-row {
        display: flex;
        width: 100%;
        margin-top: 4px;
    }
    .stn-market-buttons > .stn-market-button {
        font-family: inherit;
        position: relative;
        z-index: 1;
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        flex: 0 1 auto;
        max-width: 100%;
        min-width: 0;
        padding: 6px 9px;
        margin: 0;
        border: 2px solid #777;
        border-radius: 4px;
        background: #373737;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
    }
    .stn-market-button::before, .stn-market-button::after {
        content: none !important;
        pointer-events: none !important;
    }
    .stn-market-button * {
        pointer-events: none !important;
        cursor: inherit !important;
    }
    .stn-market-buttons > .stn-market-button:hover {
        background: #666;
        border-color: white;
        text-decoration: none;
    }
    .stn-market-button:focus-visible {
        outline: 2px solid #93d2ff;
        outline-offset: 2px;
    }
    .stn-market-button.loading {
        animation: stn-market-loading 3s ease-in-out infinite;
        background: linear-gradient(90deg, #373737, #666, #373737);
        background-size: 200% 100%;
    }
    @keyframes stn-market-loading {
        from { background-position: 200% 0; }
        to { background-position: 0% 0; }
    }
    .stn-market-button-label {
        display: flex;
        flex-direction: column;
        min-width: 0;
        margin: 0;
        padding: 0;
    }
    .stn-market-button-caption {
        color: #93d2ff;
        font-family: inherit;
        font-size: 12px;
        line-height: 14px;
        font-weight: 400;
        margin: 0;
        padding: 0;
    }
    .stn-market-button-name {
        color: #eaeaea;
        font-family: inherit;
        font-size: 20px;
        line-height: 22px;
        font-weight: 400;
        overflow-wrap: anywhere;
        margin: 0;
        padding: 0;
    }
`);
