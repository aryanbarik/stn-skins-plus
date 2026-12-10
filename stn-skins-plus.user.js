// ==UserScript==
// @name         STN skins+
// @namespace    eeek
// @version      2.2.2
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
        if (backpack) backpack.after(marketplace, mannco);
        else target.append(marketplace, mannco);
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

        this.target.appendChild(marketplaceButton);
        this.target.appendChild(backpackButton);
        this.target.appendChild(manncoButton);
        this.target.appendChild(steamButton);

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
        button.className = `btn addon-btn ${cssClass} ${loading ? 'loading' : ''}`;
        button.target = `_blank`;
        button.rel = 'noopener noreferrer';
        button.style.cursor = 'pointer';
        button.style.pointerEvents = loading ? 'none' : 'auto';

        const viewonContainer = document.createElement('div');
        viewonContainer.className = 'stn-market-button-label';
        const [viewOn, siteNameEl] = [document.createElement('div'), document.createElement('div')];

        viewonContainer.append(viewOn, siteNameEl);
        viewOn.innerText = 'View on';
        viewOn.className = 'view-on';
        siteNameEl.className = 'site-name';
        siteNameEl.innerText = siteName;

        button.append(viewonContainer);
        return button;
    }

    remakeWishlist() {
        const fwBtn = this.target.querySelector('#wishlist_add');
        const unfwBtn = this.target.querySelector('#wishlist_remove');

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
    .addon-btn {
        box-sizing: border-box !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: flex-start !important;
        flex: 0 0 164px !important;
        width: 164px !important;
        min-width: 164px !important;
        height: 54px !important;
        min-height: 54px !important;
        max-height: 54px !important;
        padding: 7px 12px !important;
        margin: 0 !important;
        vertical-align: middle !important;
        border-radius: 4px;
        text-align: left;
        background-color: #373737;
        border-color: #494949;
        border-style: solid;
        border-width: 1px;
        border: 2px solid #777 !important;
        text-decoration: none;
        cursor: pointer !important;
    }

    /* The anchor owns the entire hit area, including both lines of its label. */
    .addon-btn * {
        pointer-events: none;
        cursor: inherit !important;
    }

    .addon-btn:hover {
        background-color: #666;
        border-color: white;
        text-decoration: none;
    }

    .loading {
        animation: loading 3s ease-in-out infinite;
        background: linear-gradient(90deg, #373737, #666, #373737);
        filter: brightness(.8);
        background-size: 200% 100%;
    }

    @keyframes loading {
        0% {
            background-position: 200% 0;
        }
        100% {
            background-position: 0% 0;
        }
    }

    .addon-btn .stn-market-button-label {
        display: flex !important;
        flex-direction: column !important;
        justify-content: center !important;
        gap: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        pointer-events: none;
    }

    .addon-btn .view-on {
        display: block !important;
        margin: 0 !important;
        padding: 0 !important;
        color: #93d2ff;
        font-size: 12px !important;
        line-height: 14px !important;
        white-space: nowrap !important;
    }

    .addon-btn .site-name {
        display: block !important;
        margin: 0 !important;
        padding: 0 !important;
        color: #eaeaea;
        font-size: 18px !important;
        line-height: 22px !important;
        white-space: nowrap !important;
    }
`);
