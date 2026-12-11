import { tt } from "../core/i18n.js";
import { LS } from "../core/store.js";
import { $, S, esc, fb, toast } from "../core/base.js";
import { renderLobby } from "../ui/lobby.js";
import { closeTeam, goLobby, openTeam } from "./session.js";
import { avatarOf, avatarSrc, profSync } from "../rules/profile.js";
import { openProfile } from "../ui/profile-panel.js";
/* ============================== ACCOUNTS ==============================
   Optional accounts, through Firebase Authentication: sign up or in with an email and password, or with Google.
   Everyone is signed in to Firebase from the start, as an anonymous guest, so the database can tell real players
   from anything else; creating an account turns that guest into a named one and keeps everything it had.

   A player's identity in the game stays their player id (S.uid, kept on the device). An account remembers it at
   users/<account id>: {pid, name, teams}. Signing in on another device takes up that player id and those rope teams,
   so every team, map, star and record follows the account. Signing out goes back to a fresh guest on this device.

   Until FIREBASE_WEB is filled in (Firebase console, Project settings, Your apps, Web app config), or if the sign-in
   service can't be reached, the game simply runs as before, with no sign-in and no token on its requests. */
const FIREBASE_WEB = {
  apiKey: "AIzaSyAdM4N-9OB4OqKz63NbtPnmro7kwP7VzDI", // (a web app's key is public by design; access is governed by the rules)
  authDomain: "pinnacle-5f36a.firebaseapp.com",
  databaseURL: "https://pinnacle-5f36a-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "pinnacle-5f36a",
  storageBucket: "pinnacle-5f36a.firebasestorage.app",
  messagingSenderId: "454707911322",
  appId: "1:454707911322:web:55ca94eabc516fbed49d23"
};
export const ACCT = { on: false, auth: null, user: null, token: null, ready: false, waiters: [] };
// this device's sign-in id (a guest's or an account's), which a rope team lists under auth so the database's rules let
// only its own climbers write to it (database.rules.json); null in test mode or before sign-in
export const authId = () => (window.TEST ? null : ACCT.user?.uid || null);
/* A team's two seats, auth.a and auth.b: each the sign-in {u} of one climber and their player id {p}. The rules let
   only those sign-ins write to the team (seat b may be taken once, by a second climber joining). seatFor gives the
   seat this device should hold in team t as player pid: its own, or the empty one; null if both are someone else's. */
