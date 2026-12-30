# Browser preferences / Böngészőbeállítások

**Status: candidate** · STD-025

Load `src/preference.js` as a classic script. CommonJS consumers can also use
`require('./src/preference.js')`. The library never reads storage on import.

```js
const size = window.ZenitToolsPreferences.preference(() => window.localStorage, 'example:page-size');
const limit = size.read(20, raw => ['10', '20', '50'].includes(raw) ? Number(raw) : 20);
size.write(String(limit));
size.remove();
```

The caller owns key scope, serialization, validation and migrations. An absent key,
a blocked provider or a throwing decoder yields the supplied fallback. Empty
strings are preserved. Write accepts strings only. Write and remove return a
boolean and never clear unrelated keys. Do not store credentials or personal
records in preference storage. Run `node --test tests/preference.test.js`.

A hívó adja meg a tárolót, a hatókörrel ellátott kulcsot, a formátumot és az
alapértéket. A tároló tiltása, a hiányzó érték és a sikertelen feldolgozás az
alapértéket eredményezi. Az írás és a törlés logikai eredményt ad. A komponens
csak a kiválasztott kulcshoz nyúl. Nem kezel belépési adatot vagy sütit.
