const assert = require("assert"), S = require("../find-my-way/ship.js");

// Every place is complete, on a real deck, with a unique id
const ids = new Set();
for (const p of S.PLACES) {
  assert(p.id && p.n && Number.isInteger(p.deck) && p.deck >= 0 && p.deck <= 9, p.n);
  assert(p.pos == null || (p.pos >= 0 && p.pos <= 1), p.n);
  assert([null, "port", "stbd", "both"].includes(p.side), p.n);
  assert(!ids.has(p.id), "repeated id " + p.id); ids.add(p.id);
}
assert.equal(S.DECKS.length, 10);

// Ships and classes
assert.equal(S.classOf("Viking Libra"), "vela"); assert.equal(S.classOf("Viking Sea"), "star");
assert.equal(S.ships().length, 15); assert.equal(new Set(S.ships().map((s) => s.name)).size, 15);

// Stateroom numbers: first digit is the deck, odd is starboard, even is port, low numbers forward
let c = S.cabin("4041", "star"); assert(c.ok); assert.equal(c.deck, 4); assert.equal(c.side, "stbd"); assert.equal(S.zone(c.pos), "midship"); assert(!c.rough);
assert.equal(S.zone(S.cabin("4011", "star").pos), "forward");
c = S.cabin("4118", "star"); assert.equal(c.side, "port"); assert.equal(S.zone(c.pos), "aft");
c = S.cabin(" 3050 ", "star"); assert.equal(S.zone(c.pos), "midship");
c = S.cabin("7005", "vela"); assert.equal(c.deck, 7); assert.equal(S.zone(c.pos), "forward"); assert(!c.rough);
assert(S.cabin("5060", "vela").rough, "estimated decks say so");
c = S.cabin("8020", "vela"); assert(c.ok); assert.equal(c.pos, null);
assert(!S.cabin("405", "star").ok); assert(!S.cabin("2010", "star").ok); assert(!S.cabin("9001", "star").ok); assert(!S.cabin("3190", "star").ok); assert(!S.cabin("", "star").ok);

// Descriptions
assert.equal(S.deckName(0), "Deck A");
assert(/Deck 2.*back/.test(S.describe(S.PLACES.find((p) => p.id === "restaurant"))));
assert(/roughly/.test(S.describe(S.cabin("5060", "vela"))));

// Routes
const P = (id) => S.PLACES.find((p) => p.id === id);
let r = S.route(S.cabin("4010", "star"), P("restaurant"));
assert(/down 2 decks to Deck 2/.test(r[0])); assert(/toward the back/.test(r[0])); assert(/Walk aft/.test(r[1]));
r = S.route(P("restaurant"), P("explorers"));
assert(/up 5 decks to Deck 7/.test(r[0])); assert(/Walk forward/.test(r[1]));
r = S.route(P("theater"), S.cabin("4118", "star"));
assert(/up 2 decks/.test(r[0])); assert(/numbers get bigger/.test(r[1])); assert(r.some((s) => /port side/.test(s) && /Even/.test(s)));
r = S.route(P("worldcafe"), P("medical")); assert(/down 7 decks to Deck A/.test(r[0]));
r = S.route(P("guest"), P("excursions")); assert.equal(r.length, 1); assert(/already next to it/.test(r[0]));
r = S.route(P("pool"), S.cabin("8020", "vela")); assert(/up 1 deck to Deck 8/.test(r[0])); assert(r.some((s) => /follow the stateroom numbers/.test(s)));
r = S.route(S.cabin("4010", "star"), S.cabin("4012", "star")); assert(r.some((s) => /Stateroom 4012/.test(s)));

// Which way is forward
let b = S.bearings("4041", "star"); assert(b.ok); assert(/starboard/.test(b.lines[0])); assert(/SMALLER/.test(b.lines[1])); assert(/to your right/.test(b.lines[3])); // back to a starboard door you face port, so the bow is on your right
b = S.bearings("5060", "vela"); assert(/port/.test(b.lines[0])); assert(/to your left/.test(b.lines[3]));
assert(!S.bearings("12", "star").ok);

// Search and deck lists
assert.equal(S.search("restaurant")[0].id, "manfredis"); assert(S.search("deck 7 pool").length >= 2); assert.equal(S.search("bridge").length, 0);
const d7 = S.placesOn(7); assert.equal(d7[0].id, "explorers"); assert.equal(d7[d7.length - 1].id, "infinity");
assert.equal(S.placesOn(3, [{ id: "x", n: "Laundry", deck: 3, pos: 0.5, side: "port" }]).length, 1);
console.log("Find My Way: places, ships, stateroom numbers, routes, bearings and search passed.");
