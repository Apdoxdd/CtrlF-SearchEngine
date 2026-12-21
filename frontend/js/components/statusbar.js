// statusbar.js - builds the status bar at the bottom of the page.
//
// Markup each page provides:
//
//   <footer id="statusbar" class="statusbar"
//           data-text="Footer text here"></footer>
//
// The footer gets the text on the left and the clock on the right.

(function () {
    "use strict";

    function formatTime(date) {
        // Fixed locale so the clock always reads like "10:48 AM".
        return date.toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true
        });
    }


    function mountStatusbar(root) {

        const text = document.createElement("span");
        text.className = "statusbar__text";
        text.textContent = root.dataset.text || "";

        const clock = document.createElement("time");
        clock.className = "statusbar__clock";

        const tick = () => { clock.textContent = formatTime(new Date()); };
        tick();
        setInterval(tick, 10000);

        root.append(text, clock);
    }


    function mount() {

        const statusbar = document.getElementById("statusbar");

        if (statusbar) {
            mountStatusbar(statusbar);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mount);
    } else {
        mount();
    }

})();
