# STN skins+

A Tampermonkey userscript that adds marketplace buttons to TF2 skin and unusual item pages on [STN Trading](https://stntrading.eu/).

## Install

1. [Install Tampermonkey for your browser](https://www.tampermonkey.net/).
2. [Install STN skins+](https://raw.githubusercontent.com/aryanbarik/stn-skins-plus/main/stn-skins-plus.user.js).
3. Click **Install** in Tampermonkey, then refresh STN Trading.

If the script opens as plain text, open the Tampermonkey dashboard, select **Utilities**, and paste the script link above into **Install from URL**.

## Use

On unusual item pages, **Marketplace.tf** and **Mannco.store** buttons appear immediately after STN's native **View on backpack.tf** button. They open the matching item, including its unusual effect. Schema lookups run while the buttons load; if a lookup fails, click the affected button to retry.

Open a TF2 skin item page on STN Trading. Buttons beside the wishlist control open the item on Marketplace.tf, backpack.tf, Mannco.store, and the Steam Community Market. The Mannco.store link uses the item's full name, including quality and wear, to open its matching listing.

Marketplace.tf and backpack.tf links load through schema.autobot.tf. Allow access to that domain if Tampermonkey asks. If a lookup fails, those buttons are removed; Steam and Mannco.store remain available.

## Updates

Tampermonkey checks this repository for updates. You can also reopen the [installation link](https://raw.githubusercontent.com/aryanbarik/stn-skins-plus/main/stn-skins-plus.user.js) to install the latest version.
