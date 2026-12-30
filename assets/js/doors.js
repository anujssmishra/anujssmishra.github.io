/* Anuj S.S Mishra: the front page
   - the light switch (the same light/dark choice as the rest of the site)
   - a door opens before you walk through it */

(function () {
  "use strict";

  var root = document.documentElement, dark = window.matchMedia("(prefers-color-scheme: dark)"), calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var button = document.querySelector(".switch"), WALL = { light: "#f1f4f2", dark: "#0e1513" };

  function theme() { return root.dataset.theme || (dark.matches ? "dark" : "light"); }
  function sync() {
    button.setAttribute("aria-label", theme() === "dark" ? "Switch to light theme" : "Switch to dark theme");
    if (root.dataset.theme) document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute("content", WALL[theme()]); });
  }
  button.addEventListener("click", function () {
    root.dataset.theme = theme() === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) { /* no storage: the choice lasts for this visit */ }
    sync();
  });
  if (dark.addEventListener) dark.addEventListener("change", sync);
  sync();

  var doors = document.querySelector(".doors");
  function shut() { doors.querySelectorAll(".is-open").forEach(function (d) { d.classList.remove("is-open"); }); }
  doors.addEventListener("click", function (e) {
    var door = e.target.closest("a");
    if (!door || calm.matches || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); doors.classList.add("is-still"); shut(); door.classList.add("is-open");
    window.setTimeout(function () { window.location.href = door.href; }, 430);
    window.setTimeout(shut, 9000);      // the next page never came: close the door again
  });
  doors.addEventListener("pointerdown", function (e) {      // a head start on the page behind the door
    var door = e.target.closest("a"), link;
    if (!door || door.origin !== window.location.origin || door.dataset.warm) return;
    door.dataset.warm = "1"; link = document.createElement("link"); link.rel = "prefetch"; link.href = door.href; document.head.appendChild(link);
  });
  window.addEventListener("pageshow", function (e) { if (e.persisted) { doors.classList.add("is-still"); shut(); } });      // back in the hall
})();
