import { tt } from "../core/i18n.js";
import { isRude } from "../rules/words.js";
import { MAPS } from "../data/content.js";
import { QR } from "./qr.js";
import { acctRender, acctSaveTeams, authId, seatFor } from "../net/account.js";
import { LS } from "../core/store.js";
import { $, S, esc, fb } from "../core/base.js";
import { MAX_GAP, fixTeam, newExp } from "../rules/route.js";
import { APP, appHtml, settingsHtml, syncSettings } from "./settings.js";
import { openScreen, openTeam } from "../net/session.js";
import { SIM, simOf } from "./menu.js";
import { avatarSrc, profile } from "../rules/profile.js";
import { profWhere } from "../rules/points.js";
import { profileHtml } from "./profile-summary.js";
import { openCharTitle } from "./climber-select.js";
import { openWardrobe } from "./wardrobe-panel.js";
import { openProfile } from "./profile-panel.js";
import { renderProfileCard } from "./profile-card.js";
import { showInviteSheet } from "./invite-sheet.js";
import { suggestTeamName } from "../data/team-names.js";
import { sfx } from "../audio/sfx.js";
import { MUSIC } from "../audio/music.js";
import { AMB } from "../audio/ambience.js";
import { homeMenu, showHome } from "./title.js";
import { lbCardHtml, lbCardOpen } from "./leaderboard-panel.js";
import { FX, RM } from "../scene/state.js";
import { drawTopo } from "../scene/director.js";
function rememberTeam(code, name) {
  S.myTeams = [{ code, name }, ...S.myTeams.filter(x => x.code !== code)].slice(0, 12);
  LS.set("teams", S.myTeams);
  if (typeof acctSaveTeams === "function") acctSaveTeams();
}
// (a name with a rude word in it isn't taken: js/rules/words.js)
let rudeName = false;
const noName = () => (rudeName ? tt("Please pick another name.") : tt("Add your name first."));
function readName() {
  const el = $("#myname");
  const v = ((el ? el.value : S.myName) || "").trim().slice(0, 24);
  rudeName = isRude(v);
  if (rudeName) return "";
  if (v) {
    S.myName = v;
    LS.set("name", v);
  }
  return v;
}
function randCode() {
  const a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}
export const inviteLink = code => location.origin + location.pathname + "#t-" + code;
/* Two ways to play. On your own device: the whole game on each climber's screen. On a big screen: one screen (a TV,
   a laptop) shows the climb and the questions and a QR code; each climber scans it and their phone becomes the
   controller, with only the question and the buttons on it. The big screen is not a climber: it only watches the
   team (S.mode "tv"); a phone that joined by the code is a climber like any other, laid out as a controller ("pad"). */
export const TV = () => S.mode === "tv",
  PAD = () => S.mode === "pad";
const padLink = code => location.origin + location.pathname + "#pad-" + code;
export const setMode = m => {
  S.mode = m || null;
  document.body.classList.toggle("tv", m === "tv");
  document.body.classList.toggle("pad", m === "pad");
  if (typeof FX !== "undefined" && FX.fit) requestAnimationFrame(() => FX.fit && FX.fit());
}; // (the big screen lays the climb out differently)
export const qrHtml = code =>
  typeof QR !== "undefined" ? QR.svg(padLink(code), { label: tt("QR code to join with your phone") }) : "";
