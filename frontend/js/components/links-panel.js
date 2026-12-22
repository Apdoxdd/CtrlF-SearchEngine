// links-panel.js - the "Trending & Popular Results" window.
//
// It shows the links from frontend/data/links.json, top to bottom in the
// same order as in the file. The first PREVIEW_COUNT are the default view;
// "View More" swaps in the rest, and "Back" returns. Page markup (home.html):
//
//   <section id="trending-panel" class="window">
//       <header class="window__titlebar"> ... </header>
//       <div class="window__body mac-scroll"></div>
//   </section>
//
// Each link gets an icon: github.com -> "github", linkedin.com -> "linkedin",
// anything else -> "globe" (files in assets/icons/). The rules for that live
// in link-utils.js, which must be loaded before this file.
//
// Clicking a link opens it in the system browser (desktop app) or in a
// new tab (plain browser). The file is read again whenever the window
// gets focus, so edits to links.json show up without a restart.
//
// For testing in a browser: CtrlFLinks.reload() asks for the links again.

(function () {
    "use strict";

    const DEFAULT_PATH = "frontend/data/links.json";

    // How many links the default view shows.
    const PREVIEW_COUNT = 4;


    function el(tag, className, text) {

        const node = document.createElement(tag);

        if (className) { node.className = className; }
        if (text) { node.textContent = text; }

        return node;
    }


    function mount(panel) {

        const utils = window.CtrlFLinkUtils;

        const body = panel.querySelector(".window__body");

        if (!body) {
            return;
        }

        const root = el("div", "links");
        body.replaceChildren(root);

        let lastKey = "";
        let showingMore = false;
        let lastResponse = null;


        function note(text, isError) {

            return el("p", isError ? "links__note links__note--error" : "links__note", text);
        }


        function makeItem(link) {

            const item = el("li", "links__item");

            const label = utils.labelOf(link);

            const anchor = el("a", "links__title", label);
            anchor.href = link.url;
            anchor.target = "_blank";
            anchor.rel = "noopener noreferrer";
            anchor.title = `${label}\n${link.url}`;

            const text = el("div", "links__text");
            text.append(anchor, el("p", "links__desc", utils.descriptionOf(link)));

            item.append(window.CtrlFIcon.create(utils.iconFor(link.url), "link"), text);

            return item;
        }


        function render(response) {

            root.replaceChildren();

            // No native backend: the page is open in a plain browser.
            if (!response) {
                root.appendChild(note(
                    `Your links show up here in the desktop app. Add them to ${DEFAULT_PATH}.`
                ));
                return;
            }

            if (!response.success) {
                root.appendChild(note(response.error || "Could not read the links.", true));

                if (response.path) {
                    root.appendChild(note(response.path));
                }

                return;
            }

            const links = (response.links || []).filter(utils.isUsable);

            if (links.length === 0) {
                root.appendChild(note(
                    `No links yet. Add some to ${response.path || DEFAULT_PATH}.`
                ));
                return;
            }

            const rest = links.slice(PREVIEW_COUNT);

            // The file may have shrunk while the extra links were showing.
            if (rest.length === 0) {
                showingMore = false;
            }

            const list = el("ul", "links__list");

            (showingMore ? rest : links.slice(0, PREVIEW_COUNT))
                .forEach((link) => list.appendChild(makeItem(link)));

            root.appendChild(list);

            if (response.skipped > 0) {
                root.appendChild(note(
                    `${response.skipped} ${response.skipped === 1 ? "entry was" : "entries were"} skipped: each one needs a url that starts with http:// or https://.`
                ));
            }

            const button = el("button", "btn links__more",
                showingMore ? "\u2190 Back" : "View More \u2192");
            button.type = "button";
            button.disabled = rest.length === 0;

            if (button.disabled) {
                button.title = "No more links yet";
            }

            button.addEventListener("click", () => {
                showingMore = !showingMore;
                render(lastResponse);
                body.scrollTop = 0;
                root.querySelector(".links__more").focus({ preventScroll: true });
            });

            const footer = el("div", "links__footer");
            footer.appendChild(button);
            root.appendChild(footer);
        }


        async function load() {

            let response;

            try {
                response = await window.CtrlFAPI.linksList();
            } catch (error) {
                response = { success: false, error: error.message };
            }

            // Only redraw when something changed.
            const key = JSON.stringify(response);

            if (key === lastKey) {
                return;
            }

            lastKey = key;
            lastResponse = response;

            render(response);
        }


        // Open links in the system browser when running as the desktop app.
        root.addEventListener("click", (event) => {

            const anchor = event.target.closest("a[href]");

            if (!anchor) {
                return;
            }

            if (typeof window.ctrlfOpenUrl === "function") {
                event.preventDefault();
                window.CtrlFAPI.openUrl(anchor.href).catch(() => {});
            }
        });


        load();

        // Pick up edits to links.json when the window is used again.
        window.addEventListener("focus", load);

        window.CtrlFLinks = { reload: load };
    }


    function mountAll() {

        const panel = document.getElementById("trending-panel");

        if (panel) {
            mount(panel);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mountAll);
    } else {
        mountAll();
    }

})();
