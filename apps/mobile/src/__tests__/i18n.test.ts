import ar from '../i18n/locales/ar';
import de from '../i18n/locales/de';
import en from '../i18n/locales/en';
import es from '../i18n/locales/es';
import fr from '../i18n/locales/fr';
import itLocale from '../i18n/locales/it';
import pt from '../i18n/locales/pt';

function keys(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}
function placeholders(s: string): string[] {
  return [...s.matchAll(/{{(\w+)}}/g)].map((m) => m[1]!).sort();
}
function get(o: object, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown>)?.[k], o);
}

const ref = keys(fr).sort();
const all = { en, es, de, it: itLocale, pt, ar };

describe('traductions', () => {
  it.each(Object.entries(all))('%s possède toutes les clés du français', (_lang, messages) => {
    const k = keys(messages)
      .filter((x) => !/_(zero|two|few|many)$/.test(x))
      .sort();
    expect(k).toEqual(ref);
  });

  it.each(Object.entries(all))(
    '%s conserve les mêmes variables d’interpolation',
    (_lang, messages) => {
      for (const k of ref) {
        const a = get(fr, k);
        const b = get(messages, k);
        if (typeof a === 'string' && typeof b === 'string' && !/_(one)$/.test(k))
          expect([k, placeholders(b)]).toEqual([k, placeholders(a)]);
      }
    },
  );

  it('aucune valeur vide', () => {
    for (const [lang, m] of Object.entries({ fr, ...all }))
      for (const k of keys(m))
        expect([lang, k, String(get(m, k)).trim().length > 0]).toEqual([lang, k, true]);
  });
});