export function seatFor(t, pid) {
  const u = authId(),
    A = t?.auth || {};
  if (!u) return null;
  for (const k of ["a", "b"]) if (A[k]?.u === u) return k;
  return !A.a ? "a" : !A.b ? "b" : null;
}
const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
function acctScript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = no;
    document.head.appendChild(s);
  });
}
// (a request waits for the first sign-in, at most a couple of seconds, so even the very first one carries a token)
// (also while the sign-in scripts are still loading: a request sent then went out without a token and was refused)
export function acctReady() {
  if (ACCT.ready) return Promise.resolve();
  return new Promise(r => {
    ACCT.waiters.push(r);
    setTimeout(r, 2500);
  });
}
function acctDone() {
  ACCT.ready = true;
  ACCT.waiters.splice(0).forEach(r => r());
}
async function acctStart() {
  if (window.TEST || !FIREBASE_WEB.apiKey) {
    acctDone();
    return;
  }
  try {
    await acctScript(SDK + "firebase-app-compat.js");
    await acctScript(SDK + "firebase-auth-compat.js");
  } catch (e) {
    acctDone();
    return;
  }
  ACCT.on = true;
  firebase.initializeApp(FIREBASE_WEB);
  const A = (ACCT.auth = firebase.auth());
  A.getRedirectResult()
    .then(r => {
      if (r && r.user) acctSignedIn();
    })
    .catch(e => acctError(e));
  A.onIdTokenChanged(async u => {
    ACCT.user = u;
    ACCT.token = u ? await u.getIdToken() : null;
    if (!u) {
      A.signInAnonymously().catch(() => acctDone());
      return;
    }
    if (!ACCT.ready) acctDone();
    if (!u.isAnonymous) await acctAdopt(u);
    acctRender();
  });
}
export const acctNamed = () => !!(ACCT.user && !ACCT.user.isAnonymous);
// after any sign-in or sign-up: turning the guest into an account keeps the same user, and Firebase may not report
// it, so the game takes it up here itself (the icon, the profile and the account's teams switch over at once)
async function acctSignedIn() {
  const u = ACCT.auth && ACCT.auth.currentUser;
  if (!u) return;
  ACCT.user = u;
  try {
    ACCT.token = await u.getIdToken(true);
  } catch (e) {}
  if (!u.isAnonymous) await acctAdopt(u);
  acctRender();
}
// signed in with an account: take up the player id it remembers (or give it this device's), and merge the teams
async function acctAdopt(u) {
  if (ACCT.adopted === u.uid) return;
  ACCT.adopted = u.uid;
  try {
    const p = await fb.get("users/" + u.uid);
    if (p && p.pid && p.pid !== S.uid) {
      const was = S.code;
      if (was) closeTeam();
      S.uid = p.pid;
      LS.set("pid", p.pid);
      if (was) openTeam(was);
    }
    const teams = [...(S.myTeams || []), ...Object.values(p?.teams || {})]
      .filter((x, i, a) => x && x.code && a.findIndex(y => y.code === x.code) === i)
      .slice(0, 12);
    S.myTeams = teams;
    LS.set("teams", teams);
    const name = p?.name || S.myName || (u.displayName || "").split(" ")[0].slice(0, 24);
    if (name && !S.myName) {
      S.myName = name;
      LS.set("name", name);
    }
    // (a patch, not a put: the account's stored profile, users/<uid>/profile, stays, so profSync below merges it with
    // this device's instead of finding it wiped)
    await fb.patch("users/" + u.uid, {
      pid: S.uid,
      name: S.myName || name || "",
      teams,
      email: u.email || "",
      since: p?.since || Date.now()
    });
    if (typeof profSync === "function") await profSync(u.uid);
    if (!S.code && document.body.classList.contains("home")) renderLobby();
  } catch (e) {}
}
// (the account's copy of the team list, kept up to date as teams are made, joined or opened)
export function acctSaveTeams() {
  if (!acctNamed()) return;
  fb.patch("users/" + ACCT.user.uid, { teams: S.myTeams, name: S.myName || "", pid: S.uid }).catch(() => {});
}
const ACCT_ERR = {
  "auth/invalid-email": tt("That email address doesn't look right."),
  "auth/missing-password": tt("Add a password."),
  "auth/weak-password": tt("Use a password of at least 6 characters."),
  "auth/email-already-in-use": tt("There's already an account with that email. Sign in instead."),
  "auth/invalid-credential": tt("Wrong email or password."),
  "auth/wrong-password": tt("Wrong email or password."),
  "auth/user-not-found": tt("No account with that email. Create one instead."),
  "auth/too-many-requests": tt("Too many tries. Wait a minute and try again."),
  "auth/popup-closed-by-user": "",
  "auth/cancelled-popup-request": "",
  "auth/credential-already-in-use": tt("That Google account already has a Pinnacle account. Signing in to it instead…"),
  "auth/network-request-failed": tt("Couldn't reach the sign-in service. Check your connection.")
};
function acctError(e) {
  const m = ACCT_ERR[e && e.code];
  const el = $("#acctErr");
  if (m === "" || !e) return;
  if (el) el.textContent = m || tt("Something went wrong. Try again.");
}
// signing up turns the guest into the account (so it keeps this device's player id); signing in uses the account's
async function acctEmail(mode) {
  const em = ($("#acctEmail")?.value || "").trim(),
    pw = $("#acctPw")?.value || "",
    A = ACCT.auth;
  if (!A) return;
  $("#acctErr").textContent = "";
  try {
    if (mode === "up") {
      const cred = firebase.auth.EmailAuthProvider.credential(em, pw);
      if (A.currentUser && A.currentUser.isAnonymous) await A.currentUser.linkWithCredential(cred);
      else await A.createUserWithEmailAndPassword(em, pw);
    } else await A.signInWithEmailAndPassword(em, pw);
    await acctSignedIn();
    toast(mode === "up" ? tt("Account created. Your progress is saved to it.") : tt("Signed in"));
  } catch (e) {
    acctError(e);
  }
}
/* Google, in the page: Google's own account chooser slides up over the game ("Continue as …"), and its ID token signs
   in to Firebase, so the game never leaves the page. It needs this site listed as an authorised JavaScript origin of
   the project's web client (Google Cloud console, APIs & Services, Credentials). If Google won't show it there (not
   listed yet, or the browser blocks it), the same tap goes on the old way: Google's own sign-in page. */
