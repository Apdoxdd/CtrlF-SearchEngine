// search-bar.js - fills a <form class="searchbar"> with the search box.
//
//   <form id="search-form" data-variant="home"></form>
//   <form id="search-form" data-variant="results"></form>
//
// Optional: data-placeholder="..."
//
// The input always gets id="query-input" so home.js / results.js
// keep working unchanged.
//
// "Lucky Find" (the button on the home page, the caption under ENTER on the
// results page) does not use what was typed. It announces itself with a
// "ctrlf:lucky" event on the document, and js/components/lucky.js does the rest.

(function () {
    "use strict";

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) { node.className = className; }
        if (text) { node.textContent = text; }
        return node;
    }

    function button(label, className, type) {
        const b = el("button", `btn ${className}`.trim(), label);
        b.type = type;
        return b;
    }

    function startLucky() {
        document.dispatchEvent(new CustomEvent("ctrlf:lucky"));
    }

    function mount(form) {

        const variant = form.dataset.variant === "results" ? "results" : "home";

        form.classList.add("searchbar", `searchbar--${variant}`);
        form.setAttribute("role", "search");

        // ---------- Input field ----------
        const field = el("div", "searchbar__field");

        const input = el("input", "searchbar__input");
        input.type = "text";
        input.id = "query-input";
        input.required = true;
        input.autocomplete = "off";
        input.placeholder = form.dataset.placeholder || "Search Ctrl-F or type URL...";

        field.append(window.CtrlFIcon.create("search", "md"), input);
        form.appendChild(field);

        // ---------- Buttons ----------
        if (variant === "home") {

            const search = button("Search", "btn--default", "submit");

            const lucky = button("Lucky Find", "", "button");
            lucky.addEventListener("click", startLucky);

            form.append(search, lucky);

            input.focus();

        } else {

            const caption = el("button", "searchbar__caption", "Lucky Find");
            caption.type = "button";
            caption.addEventListener("click", startLucky);

            const wrap = el("div", "searchbar__enter");
            wrap.append(
                button("ENTER ↵", "btn--default btn--enter", "submit"),
                caption
            );

            form.appendChild(wrap);
        }
    }

    function mountAll() {
        document.querySelectorAll("form[data-variant]").forEach(mount);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mountAll);
    } else {
        mountAll();
    }

})();
