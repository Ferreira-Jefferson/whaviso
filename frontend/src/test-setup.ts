// No Node 25 ou mais novo, o globalThis.localStorage do próprio Node (indefinido sem
// --localstorage-file) tapa o do jsdom. Devolve aos testes o storage do jsdom.
const dom = (globalThis as { jsdom?: { window: Window } }).jsdom
if (dom) {
  for (const chave of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(globalThis, chave, { configurable: true, writable: true, value: dom.window[chave] })
  }
}
