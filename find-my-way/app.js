/* Find My Way: the screens. All the layout facts and directions come from ship.js. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("fmw-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("fmw-" + k, JSON.stringify(v)); } catch (e) {} }
  };
  var ship = store.get("ship", "Viking Libra"), cls = Ship.classOf(ship);
  var mine = store.get("mine", []), room = store.get("room", ""), dest = null, fromMode = null, deckShown = store.get("deck", 2);
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function allPlaces() { return Ship.PLACES.concat(mine); }
  function myRoom() { var c = Ship.cabin(room, cls); return c.ok ? c : null; }

  // ---- Ship picker
  $("ship").innerHTML = Object.keys(Ship.CLASSES).map(function (k) {
    return '<optgroup label="' + esc(Ship.CLASSES[k].name) + '">' + Ship.CLASSES[k].ships.slice().sort().map(function (s) {
      return "<option" + (s === ship ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</optgroup>";
  }).join("");
  function shipNote() { $("shipnote").textContent = Ship.CLASSES[cls].note; }
  $("ship").addEventListener("change", function (e) { ship = e.target.value; cls = Ship.classOf(ship); store.set("ship", ship); shipNote(); refreshAll(); });

  // ---- Tabs
  var tabs = [].slice.call(document.querySelectorAll("nav button"));
  function showTab(name) {
    tabs.forEach(function (b) { var on = b.getAttribute("data-tab") === name; b.setAttribute("aria-selected", on); $("tab-" + b.getAttribute("data-tab")).hidden = !on; });
    store.set("tab", name); window.scrollTo(0, 0);
  }
  tabs.forEach(function (b) { b.addEventListener("click", function () { showTab(b.getAttribute("data-tab")); }); });

  // ---- Deck drawing: the ship seen from above, bow at the top, port on the left
  function deckHtml(deck, mark) {
    var places = Ship.placesOn(deck, mine).slice(), H = 340, W = 92;
    var info = Ship.CLASSES[cls].cabins[deck];
    if (Ship.CABIN_DECKS.indexOf(deck) >= 0) {
      var top = info ? deck * 1000 + info.max : null;
      places.push({ n: "Staterooms " + deck + "000" + (top ? " to about " + top : " and up"), deck: deck, pos: info ? (info.span[0] + info.span[1]) / 2 : 0.4, side: "both",
        note: "Low numbers at the front. Odd numbers starboard (right), even numbers port (left). A launderette is on each stateroom deck; add it below when you find it.", rooms: true });
    }
    if (mark) places.push(mark);
    places.sort(function (a, b) { return (a.pos == null ? 2 : a.pos) - (b.pos == null ? 2 : b.pos); });
    var y = function (p) { return 26 + (p == null ? 0.5 : p) * (H - 52); };
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(Ship.deckName(deck)) + ' seen from above, front of the ship at the top">' +
      '<path d="M46 6 C74 40 80 70 80 110 V' + (H - 30) + " Q80 " + (H - 8) + " 46 " + (H - 8) + " Q12 " + (H - 8) + " 12 " + (H - 30) + ' V110 C12 70 18 40 46 6Z" fill="var(--soft)" stroke="var(--muted)" stroke-width="1.5"/>' +
      '<text x="4" y="' + H / 2 + '" font-size="9" fill="var(--port)" transform="rotate(-90 8 ' + H / 2 + ')" text-anchor="middle">PORT</text>' +
      '<text x="88" y="' + H / 2 + '" font-size="9" fill="var(--stbd)" transform="rotate(90 86 ' + H / 2 + ')" text-anchor="middle">STARBOARD</text>';
    if (info) svg += '<rect x="20" y="' + y(info.span[0]) + '" width="52" height="' + (y(info.span[1]) - y(info.span[0])) + '" rx="6" fill="none" stroke="var(--muted)" stroke-dasharray="3 3"/>';
    var list = "", lastZone = null, used = {};
    places.forEach(function (p, i) {
      var x = p.side === "port" ? 30 : p.side === "stbd" ? 62 : 46, yy = Math.round(y(p.pos));
      while (used[x + ":" + yy]) yy += 17; used[x + ":" + yy] = 1;
      var you = p === mark;
      svg += '<circle cx="' + x + '" cy="' + yy + '" r="8.5" fill="' + (you ? "var(--accent)" : "var(--navy)") + '"/><text x="' + x + '" y="' + (yy + 3.5) + '" font-size="10" font-weight="700" fill="#fff" text-anchor="middle">' + (i + 1) + "</text>";
      var z = Ship.zone(p.pos) || "check on board";
      if (z !== lastZone) { list += '<li class="zone" style="background:none;border:0;padding:0">' + (z === "forward" ? "Front" : z === "midship" ? "Middle" : z === "aft" ? "Back" : "Position not known") + "</li>"; lastZone = z; }
      var side = p.side === "port" ? "Port (left)" : p.side === "stbd" ? "Starboard (right)" : "";
      list += '<li' + (you ? ' class="you"' : "") + '><span class="num">' + (i + 1) + "</span>" + esc(p.n) + (side || p.note ? "<small>" + esc([side, p.note].filter(Boolean).join(". ")) + "</small>" : "") + "</li>";
    });
    svg += '<text x="46" y="22" font-size="9" fill="var(--muted)" text-anchor="middle">FRONT</text></svg>';
    return '<div class="deck">' + svg + "<ol>" + list + "</ol></div>";
  }

  // ---- Find a place
  function renderResults() {
    var q = $("q").value.trim();
    var found = Ship.search(q, mine);
    $("results").innerHTML = found.length ? found.map(function (p) {
      return '<button type="button" class="item" data-id="' + esc(p.id) + '"><b>' + esc(p.n) + "</b><span>" + esc(Ship.describe(p)) + "</span></button>";
    }).join("") : '<p class="small">Nothing matches. Try a shorter word, or look through the Decks tab.</p>';
  }
  $("q").addEventListener("input", renderResults);
  $("results").addEventListener("click", function (e) {
    var b = e.target.closest(".item"); if (!b) return;
    dest = allPlaces().filter(function (p) { return p.id === b.getAttribute("data-id"); })[0]; showDest();
  });
  function showDest() {
    var on = !!dest;
    $("dest").hidden = !on; $("results").hidden = on; $("q").hidden = on;
    document.querySelector("#tab-find > h2").hidden = on;
    if (!on) return;
    $("destName").textContent = dest.n; $("destWhere").textContent = Ship.describe(dest) + (dest.note ? ". " + dest.note : "");
    $("fromRoom").hidden = !myRoom();
    if (!fromMode || (fromMode === "room" && !myRoom())) fromMode = myRoom() ? "room" : "none";
    renderSteps();
  }
  $("destClear").addEventListener("click", function () { dest = null; showDest(); });
  [].forEach.call(document.querySelectorAll("[data-from]"), function (b) {
    b.addEventListener("click", function () { fromMode = b.getAttribute("data-from"); renderSteps(); });
  });
  function placeOptions(sel, keep) {
    sel.innerHTML = Ship.DECKS.slice().reverse().map(function (d) {
      var ps = Ship.placesOn(d.d, mine).filter(function (p) { return p.k !== "crew"; });
      return ps.length ? '<optgroup label="' + esc(d.name) + '">' + ps.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === keep ? " selected" : "") + ">" + esc(p.n) + "</option>"; }).join("") + "</optgroup>" : "";
    }).join("");
  }
  function renderSteps() {
    [].forEach.call(document.querySelectorAll("[data-from]"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-from") === fromMode); });
    $("fromDoor").hidden = fromMode !== "door"; $("fromPlace").hidden = fromMode !== "place";
    var from = null, err = "";
    if (fromMode === "room") from = myRoom();
    else if (fromMode === "door") { var c = Ship.cabin($("doorNo").value, cls); if (c.ok) from = c; else if ($("doorNo").value.trim()) err = c.why; }
    else if (fromMode === "place") from = allPlaces().filter(function (p) { return p.id === $("placeSel").value; })[0];
    $("stepsErr").hidden = !err; $("stepsErr").textContent = err;
    var steps = from ? Ship.route(from, dest) : fromMode === "none"
      ? ["Find the nearest stairs or elevator and look at the deck number on the wall.", "Go to " + Ship.deckName(dest.deck) + ".", "You are looking for " + dest.n + ": " + Ship.describe(dest) + ". The Which way? tab helps you tell front from back."]
      : [];
    $("steps").innerHTML = steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    var old = $("destDeck"); if (old) old.remove();
    $("steps").insertAdjacentHTML("afterend", '<div id="destDeck"><h2>' + esc(Ship.deckName(dest.deck)) + "</h2>" + deckHtml(dest.deck) + "</div>");
  }
  $("doorNo").addEventListener("input", renderSteps);
  $("placeSel").addEventListener("change", renderSteps);

  // ---- My stateroom
  function renderRoom() {
    var c = myRoom();
    $("roomCard").hidden = !c; $("roomNo").value = room;
    if (!c) return;
    $("roomName").textContent = "Stateroom " + c.number; $("roomWhere").textContent = Ship.describe(c);
    $("roomDeck").innerHTML = deckHtml(c.deck, c.pos == null ? null : { n: "My stateroom " + c.number, deck: c.deck, pos: c.pos, side: c.side, note: c.rough ? "Position is an estimate" : "" });
    renderBack();
  }
  function renderBack() {
    var c = myRoom(); if (!c) return;
    var from = allPlaces().filter(function (p) { return p.id === $("backSel").value; })[0];
    $("backSteps").innerHTML = from ? Ship.route(from, c).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") : "";
  }
  $("backSel").addEventListener("change", function () { store.set("back", $("backSel").value); renderBack(); });
  function saveRoom() {
    var c = Ship.cabin($("roomNo").value, cls);
    $("roomErr").hidden = c.ok; $("roomErr").textContent = c.ok ? "" : c.why;
    if (!c.ok) return;
    room = c.number; store.set("room", room); renderRoom();
  }
  $("roomSave").addEventListener("click", saveRoom);
  $("roomNo").addEventListener("keydown", function (e) { if (e.key === "Enter") saveRoom(); });
  $("roomForget").addEventListener("click", function () { room = ""; store.set("room", ""); renderRoom(); });

  // ---- Which way?
  function renderWay() {
    var v = $("wayNo").value.trim(), b = v ? Ship.bearings(v, cls) : null;
    $("wayErr").hidden = !(b && !b.ok && v.length >= 4); $("wayErr").textContent = b && !b.ok ? b.why : "";
    $("wayLines").innerHTML = b && b.ok ? b.lines.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") : "";
    $("wayDeck").innerHTML = b && b.ok && b.cabin.pos != null ? deckHtml(b.cabin.deck, { n: "You are near door " + b.cabin.number, deck: b.cabin.deck, pos: b.cabin.pos, side: b.cabin.side, note: b.cabin.rough ? "Position is an estimate" : "" }) : "";
  }
  $("wayNo").addEventListener("input", renderWay);

  // ---- Decks
  function renderDecks() {
    $("deckPick").innerHTML = Ship.DECKS.map(function (d) { return '<button type="button" class="chip" data-deck="' + d.d + '" aria-pressed="' + (d.d === deckShown) + '">' + (d.d === 0 ? "A" : d.d) + "</button>"; }).join("");
    var d = Ship.DECKS.filter(function (x) { return x.d === deckShown; })[0];
    $("deckView").innerHTML = "<h2>" + esc(d.name) + '</h2><p class="small">' + esc(d.what) + "</p>" + deckHtml(deckShown);
    $("mine").innerHTML = mine.map(function (p) { return '<div class="item mine"><span><b>' + esc(p.n) + "</b> · " + esc(Ship.describe(p)) + '</span><button type="button" class="link" data-rm="' + esc(p.id) + '">Remove</button></div>'; }).join("");
  }
  $("deckPick").addEventListener("click", function (e) { var b = e.target.closest("[data-deck]"); if (!b) return; deckShown = +b.getAttribute("data-deck"); store.set("deck", deckShown); renderDecks(); });
  $("addDeck").innerHTML = Ship.DECKS.map(function (d) { return '<option value="' + d.d + '">' + esc(d.name) + "</option>"; }).join("");
  $("addSave").addEventListener("click", function () {
    var n = $("addName").value.trim(); if (!n) { $("addName").focus(); return; }
    mine.push({ id: "mine-" + Date.now(), n: n, deck: +$("addDeck").value, pos: +$("addZone").value, side: $("addSide").value || null, k: "mine", note: "Added by you" });
    store.set("mine", mine); $("addName").value = ""; deckShown = +$("addDeck").value; refreshAll();
  });
  $("mine").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rm]"); if (!b) return;
    mine = mine.filter(function (p) { return p.id !== b.getAttribute("data-rm"); }); store.set("mine", mine); refreshAll();
  });

  function refreshAll() {
    placeOptions($("placeSel"), $("placeSel").value || "living"); placeOptions($("backSel"), store.get("back", "restaurant"));
    $("addDeck").value = String(deckShown);
    renderResults(); showDest(); renderRoom(); renderWay(); renderDecks();
  }
  shipNote(); refreshAll(); showTab(store.get("tab", "find"));
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () {});
})();
