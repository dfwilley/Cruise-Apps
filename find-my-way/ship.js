/* Find My Way: ship layouts and the wayfinding logic. No screen code here, so Node can test it.
   Layout facts come from public deck-plan summaries of Viking's ocean ships (see README). Positions along
   the ship are approximate: pos runs from 0 (bow, the front) to 1 (stern, the back). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Ship = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // side: "port" (left when facing the bow), "stbd" (right), "both" (spans the ship) or null (not known)
  var PLACES = [
    { id: "medical", n: "Medical Center", deck: 0, pos: 0.5, side: null, k: "help" },
    { id: "gangway", n: "Gangway / tender boarding", deck: 0, pos: 0.5, side: null, k: "help", note: "Usually Deck A, but it changes by port. Follow the signs on the day." },
    { id: "spa", n: "The Spa (LivNordic)", deck: 1, pos: 0.1, side: "both", k: "well" },
    { id: "fitness", n: "Fitness Center", deck: 1, pos: 0.18, side: null, k: "well" },
    { id: "salon", n: "Salon", deck: 1, pos: 0.22, side: null, k: "well" },
    { id: "shop1", n: "Shop (Deck 1)", deck: 1, pos: 0.36, side: null, k: "shop" },
    { id: "living", n: "The Living Room (atrium)", deck: 1, pos: 0.5, side: "both", k: "lounge" },
    { id: "guest", n: "Guest Services", deck: 1, pos: 0.5, side: null, k: "help" },
    { id: "excursions", n: "Explorers' Desk (shore excursions)", deck: 1, pos: 0.5, side: null, k: "help" },
    { id: "vikingbar", n: "Viking Bar", deck: 1, pos: 0.56, side: null, k: "lounge" },
    { id: "manfredis", n: "Manfredi's Italian Restaurant", deck: 1, pos: 0.8, side: null, k: "food" },
    { id: "chefs", n: "The Chef's Table", deck: 1, pos: 0.8, side: null, k: "food" },
    { id: "kitchen", n: "The Kitchen Table", deck: 1, pos: 0.86, side: null, k: "food" },
    { id: "private", n: "Private Dining", deck: 1, pos: 0.86, side: null, k: "food" },
    { id: "theater", n: "The Theater", deck: 2, pos: 0.1, side: "both", k: "show" },
    { id: "cinema", n: "Cinemas", deck: 2, pos: 0.22, side: null, k: "show" },
    { id: "torshavn", n: "Torshavn (music and dancing)", deck: 2, pos: 0.3, side: null, k: "lounge" },
    { id: "shop2", n: "Shops (Deck 2)", deck: 2, pos: 0.38, side: null, k: "shop" },
    { id: "atrium2", n: "Atrium, upper level", deck: 2, pos: 0.5, side: "both", k: "lounge" },
    { id: "promenade", n: "Promenade (outdoor walk-around deck)", deck: 2, pos: 0.5, side: "both", k: "out", note: "Runs all the way around the ship; doors on both sides." },
    { id: "restaurant", n: "The Restaurant", deck: 2, pos: 0.85, side: "both", k: "food" },
    { id: "bridge", n: "Bridge (crew only)", deck: 6, pos: 0.06, side: "both", k: "crew" },
    { id: "explorers", n: "Explorers' Lounge", deck: 7, pos: 0.05, side: "both", k: "lounge", note: "Two levels: Decks 7 and 8, at the very front." },
    { id: "mamsens", n: "Mamsen's", deck: 7, pos: 0.08, side: null, k: "food", note: "Inside the Explorers' Lounge." },
    { id: "owners", n: "Owner's Suite", deck: 7, pos: 0.14, side: "stbd", k: "room" },
    { id: "winter", n: "Wintergarden", deck: 7, pos: 0.42, side: null, k: "lounge" },
    { id: "pool", n: "Main Pool", deck: 7, pos: 0.52, side: "both", k: "out" },
    { id: "grill", n: "Pool Grill", deck: 7, pos: 0.62, side: null, k: "food" },
    { id: "poolbar", n: "Pool Bar", deck: 7, pos: 0.62, side: null, k: "lounge" },
    { id: "worldcafe", n: "World Café", deck: 7, pos: 0.8, side: "both", k: "food" },
    { id: "aquavit", n: "Aquavit Terrace", deck: 7, pos: 0.92, side: "both", k: "out" },
    { id: "infinity", n: "Infinity Pool and hot tub", deck: 7, pos: 0.97, side: "both", k: "out" },
    { id: "explorers8", n: "Explorers' Lounge, upper level", deck: 8, pos: 0.05, side: "both", k: "lounge" },
    { id: "sun8", n: "Sun Deck", deck: 8, pos: 0.55, side: "both", k: "out" },
    { id: "sports", n: "Sports Deck", deck: 9, pos: 0.5, side: "both", k: "out", note: "Putting green, shuffleboard, bocce, outdoor gym and the jogging track." }
  ];

  var DECKS = [
    { d: 9, name: "Deck 9", what: "Sports Deck" },
    { d: 8, name: "Deck 8", what: "Staterooms, Sun Deck, Explorers' Lounge (upper)" },
    { d: 7, name: "Deck 7", what: "Explorers' Lounge, pools, World Café, some staterooms" },
    { d: 6, name: "Deck 6", what: "Staterooms, bridge" },
    { d: 5, name: "Deck 5", what: "Staterooms" },
    { d: 4, name: "Deck 4", what: "Staterooms" },
    { d: 3, name: "Deck 3", what: "Staterooms" },
    { d: 2, name: "Deck 2", what: "Theater, shops, Promenade, The Restaurant" },
    { d: 1, name: "Deck 1", what: "Spa, The Living Room, Guest Services, restaurants" },
    { d: 0, name: "Deck A", what: "Medical Center, gangway" }
  ];
  var CABIN_DECKS = [3, 4, 5, 6, 7, 8];

  /* Stateroom numbers. The first digit is the deck. Low numbers are at the bow and they climb toward the stern;
     odd numbers are on the starboard (right) side, even on the port (left) side.
     max = highest stateroom number on that deck (last three digits); span = the part of the ship's length the
     staterooms cover. sure:false means the highest number is an estimate, so the position is only rough. */
  var CLASSES = {
    star: {
      name: "Original ships (about 930 guests)",
      note: "Built 2015 to 2023. All nine share one layout.",
      ships: ["Viking Star", "Viking Sea", "Viking Sky", "Viking Orion", "Viking Jupiter", "Viking Venus", "Viking Mars", "Viking Neptune", "Viking Saturn"],
      cabins: {
        3: { max: 97, span: [0.08, 0.92], sure: true }, 4: { max: 123, span: [0.08, 0.92], sure: true },
        5: { max: 123, span: [0.08, 0.92], sure: false }, 6: { max: 123, span: [0.1, 0.92], sure: false },
        7: { max: 18, span: [0.1, 0.3], sure: false }, 8: null
      }
    },
    vela: {
      name: "Newer, slightly longer ships (about 998 guests)",
      note: "Built from 2024. About 10 m longer with 35 more staterooms; public rooms are on the same decks.",
      ships: ["Viking Vela", "Viking Vesta", "Viking Mira", "Viking Libra", "Viking Astrea", "Viking Lyra"],
      cabins: {
        3: { max: 105, span: [0.08, 0.92], sure: false }, 4: { max: 131, span: [0.08, 0.92], sure: false },
        5: { max: 131, span: [0.08, 0.92], sure: false }, 6: { max: 131, span: [0.1, 0.92], sure: false },
        7: { max: 18, span: [0.1, 0.3], sure: true }, 8: null
      }
    }
  };

  function classOf(ship) {
    for (var k in CLASSES) if (CLASSES[k].ships.indexOf(ship) >= 0) return k;
    return "vela"; // ships not listed yet are the newest ones
  }
  function ships() {
    var out = [];
    Object.keys(CLASSES).forEach(function (k) { CLASSES[k].ships.forEach(function (s) { out.push({ name: s, cls: k }); }); });
    return out.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  }

  function deckName(d) { return d === 0 ? "Deck A" : "Deck " + d; }
  function zone(pos) { return pos == null ? null : pos < 0.34 ? "forward" : pos < 0.67 ? "midship" : "aft"; }
  var ZONE_WORDS = { forward: "toward the front (bow)", midship: "in the middle of the ship", aft: "toward the back (stern)" };
  var SIDE_WORDS = { port: "port side (left when you face the front)", stbd: "starboard side (right when you face the front)", both: "across the ship" };

  /** Read a stateroom number. Returns {ok:false, why} or {ok:true, number, deck, side, pos, rough}. */
  function cabin(text, cls) {
    var s = String(text == null ? "" : text).replace(/\D/g, "");
    if (s.length !== 4) return { ok: false, why: "Stateroom numbers have four digits, like 4052." };
    var deck = +s[0], n = +s.slice(1), C = CLASSES[cls] || CLASSES.vela;
    if (CABIN_DECKS.indexOf(deck) < 0) return { ok: false, why: "Staterooms are on Decks 3 to 8, so the number starts with 3, 4, 5, 6, 7 or 8." };
    var info = C.cabins[deck], pos = null, rough = true;
    if (info) {
      if (n > info.max + (info.sure ? 4 : 20)) return { ok: false, why: "That number looks too high for " + deckName(deck) + ". Check the door plate." };
      var f = Math.min(1, n / info.max);
      pos = info.span[0] + f * (info.span[1] - info.span[0]);
      rough = !info.sure;
    }
    return { ok: true, number: s, deck: deck, side: n % 2 ? "stbd" : "port", pos: pos, rough: rough, n: "Stateroom " + s, k: "room", isCabin: true };
  }

  /** Plain-language description of where something is. */
  function describe(p) {
    var bits = [deckName(p.deck)];
    var z = zone(p.pos);
    if (z) bits.push((p.rough ? "roughly " : "") + ZONE_WORDS[z]);
    if (p.side && SIDE_WORDS[p.side] && p.side !== "both") bits.push(SIDE_WORDS[p.side]);
    return bits.join(", ");
  }

  /** Steps from one spot to another. Each spot is a place or a result of cabin(). */
  function route(from, to) {
    var steps = [];
    if (from.deck === to.deck && from.pos != null && to.pos != null && Math.abs(from.pos - to.pos) < 0.06 && !(from.isCabin && to.isCabin)) {
      steps.push("You are already next to it. " + to.n + " is on this deck, close by.");
      return steps;
    }
    var along = null;
    if (from.pos != null && to.pos != null) {
      var d = to.pos - from.pos;
      if (Math.abs(d) >= 0.06) along = d < 0 ? "forward" : "aft";
    }
    var hint = along == null ? "" : along === "forward" ? " Stairs and elevators toward the front will put you closest." : " Stairs and elevators toward the back will put you closest.";
    if (from.deck !== to.deck) {
      var n = Math.abs(to.deck - from.deck), up = to.deck > from.deck;
      steps.push("Go " + (up ? "up" : "down") + " " + n + " deck" + (n > 1 ? "s" : "") + " to " + deckName(to.deck) + " by the nearest stairs or elevator." + hint);
    }
    if (along) {
      var how = along === "forward" ? "Walk forward, toward the front of the ship (the bow)" : "Walk aft, toward the back of the ship (the stern)";
      if (to.isCabin) how += along === "forward" ? ". Stateroom numbers get smaller as you go" : ". Stateroom numbers get bigger as you go";
      else if (from.isCabin && from.deck === to.deck) how += along === "forward" ? ", the way the stateroom numbers get smaller" : ", the way the stateroom numbers get bigger";
      steps.push(how + ".");
    } else if (to.pos == null) {
      steps.push(to.isCabin ? "On that deck, follow the stateroom numbers: smaller toward the front, bigger toward the back." : "Look for it on the deck plan by the stairs when you get there.");
    }
    if (to.isCabin) steps.push("Stateroom " + to.number + " is on the " + SIDE_WORDS[to.side] + ". " + (to.side === "stbd" ? "Odd" : "Even") + " numbers are on that side.");
    else if (to.side === "port" || to.side === "stbd") steps.push(to.n + " is on the " + SIDE_WORDS[to.side] + ".");
    steps.push("You are looking for " + to.n + ": " + describe(to) + "." + (to.note ? " " + to.note : "") );
    return steps;
  }

  /** "Which way is forward?" from the number on the nearest stateroom door. */
  function bearings(text, cls) {
    var c = cabin(text, cls);
    if (!c.ok) return c;
    var lines = [
      "You are on " + deckName(c.deck) + ", on the " + SIDE_WORDS[c.side] + ".",
      "Walk the way the numbers get SMALLER and you are heading to the front of the ship (the bow).",
      "Walk the way the numbers get BIGGER and you are heading to the back (the stern).",
      c.side === "stbd"
        ? "Stand with your back to this door: the front of the ship is to your right."
        : "Stand with your back to this door: the front of the ship is to your left."
    ];
    var z = zone(c.pos);
    if (z) lines.push("You are " + (c.rough ? "roughly " : "") + ZONE_WORDS[z] + ".");
    return { ok: true, cabin: c, lines: lines };
  }

  function placesOn(deck, extra) {
    return PLACES.concat(extra || []).filter(function (p) { return p.deck === deck; })
      .sort(function (a, b) { return (a.pos == null ? 2 : a.pos) - (b.pos == null ? 2 : b.pos); });
  }
  function search(q, extra) {
    var words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    return PLACES.concat(extra || []).filter(function (p) {
      if (p.k === "crew") return false;
      var hay = (p.n + " " + deckName(p.deck) + " " + (p.note || "")).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    }).sort(function (a, b) { return a.n < b.n ? -1 : 1; });
  }

  return { PLACES: PLACES, DECKS: DECKS, CLASSES: CLASSES, CABIN_DECKS: CABIN_DECKS, classOf: classOf, ships: ships, deckName: deckName,
    zone: zone, cabin: cabin, describe: describe, route: route, bearings: bearings, placesOn: placesOn, search: search,
    ZONE_WORDS: ZONE_WORDS, SIDE_WORDS: SIDE_WORDS };
});