const GOOGLE_CLIENT = "454707911322-unnb0e635hbeb1fuc6odtp5ul1nooapf.apps.googleusercontent.com";
let GIS = null;
function gisLoad() {
  return (
    GIS ||
    (GIS = acctScript("https://accounts.google.com/gsi/client")
      .then(() => {
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT,
          callback: r => gisToken(r.credential),
          use_fedcm_for_prompt: true,
          cancel_on_tap_outside: true,
          context: "signin",
          itp_support: true
        });
        return true;
      })
      .catch(() => false))
  );
}
function gisLater() {
  if (GIS || ACCT.gisLater) return;
  ACCT.gisLater = 1;
  const go = () => setTimeout(gisLoad, 4000);
  if (document.readyState === "complete") go();
  else addEventListener("load", go, { once: true });
}
async function gisToken(idToken) {
  const A = ACCT.auth,
    cred = firebase.auth.GoogleAuthProvider.credential(idToken);
  try {
    if (A.currentUser && A.currentUser.isAnonymous) {
      try {
        await A.currentUser.linkWithCredential(cred);
      } catch (e) {
        if (e.code === "auth/credential-already-in-use") await A.signInWithCredential(e.credential || cred);
        else throw e;
      }
    } else await A.signInWithCredential(cred);
    await acctSignedIn();
    toast(tt("Signed in with Google"));
  } catch (e) {
    acctError(e);
  }
}
async function acctGoogle() {
  const A = ACCT.auth;
  if (!A) return;
  $("#acctErr").textContent = "";
  if (!ACCT.gisFailed && (await gisLoad())) {
    google.accounts.id.prompt(n => {
      const bad =
        (n.isNotDisplayed && n.isNotDisplayed()) ||
        (n.isSkippedMoment && n.isSkippedMoment() && n.getSkippedReason && n.getSkippedReason() !== "user_cancel");
      // (Google won't show its chooser here: go on to Google's own sign-in page in the same tap, without asking for another)
      if (bad) {
        ACCT.gisFailed = true;
        acctGoogleRedirect();
      }
    });
    return;
  }
  acctGoogleRedirect();
}
async function acctGoogleRedirect() {
  const A = ACCT.auth;
  const P = new firebase.auth.GoogleAuthProvider();
  P.setCustomParameters({ prompt: "select_account" });
  const narrow = matchMedia("(pointer:coarse)").matches; // (phones: a redirect, which popups often can't)
  try {
    if (A.currentUser && A.currentUser.isAnonymous) {
      try {
        narrow ? await A.currentUser.linkWithRedirect(P) : await A.currentUser.linkWithPopup(P);
      } catch (e) {
        if (e.code === "auth/credential-already-in-use" && e.credential) await A.signInWithCredential(e.credential);
        else throw e;
      }
    } else narrow ? await A.signInWithRedirect(P) : await A.signInWithPopup(P);
    await acctSignedIn();
    toast(tt("Signed in with Google"));
  } catch (e) {
    if (e && e.code === "auth/popup-blocked") {
      const el = $("#acctErr");
      if (el) el.textContent = tt("Your browser blocked Google's window. Tap Continue with Google once more.");
      return;
    }
    acctError(e);
  }
}
async function acctReset() {
  const em = ($("#acctEmail")?.value || "").trim();
  $("#acctErr").textContent = "";
  if (!em) {
    $("#acctErr").textContent = tt("Type your email above first.");
    return;
  }
  try {
    await ACCT.auth.sendPasswordResetEmail(em);
    toast(tt("Check your email for a link to set a new password"));
  } catch (e) {
    acctError(e);
  }
}
export async function acctSignOut() {
  if (!ACCT.auth) return;
  if (S.code) goLobby();
  // (back to a fresh guest on this device: the account keeps the progress)
  const a = "abcdefghijkmnpqrstuvwxyz23456789";
  S.uid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => a[b % 32]).join("");
  LS.set("pid", S.uid);
  S.myTeams = [];
  LS.set("teams", []);
  ACCT.adopted = null;
  await ACCT.auth.signOut();
  toast(tt("Signed out"));
  renderLobby();
}
// the account card on the title screen
function acctHtml() {
  if (!ACCT.on) return `<p class="note">${tt("Accounts aren't switched on yet.")}</p>`;
  if (acctNamed()) {
    const u = ACCT.user;
    return `<p class="note">${tt("Signed in as <strong>{who}</strong>. Your rope teams, maps and stars are saved to your account and follow you to any device.", { who: esc(u.email || u.displayName || tt("you")) })}</p>
    <button class="btn ghost" id="acctOut">${tt("Sign out")}</button>`;
  }
  return `<p class="note">${tt("Playing as a guest. Sign in to save your teams, maps and stars, and pick up on any device.")}</p>
    <button class="btn google" id="acctG"><span class="gmark" aria-hidden="true">G</span> ${tt("Continue with Google")}</button>
    <div class="or"><span>${tt("or with email")}</span></div>
    <input type="email" id="acctEmail" placeholder="${tt("Email")}" autocomplete="email">
    <input type="password" id="acctPw" placeholder="${tt("Password (6+ characters)")}" autocomplete="current-password">
    <div class="row"><button class="btn rope" id="acctIn">${tt("Sign in")}</button><button class="btn" id="acctUp">${tt("Create account")}</button></div>
    <button class="linkbtn" id="acctReset" type="button">${tt("Forgot password?")}</button>
    <div class="err" id="acctErr"></div>`;
}
export function acctRender() {
  const el = $("#acctBody");
  if (el) {
    el.innerHTML = acctHtml();
    acctWire();
  }
  const b = document.querySelector('.pbtn[data-id="secAcct"]');
  if (b) b.classList.toggle("signed", acctNamed());
  // (Google's script, 105 KB, is fetched ahead of the tap so the sheet comes up at once: at once while the account
  // panel shows, otherwise a few seconds after the page has loaded, so it never slows the first screen)
  if (ACCT.on && !acctNamed()) el && el.offsetParent ? gisLoad() : gisLater();
  const w = $("#acctWrap");
  if (w) {
    w.classList.toggle("signed", acctNamed());
    w.classList.toggle("off", !ACCT.on);
    const ab = $("#acctBtn");
    ab.setAttribute(
      "aria-label",
      acctNamed() ? tt("Your profile (signed in)") : tt("Your profile. Sign in to save your progress")
    );
    const face = $("#acctFace");
    if (face)
      face.style.backgroundImage =
        acctNamed() && typeof avatarSrc === "function" ? `url('${avatarSrc(avatarOf())}')` : "";
    // (an open profile that still shows the other state is redrawn)
    const pp = $("#profPanel");
    if (pp && pp.dataset.named !== String(acctNamed()) && typeof openProfile === "function") openProfile();
    ab.onclick = () => {
      if (typeof openProfile === "function") openProfile();
    };
  }
}
function acctWire() {
  $("#acctG") && ($("#acctG").onclick = acctGoogle);
  $("#acctIn") && ($("#acctIn").onclick = () => acctEmail("in"));
  $("#acctUp") && ($("#acctUp").onclick = () => acctEmail("up"));
  $("#acctReset") && ($("#acctReset").onclick = acctReset);
  $("#acctOut") && ($("#acctOut").onclick = acctSignOut);
  $("#acctPw") &&
    ($("#acctPw").onkeydown = e => {
      if (e.key === "Enter") acctEmail("in");
    });
}
acctStart();
