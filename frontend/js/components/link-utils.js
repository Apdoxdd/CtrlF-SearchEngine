// link-utils.js - small helpers for link entries { title, url, description }.
// Shared by the Trending window (links-panel.js) and Lucky Find (lucky.js).
//
//   CtrlFLinkUtils.iconFor(url)        -> "github" | "linkedin" | "globe"
//   CtrlFLinkUtils.shortAddress(url)   -> "example.com/page"
//   CtrlFLinkUtils.isUsable(link)      -> true when it has an http(s) url
//   CtrlFLinkUtils.labelOf(link)       -> the title, or the address when there is none
//   CtrlFLinkUtils.descriptionOf(link) -> the description, or the address

(function () {
    "use strict";

    // Which icon belongs to a link (files in assets/icons/).
    function iconFor(url) {

        let host = "";

        try {
            host = new URL(url).hostname.toLowerCase();
        } catch (error) {
            return "globe";
        }

        if (host === "github.com" || host.endsWith(".github.com")) {
            return "github";
        }

        if (host === "linkedin.com" || host.endsWith(".linkedin.com") || host === "lnkd.in") {
            return "linkedin";
        }

        return "globe";
    }


    // "https://www.example.com/a/b" -> "example.com/a/b"
    function shortAddress(url) {

        try {
            const parsed = new URL(url);
            const path = parsed.pathname === "/" ? "" : parsed.pathname;

            return parsed.hostname.replace(/^www\./, "") + path;
        } catch (error) {
            return url;
        }
    }


    function isUsable(link) {

        return Boolean(link)
            && typeof link.url === "string"
            && /^https?:\/\//i.test(link.url);
    }


    function labelOf(link) {

        return (typeof link.title === "string" && link.title)
            ? link.title
            : shortAddress(link.url);
    }


    function descriptionOf(link) {

        return (typeof link.description === "string" && link.description)
            ? link.description
            : shortAddress(link.url);
    }


    window.CtrlFLinkUtils = {
        iconFor,
        shortAddress,
        isUsable,
        labelOf,
        descriptionOf
    };

})();
