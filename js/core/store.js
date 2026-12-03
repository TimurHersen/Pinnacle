/* this device's own settings (sound, music, tips, language...), kept in local storage as JSON under one prefix */
// in test mode each test player keeps its own settings, apart from the real game's
const LS_PRE = window.TEST ? `pinnacle.test.${TEST.as}.` : "pinnacle.";
export const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem(LS_PRE + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(LS_PRE + k, JSON.stringify(v));
    } catch (e) {}
  }
};