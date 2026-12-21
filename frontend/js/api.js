// api.js - the only file that talks to the C++ bindings.
//
//   CtrlFAPI.search(query)        -> { success, results, total, limit, elapsed_ms, ... }
//   CtrlFAPI.openUrl(url)         -> true / false
//   CtrlFAPI.crawlerStatus()      -> { success, state, documents, db_bytes } or null
//                                   (null = no native backend, e.g. browser preview)
//   CtrlFAPI.setCrawler(enabled)  -> { success, state, documents, db_bytes, error? }
//   CtrlFAPI.historyList()        -> { success, entries: [{ query, time }] } or null
//   CtrlFAPI.historyAdd(query)    -> { success } or null
//   CtrlFAPI.historyRemove(query) -> { success } or null
//   CtrlFAPI.historyClear()       -> { success } or null
//   CtrlFAPI.linksList()          -> { success, links: [{ title, url, description }],
//                                     skipped, path, error? } or null
//   CtrlFAPI.luckyList()          -> the same, from frontend/data/lucky.json

(function () {
    "use strict";

    // The C++ side returns JSON, which the webview usually hands over
    // already parsed. Accept both.
    function parseResponse(response) {

        return typeof response === "string"
            ? JSON.parse(response)
            : response;
    }


    // Calls a native function if it exists. Resolves to null when it does not.
    async function callNative(name, ...args) {

        if (typeof window[name] !== "function") {
            return null;
        }

        return parseResponse(await window[name](...args));
    }


    // A list of links kept in a JSON file. The desktop app reads the file;
    // a plain browser tries to fetch it (this only works over http).
    // Resolves to null when neither is possible.
    async function readLinkFile(nativeName, fallbackUrl, shownPath) {

        const native = await callNative(nativeName);

        if (native !== null) {
            return native;
        }

        try {
            const response = await fetch(fallbackUrl, { cache: "no-store" });

            if (!response.ok) {
                return null;
            }

            const data = await response.json();
            const list = Array.isArray(data) ? data : data.links;

            return {
                success: true,
                links: Array.isArray(list) ? list : [],
                skipped: 0,
                path: shownPath
            };
        } catch (error) {
            return null;
        }
    }


    window.CtrlFAPI = {

        async search(query) {

            // Check whether the native C++ binding exists.
            if (typeof window.ctrlfSearch !== "function") {
                throw new Error(
                    "The C++ search binding is not connected yet."
                );
            }

            // Call the native C++ function.
            return parseResponse(await window.ctrlfSearch(query));
        },


        // Open a link in the system browser (desktop app only).
        // Resolves to true when the app handled it, false otherwise.
        async openUrl(url) {

            const parsed = await callNative("ctrlfOpenUrl", url);

            return Boolean(parsed && parsed.success);
        },


        // Current crawler state. Resolves to null when there is no backend.
        async crawlerStatus() {

            return callNative("ctrlfCrawlerStatus");
        },


        // Turn the crawler on (true) or off (false).
        async setCrawler(enabled) {

            if (typeof window.ctrlfCrawlerSet !== "function") {
                throw new Error("The crawler control is not connected yet.");
            }

            return parseResponse(await window.ctrlfCrawlerSet(Boolean(enabled)));
        },


        // Search history. All four resolve to null when there is no backend.
        async historyList() {

            return callNative("ctrlfHistoryList");
        },

        async historyAdd(query) {

            return callNative("ctrlfHistoryAdd", String(query));
        },

        async historyRemove(query) {

            return callNative("ctrlfHistoryRemove", String(query));
        },

        async historyClear() {

            return callNative("ctrlfHistoryClear");
        },


        // The links for the "Trending & Popular Results" window.
        async linksList() {

            return readLinkFile(
                "ctrlfLinksList", "../data/links.json", "frontend/data/links.json"
            );
        },


        // The pool of links that Lucky Find picks from.
        async luckyList() {

            return readLinkFile(
                "ctrlfLuckyList", "../data/lucky.json", "frontend/data/lucky.json"
            );
        }

    };

})();
