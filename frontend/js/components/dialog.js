// dialog.js - Mac-style dialog boxes.
//
//   CtrlFDialog.alert({
//       title:   "AI Overview",          // text in the title bar
//       heading: "Coming soon!",         // big line
//       message: "It is not ready yet.", // smaller line (optional)
//       button:  "OK"                    // button label (optional)
//   })
//   -> Promise that resolves when the box is closed
//
//   CtrlFDialog.open({
//       title:   "Lucky Find",
//       heading: "Feeling lucky?",
//       message: "...",                  // optional
//       icon:    "mac-face",             // optional; false = no picture
//       content: someElement,            // optional; shown under the text
//       wide:    true,                   // optional; a wider box
//       buttons: [                       // optional; default is one OK button
//           { label: "Roll Again", default: true, closes: false, onClick(dialog) { } },
//           { label: "Close" }
//       ],
//       onClose: () => { }               // optional
//   })
//   -> { close(), element }
//
// A box closes with its buttons, Escape, the close box in the title bar, or a
// click outside it. Focus stays inside the box while it is open, and goes
// back to whatever had it before when it closes.
// (The browser's own alert() is not used: it may not work inside the app.)

(function () {
    "use strict";

    let closeCurrent = null;


    function el(tag, className, text) {

        const node = document.createElement(tag);

        if (className) { node.className = className; }
        if (text) { node.textContent = text; }

        return node;
    }


    function open(options) {

        // Only one box at a time.
        if (closeCurrent) {
            closeCurrent();
        }

        const opener = document.activeElement;

        const backdrop = el("div", "dialog-backdrop");

        const box = el("section", options.wide ? "window dialog dialog--wide" : "window dialog");
        box.setAttribute("role", "alertdialog");
        box.setAttribute("aria-modal", "true");
        box.setAttribute("aria-labelledby", "ctrlf-dialog-heading");

        // ---------- Title bar ----------
        const titlebar = el("header", "window__titlebar");

        const closeBox = el("button", "window__box");
        closeBox.type = "button";
        closeBox.tabIndex = -1;
        closeBox.setAttribute("aria-label", "Close");

        const title = el("h2", "window__title", options.title || "");

        titlebar.append(closeBox, title, el("span", "window__box window__box--zoom"));

        // ---------- Body: picture + text, then the optional content ----------
        const body = el("div", "window__body");

        const top = el("div", "dialog__content");

        const text = el("div", "dialog__text");

        const heading = el("p", "dialog__heading", options.heading || "");
        heading.id = "ctrlf-dialog-heading";
        text.appendChild(heading);

        if (options.message) {
            const message = el("p", "dialog__message", options.message);
            message.id = "ctrlf-dialog-message";
            box.setAttribute("aria-describedby", "ctrlf-dialog-message");
            text.appendChild(message);
        }

        if (options.icon !== false) {
            top.appendChild(window.CtrlFIcon.create(options.icon || "mac-face", "dialog"));
        }

        top.appendChild(text);
        body.appendChild(top);

        if (options.content) {
            body.appendChild(options.content);
        }

        // ---------- Buttons ----------
        const buttonRow = el("div", "dialog__buttons");

        const specs = (options.buttons && options.buttons.length)
            ? options.buttons
            : [{ label: "OK", default: true }];

        let closed = false;
        let focusTarget = null;

        const api = { close, element: box };

        specs.forEach((spec) => {

            const button = el("button", spec.default ? "btn btn--default" : "btn", spec.label);
            button.type = "button";

            button.addEventListener("click", () => {

                if (typeof spec.onClick === "function") {
                    spec.onClick(api);
                }

                if (spec.closes !== false) {
                    close();
                }
            });

            if (spec.default || !focusTarget) {
                focusTarget = button;
            }

            buttonRow.appendChild(button);
        });

        body.appendChild(buttonRow);
        box.append(titlebar, body);
        backdrop.appendChild(box);
        document.body.appendChild(backdrop);


        // ---------- Keyboard ----------
        function focusables() {

            return Array.from(box.querySelectorAll(
                'a[href], button:not([disabled]):not([tabindex="-1"])'
            ));
        }

        function onKey(event) {

            if (event.key === "Escape") {
                event.preventDefault();
                close();
                return;
            }

            // Keep Tab inside the box.
            if (event.key === "Tab") {

                const items = focusables();

                if (items.length === 0) {
                    event.preventDefault();
                    return;
                }

                const first = items[0];
                const last = items[items.length - 1];
                const inside = box.contains(document.activeElement);

                if (!inside) {
                    event.preventDefault();
                    first.focus();
                } else if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        }


        // ---------- Closing ----------
        function close() {

            if (closed) {
                return;
            }

            closed = true;

            document.removeEventListener("keydown", onKey, true);
            backdrop.remove();
            closeCurrent = null;

            if (opener && typeof opener.focus === "function") {
                opener.focus();
            }

            if (typeof options.onClose === "function") {
                options.onClose();
            }
        }

        closeCurrent = close;

        closeBox.addEventListener("click", close);

        backdrop.addEventListener("mousedown", (event) => {
            if (event.target === backdrop) {
                close();
            }
        });

        document.addEventListener("keydown", onKey, true);

        if (focusTarget) {
            focusTarget.focus();
        }

        return api;
    }


    function alertBox(options) {

        return new Promise((resolve) => {

            open({
                title: options.title,
                heading: options.heading,
                message: options.message,
                buttons: [{ label: options.button || "OK", default: true }],
                onClose: resolve
            });
        });
    }


    window.CtrlFDialog = { alert: alertBox, open };

})();
