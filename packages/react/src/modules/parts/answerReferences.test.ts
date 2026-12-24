// Character references in the text of an answer and the destinations its links open.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inlineRuns } from './answerInline.ts';
import { answerBlocks, keepAllowedLinks } from './answerMarkdown.ts';
import { runsText } from './textDirection.ts';

test('a character reference in an answer shows its character', () => {
  assert.deepEqual(inlineRuns('Terms &amp; conditions'), [{ kind: 'text', text: 'Terms & conditions' }]);
});

test('the shop receives both filters when the link separates them with &amp;', () => {
  const [link] = inlineRuns('[red, size M](https://shop.example/search?color=red&amp;size=M)');
  assert.equal(link.kind, 'link');
  assert.equal(link.href, 'https://shop.example/search?color=red&size=M');
  assert.deepEqual([...new URL(link.href).searchParams], [['color', 'red'], ['size', 'M']]);
});

test('named, decimal and hex references decode once, including pairs of characters', () => {
  assert.equal(runsText(inlineRuns('&eacute; &ngE; &#0000038; &#X000026; &#x1F600;')), 'é \u2267\u0338 & & 😀');
  assert.equal(runsText(inlineRuns('&#0; &#xD800; &#x110000; &#128;')), '\ufffd \ufffd \ufffd €');
  assert.equal(runsText(inlineRuns('&amp;amp; &amp;#38; \\&amp; \\\\&amp;')), '&amp; &#38; &amp; \\&');
  const literal = 'AT&T &amp &Amp; &unknown; &#; &#x; &#00000038; &#x0000026;';
  assert.equal(runsText(inlineRuns(literal)), literal);
});

test('decoded punctuation stays text and code keeps its references', () => {
  assert.deepEqual(inlineRuns('&#42;hi&#42; &lt;br&gt; &#91;menu&#93;(/menu)'), [
    { kind: 'text', text: '*hi* <br> [menu](/menu)' },
  ]);
  assert.equal(runsText(inlineRuns('**A &amp; B** *&copy;* \x60&amp;\x60')), 'A & B © &amp;');
  assert.equal(runsText(inlineRuns('![Tea &amp; coffee](/tea.png)')), 'Tea & coffee');
  assert.deepEqual(answerBlocks('~~~\n&amp;\n~~~'), [{ kind: 'code', language: '', text: '&amp;' }]);
});

test('a pipe in a cell stays in that cell and a nonbreaking space stays in the price', () => {
  const [table] = answerBlocks('| Plan | Price |\n|---|---|\n| A &#124; B | $20&nbsp;/ month |');
  assert.equal(table.kind, 'table');
  assert.deepEqual(table.rows[0].map(runsText), ['A | B', '$20\u00a0/ month']);
});

test('the site checks the same destination the visitor opens and a refused link keeps its words', () => {
  const blocks = answerBlocks('[**Terms &amp; fees**](</plans?a=1&#38;b=%26> "plans")');
  const href = '/plans?a=1&b=%26';
  const checked: string[] = [];
  const refused = keepAllowedLinks(blocks, (url) => {
    checked.push(url);
    return false;
  });
  assert.deepEqual(checked, [href]);
  assert.deepEqual(refused, answerBlocks('**Terms & fees**'));
  assert.deepEqual(keepAllowedLinks(blocks, (url) => url === href), blocks);
});

test('an angle autolink reads references, a bare address keeps its spelling', () => {
  const address = 'https://shop.example/?a=1&amp;b=2';
  const links = inlineRuns('<' + address + '> ' + address);
  assert.deepEqual(links.flatMap((run) => run.kind === 'link' ? [run.href] : []), [
    'https://shop.example/?a=1&b=2', address,
  ]);
});

test('a backslash can escape the ampersand in a destination or image description', () => {
  const [link] = inlineRuns('[a](/p?x=\\&amp;&y=\\\\&amp;)');
  assert.equal(link.kind, 'link');
  assert.equal(link.href, '/p?x=&amp;&y=\\&');
  assert.equal(runsText(inlineRuns('![\\&amp; &amp;](/p)')), '&amp; &');
});

test('a destination that leaves the site after decoding stays text', () => {
  const text = '[shop](&#47;&#47;shop.example/)';
  assert.deepEqual(inlineRuns(text), [{ kind: 'text', text }]);
});
