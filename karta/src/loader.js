// Home Assistant podmienia przy starcie rejestr elementów strony (customElements).
// Karta zdefiniowana wcześniej by zniknęła, dlatego czekamy na uruchomienie strony.
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
for (let i = 0; i < 200 && !customElements.get('home-assistant'); i += 1) await wait(50);
await import(new URL('./harmonogram-card-main.js' + new URL(import.meta.url).search, import.meta.url).href);
