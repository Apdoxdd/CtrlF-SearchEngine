// lucky.js - "Lucky Find": shows 3 random links from frontend/data/lucky.json.
//
// It starts when someone clicks a Lucky Find button (search-bar.js sends a
// "ctrlf:lucky" event on the document). What was typed in the search box is
// not used.
//
//   CtrlFLucky.run()   the same thing from code or the dev console

(function () {
    "use strict";

    const COUNT = 3;


    function el(tag, className, text) {

        const node = document.createElement(tag);

        if (className) { node.className = className; }
        if (text) { node.textContent = text; }

        return node;
    }


    // The same address twice counts once.
    function dedupe(links) {

        const seen = new Set();

        return links.filter((link) => {

            if (seen.has(link.url)) {
                return false;
            }

            seen.add(link.url);

            return true;
        });
    }


    // Picks `count` different links at random. Links in `avoid` are left
    // out when there are enough others, so "Roll Again" shows new ones.
    function pick(pool, count, avoid) {

        let candidates = pool.filter((link) => !avoid.includes(link.url));

        if (candidates.length < count) {
            candidates = pool.slice();
        }

        // Shuffle (Fisher-Yates), then take the first few.
        for (let i = candidates.length - 1; i > 0; i--) {

            const j = Math.floor(Math.random() * (i + 1));

            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        return candidates.slice(0, count);
    }


    function makeRow(link) {

        const utils = window.CtrlFLinkUtils;

        const label = utils.labelOf(link);

        const anchor = el("a", "lucky__title", label);
        anchor.href = link.url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.title = `${label}\n${link.url}`;

        const text = el("div", "lucky__text");
        text.append(anchor, el("p", "lucky__desc", utils.descriptionOf(link)));

        const row = el("li", "lucky__item");
        row.append(window.CtrlFIcon.create(utils.iconFor(link.url), "link"), text);

        return row;
    }


    async function run() {

        let response;

        try {
            response = await window.CtrlFAPI.luckyList();
        } catch (error) {
            response = { success: false, error: error.message };
        }

        // ---------- Nothing to pick from: say why ----------
        if (!response) {
            window.CtrlFDialog.alert({
                title: "Lucky Find",
                heading: "Not available here",
                message: "Lucky Find works in the desktop app. Add your links to frontend/data/lucky.json."
            });
            return;
        }

        if (!response.success) {
            window.CtrlFDialog.alert({
                title: "Lucky Find",
                heading: "Could not read the links",
                message: response.error || "Something went wrong."
            });
            return;
        }

        const pool = dedupe((response.links || []).filter(window.CtrlFLinkUtils.isUsable));

        if (pool.length === 0) {
            window.CtrlFDialog.alert({
                title: "Lucky Find",
                heading: "No links yet",
                message: `Add some to ${response.path || "frontend/data/lucky.json"} and try again.`
            });
            return;
        }

        // ---------- The box with 3 random links ----------
        const intro = el("p", "lucky__intro");
        const list = el("ul", "lucky__list");

        const content = el("div", "lucky");
        content.append(intro, list);

        let shown = [];

        function show(links) {

            shown = links;

            list.replaceChildren(...links.map(makeRow));

            intro.textContent = pool.length > COUNT
                ? `${links.length} links, picked at random for you:`
                : `That is all of them. Add more links to ${response.path || "frontend/data/lucky.json"} for more variety:`;
        }

        show(pick(pool, COUNT, []));

        // In the desktop app a link opens in the system browser.
        list.addEventListener("click", (event) => {

            const anchor = event.target.closest("a[href]");

            if (!anchor) {
                return;
            }

            if (typeof window.ctrlfOpenUrl === "function") {
                event.preventDefault();
                window.CtrlFAPI.openUrl(anchor.href).catch(() => {});
            }
        });

        const buttons = [];

        // Rolling again only makes sense when there are other links to show.
        if (pool.length > COUNT) {
            buttons.push({
                label: "Roll Again",
                default: true,
                closes: false,
                onClick: () => show(pick(pool, COUNT, shown.map((link) => link.url)))
            });
        }

        buttons.push({ label: "Close", default: pool.length <= COUNT });

        window.CtrlFDialog.open({
            title: "Lucky Find",
            heading: "Feeling lucky?",
            content,
            wide: true,
            buttons
        });
    }


    document.addEventListener("ctrlf:lucky", run);

    window.CtrlFLucky = { run };

})();