export function renderLobby(invite) {
  if (typeof MUSIC !== "undefined") MUSIC.want(true, "home"); // the full theme on the home screen (js/audio/music.js)
  AMB.scene("title"); // (and a high night wind under it)
  $("#teambar").innerHTML = "";
  $("#homeBtn").hidden = true;
  $("#hud").hidden = true;
  const main = $("#main");
  main.className = "lobby";
  main.scrollTop = 0;
  main.hidden = true;
  // the title screen (js/ui/title.js) holds the menu; each menu item opens its own panel here, over the painting.
  // The name card shows with every panel that needs it (data-for)
  main.innerHTML = `
    <button class="linkbtn back mplank" id="backBtn">◀ ${tt("Back")}</button>
    <div class="msheet"><div class="mplank mtitle" id="sheetTitle"></div><div class="mbody">
    ${
      invite
        ? invite.pad
          ? `<div class="card" data-for="secJoin"><h3>${tt("Your phone is the controller")}</h3><p class="note">${tt("The climb plays on the big screen. Add your name below, then press Join.")}</p></div>`
          : `<div class="card invite" id="secInv">${invite.char && typeof avatarSrc === "function" ? `<img class="invav" src="${avatarSrc(invite.char)}" alt="">` : ""}<h3>${invite.by ? tt("{name} is waiting on the rope", { name: esc(invite.by) }) : tt("You're invited")}</h3>
        <p class="note">${tt("Join <strong>{team}</strong> and climb together.", { team: esc(invite.name) })}</p>
        <input type="text" id="invName" maxlength="24" placeholder="${tt("Your name")}" value="${esc(S.myName)}" autocomplete="nickname" aria-label="${tt("Your name")}"><button class="btn rope invgo" id="invJoin">${invite.by ? tt("Join {name}", { name: esc(invite.by) }) : tt("Join the rope team")}</button><div class="err" id="invErr"></div></div>`
        : ""
    }
    <div class="card" data-for="secNew secJoin secCont secAcct"><h3>${tt("Your name")}</h3>
      <input type="text" id="myname" maxlength="24" placeholder="${tt("What your partner sees")}" value="${esc(S.myName)}" autocomplete="nickname">
    </div>
    ${S.myTeams.length ? `<div class="card" id="secCont"><h3>${tt("Continue expedition")}</h3><div class="teams">${S.myTeams.map(x => `<button class="teamrow" data-code="${esc(x.code)}"><b>${esc(x.name)}</b><span>${esc(x.code)}</span></button>`).join("")}</div></div>` : ""}
    <div class="card" id="secJoin"><h3>${tt("Join team")}</h3>
      <div class="row"><input type="text" id="jcode" maxlength="6" placeholder="${tt("Team code")}" autocomplete="off" style="text-transform:uppercase" value="${invite ? esc(invite.code) : ""}"><button class="btn ${invite ? "rope" : ""}" id="joinBtn">${tt("Join")}</button></div>
      <div class="err" id="joinErr"></div><div id="seats"></div>
      <p class="note" style="margin-top:14px">${tt("Both of you in one room? Play on a big screen.")}</p>
      <button class="btn nav mplank" data-go="secTv">${tt("Play on a big screen")}</button>
    </div>
    <div class="card" id="secNew"><h3>${tt("New expedition")}</h3>
      <p class="note newas" id="newAs" hidden></p>
      <label class="note" for="tname">${tt("Rope team name")}</label>
      <div class="row tnrow"><input type="text" id="tname" maxlength="32" placeholder="${tt("e.g. Summit Seekers")}" value="${esc(suggestTeamName())}"><button class="btn tnroll" id="tnRoll" type="button" aria-label="${tt("Suggest another name")}" title="${tt("Suggest another name")}">↻</button></div>
      <button class="btn ${invite ? "" : "rope"}" id="createBtn">${tt("Create rope team")}</button>
      <div class="err" id="createErr"></div>
    </div>
    <div class="card" id="secTv"><h3>${tt("Play on a big screen")}</h3>
      <p class="note">${tt("This screen shows the climb and the questions. Each climber scans a QR code with their phone, and the phone becomes the controller.")}</p>
      <button class="btn rope" id="tvBtn">${tt("Show the QR code")}</button>
      <p class="note" style="margin-top:14px">${tt("Already climbing? Put a team on this screen with its code:")}</p>
      <div class="row"><input type="text" id="tvcode" maxlength="6" placeholder="${tt("Team code")}" autocomplete="off" style="text-transform:uppercase"><button class="btn" id="tvOpenBtn">${tt("Show team")}</button></div>
      <div class="err" id="tvErr"></div>
    </div>
    <div class="card" id="secHow"><h3>${tt("How to play")}</h3>
      <p class="note">${tt("You and your partner pick a mountain on the map and climb it together, one question per pitch, from base camp to the summit.")}</p>
      <ul class="qrules">
        <li>${tt("<b>Your own climb.</b> Every question has four answers. You both lock one in, in secret. Answer right and you climb a pitch; wrong, and you fall.")}</li>
        <li>${tt("<b>The rope.</b> You're tied together and can be at most {n} pitches apart. Get further ahead and the rope jerks and holds you until your partner catches up, so help each other.", { n: MAX_GAP })}</li>
        <li>${tt("<b>Hooks.</b> During a question, clip a hook into the wall where you hang. It stays there: a fall, yours or your partner's, stops at the highest hook below. With no hook below, you fall back to the last camp (the rope catches you {n} pitches below your partner).", { n: MAX_GAP })}</li>
        <li>${tt("<b>Gear.</b> Chalk wipes out two wrong answers. A hint gives you a clue.")}</li>
        <li>${tt("<b>Maps.</b> {maps}: six mountains each, along one road. Climb one to open the next. Climb a map's summit to collect it and open the next map. The further you go, the harder the questions, the less time you get and the fewer hooks you carry.", { maps: MAPS.map(M => esc(M.name)).join(", ") })}</li>
        <li>${tt("<b>Camps</b> restock your gear, and you pick one extra piece of gear for the climb on.")}</li>
        <li>${tt("<b>The rope radio</b> lets you talk when you're apart. Side by side, just talk.")}</li></ul></div>
    <div class="card" id="secProf"><h3>${tt("Climber profile")}</h3><div id="profBody">${typeof profileHtml === "function" ? profileHtml() : ""}</div></div>
    <div class="card" id="secAcct"><h3>${tt("Profile")}</h3><div id="pcBody"></div><h4 class="srule">${tt("Account")}</h4><div id="acctBody" class="acct"></div></div>
    <div class="card" id="secApp"><h3>${tt("Get the app")}</h3><div id="appBody">${appHtml()}</div></div>
    <div class="card" id="secSet"><h3>${tt("Settings")}</h3>
      <div class="golinks">
        <button class="btn nav mplank" data-go="secHow">${tt("How to play")}</button>
        <button class="btn nav mplank" data-go="secAcct">${tt("Profile")}</button>
        ${APP.installed() ? "" : `<button class="btn nav mplank" data-go="secApp">${tt("Get the app")}</button>`}
      </div>
      ${settingsHtml()}
    </div>
    ${lbCardHtml()}</div></div>`;
  drawTopo(null);
  $("#myname").onchange = readName;
  $("#tnRoll").onclick = () => {
    sfx("pop");
    $("#tname").value = suggestTeamName($("#tname").value);
  };
  $("#createBtn").onclick = () => {
    sfx("confirm");
    createTeam();
  };
  $("#tvBtn").onclick = () => openScreen(randCode());
  const tvOpen = () => {
    const c = ($("#tvcode").value || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(c)) {
      $("#tvErr").textContent = tt("Team codes are 6 letters and digits.");
      return;
    }
    openScreen(c);
  };
  $("#tvOpenBtn").onclick = tvOpen;
  $("#tvcode").onkeydown = e => {
    if (e.key === "Enter") tvOpen();
  };
  $("#joinBtn").onclick = () => joinTeam();
  $("#jcode").onkeydown = e => {
    if (e.key === "Enter") joinTeam();
  };
  main.querySelectorAll(".teamrow").forEach(b => (b.onclick = () => openTeam(b.dataset.code)));
  // (the corner account button opens the profile, and from there sign-in and the climber: S.openSec opens a card)
  S.openSec = id => open(id);
  const open = id => {
    if (id === "secProf" && typeof openProfile === "function") {
      openProfile();
      return;
    }
    if (id === "secChar" && typeof openCharTitle === "function") {
      openCharTitle();
      return;
    }
    if (id === "secWard") {
      openWardrobe();
      return;
    }
    main
      .querySelectorAll(".card")
      .forEach(c => (c.hidden = !(c.id === id || (c.dataset.for || "").split(" ").includes(id))));
    // (New expedition asks for your name only the first time; after that it says who you climb as)
    const known = id === "secNew" && !!S.myName;
    if (known) $("#myname").closest(".card").hidden = true;
    $("#newAs").hidden = !known;
    if (known)
      $("#newAs").innerHTML =
        tt("Climbing as <b>{name}</b>", { name: esc(S.myName) }) +
        ` · <button class="linkbtn" type="button" id="newAsChg">${tt("Change")}</button>`;
    $("#newAsChg")?.addEventListener("click", () => open("secAcct"));
    // (one sheet for every panel: the opened card's heading moves onto the sheet's plank; the invite keeps its own)
    const lead = main.querySelector("#" + id),
      title = id === "secInv" ? "" : lead?.querySelector(":scope > h3")?.textContent || "";
    main.querySelectorAll(".card").forEach(c => c.classList.toggle("lead", c === lead && !!title));
    $("#sheetTitle").textContent = title;
    $("#sheetTitle").hidden = !title;
    clearTimeout(S.lobbyT);
    main.classList.remove("leaving");
    main.hidden = false;
    main.scrollTop = 0;
    const mb = main.querySelector(".mbody");
    if (mb) mb.scrollTop = 0;
    homeMenu(false);
    main.classList.remove("arrive");
    void main.offsetWidth;
    main.classList.add("arrive");
    if (id === "secLb") lbCardOpen($("#secLb"));
    if (id === "secAcct") renderProfileCard($("#pcBody"));
    const f = { secJoin: "jcode", secNew: known ? "" : "myname" }[id];
    if (f) setTimeout(() => $("#" + f)?.focus({ preventScroll: true }), 60);
  };
  // (the panel slips away first; the menu comes back as it goes. A quick second tap never leaves it half gone)
  const close = () => {
    if (main.hidden || main.classList.contains("leaving")) return;
    main.classList.add("leaving");
    clearTimeout(S.lobbyT);
    S.lobbyT = setTimeout(
      () => {
        main.hidden = true;
        main.classList.remove("leaving", "arrive");
      },
      RM.matches ? 0 : 170
    );
    homeMenu(true);
  };
  $("#backBtn").onclick = () => {
    sfx("back");
    close();
  };
  main.onkeydown = e => {
    if (e.key === "Escape") close();
  };
  // (Continue says where the climber is: the next map to work on and the stars won there)
  const where = typeof profWhere === "function" ? profWhere(profile()) : null,
    wsub = where
      ? where.all
        ? tt("All maps collected · {s} of {of} stars", { s: where.stars, of: where.of })
        : tt("Next: {map} · {s} of {of} stars", { map: where.name, s: where.stars, of: where.of })
      : "";
  // (the reference's buttons; joining a partner's team is the "Join a team" corner; the account, the leaderboards and
  // the settings are the top corners; the rest is in Settings)
  showHome(
    [
      { id: "secNew", label: tt("New expedition") },
      ...(S.myTeams.length ? [{ id: "secCont", label: tt("Continue"), sub: wsub }] : []),
      { id: "secWard", label: tt("Wardrobe") },
      { id: "secSet", label: tt("Settings") }
    ],
    open,
    { id: "secJoin", label: tt("Join a team") },
    { name: S.myName || "" }
  );
  // (the links in the Settings and Join cards to the panels that left the title)
  main.querySelectorAll("[data-go]").forEach(
    b =>
      (b.onclick = () => {
        sfx("nav");
        open(b.dataset.go);
      })
  );
  // (the title is rebuilt with no panel open, as when a sign-in completes and the account's teams come in: its logo and
  // menu come back, unless a sheet such as the profile is still open over it; left stepped aside, the title was empty)
  if (!invite && !document.querySelector(".gscreen:not([data-closing])")) homeMenu(true);
  if (typeof acctRender === "function") acctRender();
  if (invite) {
    open(invite.pad ? "secJoin" : "secInv");
    const ij = $("#invJoin");
    // (joining from the invite: any problem shows on the invite; one that needs a choice of seat opens the full card)
    // (the invite has its own name field, kept in step with the name card that joining reads)
    const iN = $("#invName");
    if (iN) {
      iN.oninput = () => {
        $("#myname").value = iN.value;
      };
      iN.onkeydown = e => {
        if (e.key === "Enter") ij.click();
      };
    }
    if (ij)
      ij.onclick = async () => {
        sfx("confirm");
        if (iN) $("#myname").value = iN.value;
        await joinTeam();
        const e = $("#joinErr"),
          ie = $("#invErr");
        if (ie && e) ie.textContent = e.textContent;
        if ($("#seats") && $("#seats").innerHTML) open("secJoin");
      };
  }
  syncSettings();
}
async function createTeam() {
  const err = $("#createErr");
  const me = readName();
  if (!me) {
    err.textContent = noName();
    $("#myname").focus();
    return;
  }
  const name = ($("#tname").value || "").trim() || tt("Rope Team");
  if (isRude(name)) {
    err.textContent = tt("Please pick another team name.");
    $("#tname").focus();
    return;
  }
  const code = randCode();
  const btn = $("#createBtn");
  btn.disabled = true;
  const t = {
    name,
    code,
    createdAt: Date.now(),
    createdBy: S.uid,
    members: { [S.uid]: { name: me, joined: Date.now() } },
    ...seatOf(),
    exp: newExp(1),
    round: { id: 0, phase: "map", votes: {} },
    log: [{ at: Date.now(), text: `${name} roped up and opened the map.` }],
    stats: { rounds: 0, summits: 0, falls: 0 }
  };
  try {
    await fb.put("teams/" + code, t);
    rememberTeam(code, name);
    openTeam(code);
    // (then straight to asking the partner along, once the team is open)
    for (let i = 0; i < 40 && S.team?.code !== code; i++) await new Promise(r => setTimeout(r, 150));
    if (S.team?.code === code) showInviteSheet();
  } catch (e) {
    err.textContent = tt("Couldn't create the team. Check your connection and try again.");
    btn.disabled = false;
  }
}
// a new team's first seat: this device's sign-in (the rules check it, database.rules.json)
const seatOf = () => (authId() ? { auth: { a: { u: authId(), p: S.uid } } } : {});
// this device takes its seat in team t (joining, or taking its own place back on a device with the same sign-in)
function sitIn(t) {
  const k = seatFor(t, S.uid);
  if (k) t.auth = { ...(t.auth || {}), [k]: { u: authId(), p: S.uid } };
}
async function joinTeam() {
  const code = ($("#jcode").value || "").trim().toUpperCase();
  const err = $("#joinErr");
  err.textContent = "";
  $("#seats").innerHTML = "";
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    err.textContent = tt("Team codes are 6 letters and digits.");
    return;
  }
  const me = readName();
  if (!me) {
    err.textContent = noName();
    $("#myname").focus();
    return;
  }
  try {
    const { val, etag } = await fb.getTagged("teams/" + code);
    const t = fixTeam(val);
    if (!t && S.wantPad === code) {
      // (the big screen only shows the code: the first phone to scan it makes the team)
      const nt = {
        name: tt("Rope Team"),
        code,
        createdAt: Date.now(),
        createdBy: S.uid,
        members: { [S.uid]: { name: me, joined: Date.now() } },
        ...seatOf(),
        exp: newExp(1),
        round: { id: 0, phase: "map", votes: {} },
        log: [{ at: Date.now(), text: `${me} roped up and opened the map.` }],
        stats: { rounds: 0, summits: 0, falls: 0 }
      };
      if (!(await fb.put("teams/" + code, nt, etag))) {
        err.textContent = tt("Someone else just joined. Press Join again.");
        return;
      }
      rememberTeam(code, nt.name);
      openTeam(code);
      return;
    }
    if (!t) {
      err.textContent = tt("No rope team with that code.");
      return;
    }
    const ids = Object.keys(t.members);
    if (ids.includes(S.uid)) {
      rememberTeam(code, t.name);
      openTeam(code);
      return;
    }
    if (ids.length >= 2 && simOf(t)) {
      delete t.members[SIM];
      if (t.exp.up[SIM] != null) {
        t.exp.up[S.uid] = t.exp.up[SIM];
        delete t.exp.up[SIM];
      }
      if (t.round.leader === SIM) t.round.leader = S.uid;
      if (t.round.votes[SIM]) {
        t.round.votes[S.uid] = t.round.votes[SIM];
        delete t.round.votes[SIM];
      }
    } else if (ids.length >= 2) {
      err.textContent = tt(
        "This rope team already has two climbers. Playing on a new device? Take over your own place:"
      );
      $("#seats").innerHTML =
        `<div class="actions" style="margin-top:8px">${ids.map(id => `<button class="btn ghost" data-id="${esc(id)}">${tt("I'm {name}", { name: esc(t.members[id].name || tt("this climber")) })}</button>`).join("")}</div>`;
      $("#seats")
        .querySelectorAll("button")
        .forEach(b => (b.onclick = () => takeSeat(code, b.dataset.id)));
      return;
    }
    t.members[S.uid] = { name: me, joined: Date.now() };
    sitIn(t);
    t.log = t.log.slice(-39);
    t.log.push({ at: Date.now(), text: `${me} clipped into the rope.` });
    if (!(await fb.put("teams/" + code, t, etag))) {
      err.textContent = tt("The team just changed. Press Join again.");
      return;
    }
    rememberTeam(code, t.name);
    openTeam(code);
  } catch (e) {
    err.textContent = tt("Couldn't join. Check your connection and try again.");
  }
}
async function takeSeat(code, old) {
  const err = $("#joinErr");
  try {
    const { val, etag } = await fb.getTagged("teams/" + code);
    const t = fixTeam(val);
    if (!t || !t.members[old]) return;
    const m = t.members[old];
    delete t.members[old];
    t.members[S.uid] = { ...m, name: readName() || m.name };
    if (t.round.leader === old) t.round.leader = S.uid;
    if (t.exp.up[old] != null) {
      t.exp.up[S.uid] = t.exp.up[old];
      delete t.exp.up[old];
    }
    if (t.round.votes[old]) {
      t.round.votes[S.uid] = t.round.votes[old];
      delete t.round.votes[old];
    }
    sitIn(t);
    if (!(await fb.put("teams/" + code, t, etag))) {
      err.textContent = tt("The team just changed. Try again.");
      return;
    }
    rememberTeam(code, t.name);
    openTeam(code);
  } catch (e) {
    // (only the climber's own sign-in may take their place: a guest on a new device can't, an account can)
    err.textContent = tt("Couldn't take over that place. To move to a new device, sign in to your account on both.");
  }
}
