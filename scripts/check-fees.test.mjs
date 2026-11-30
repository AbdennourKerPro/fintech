import { htmlToText, missingTexts, normalize } from './check-fees.mjs';

describe('vérification des tarifs', () => {
  it('ignore espaces insécables, balises et entités', () => {
    const html = '<p>Frais&nbsp;: <b>0,50&#8239;%</b> par an</p><script>var x="3,08 %"</script><span>dès 500&euro;</span>';
    const text = htmlToText(html);
    expect(missingTexts(text, ['0,50 %', '500 €'])).toEqual([]);
    expect(missingTexts(text, ['3,08 %'])).toEqual(['3,08 %']);
  });

  it('normalise sans tenir compte de la casse', () => {
    expect(normalize('06 Janvier 2026')).toBe('06janvier2026');
  });
});
