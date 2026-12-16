import { describe, expect, it } from 'vitest';
import {
    XmlParser,
    decodeEntities,
    normalizeMarkup,
    parseAttributes,
} from '../../src/parser/xml-parser.js';
import { SecurityException } from '../../src/exceptions/security-exception.js';

function parse(xml: string): Record<string, unknown> {
    return new XmlParser(10).parse(xml);
}

describe(`${XmlParser.name} > entities, CDATA, comments and attributes`, () => {
    it('decodes the predefined entities in text', () => {
        expect(parse('<r><a>&lt;x&gt; &amp; &quot;q&quot; &apos;s&apos;</a></r>')).toEqual({
            a: '<x> & "q" \'s\'',
        });
    });

    it('decodes decimal and hexadecimal character references', () => {
        expect(parse('<r><a>&#65;&#x42;&#X43;&#128512;</a></r>')).toEqual({
            a: 'AB&#X43;\u{1F600}',
        });
    });

    it('decodes entities in text at the root', () => {
        expect(parse('<r>a &amp; b</r>')).toEqual({ '#text': 'a & b' });
    });

    it('unwraps CDATA and keeps markup inside it as text', () => {
        expect(parse('<r><a><![CDATA[<b>hi</b> & bye]]></a></r>')).toEqual({
            a: '<b>hi</b> & bye',
        });
    });

    it('does not decode entity-like text inside CDATA', () => {
        expect(parse('<r><a><![CDATA[&lt;]]></a></r>')).toEqual({ a: '&lt;' });
    });

    it('joins text and CDATA in one element', () => {
        expect(parse('<r><a>x<![CDATA[ & ]]>y</a></r>')).toEqual({ a: 'x & y' });
    });

    it('does not count tags inside CDATA as elements', () => {
        expect(new XmlParser(10, 2).parse('<r><a><![CDATA[<b/><c/><d/>]]></a></r>')).toEqual({
            a: '<b/><c/><d/>',
        });
    });

    it('drops comments, even ones that hold tags', () => {
        expect(parse('<r><!-- <x>1</x> --><a>1</a></r>')).toEqual({ a: '1' });
    });

    it('decodes attribute values and accepts single quotes', () => {
        expect(parse('<r><a x="&lt;1&gt;" y=\'qr\'/></r>')).toEqual({
            a: { '@attributes': { x: '<1>', y: 'qr' } },
        });
    });

    it('accepts spaces around = in attributes', () => {
        expect(parse('<r><a x = "1"/></r>')).toEqual({ a: { '@attributes': { x: '1' } } });
    });

    it('keeps root attributes next to the children', () => {
        expect(parse('<r id="7"><a k="v">1</a></r>')).toEqual({
            '@attributes': { id: '7' },
            a: '1',
        });
    });

    it('keeps the attributes of each sibling apart', () => {
        expect(parse('<r><a k="v"/><b j="w"/></r>')).toEqual({
            a: { '@attributes': { k: 'v' } },
            b: { '@attributes': { j: 'w' } },
        });
    });

    it('keeps the attributes of an element that has children', () => {
        expect(parse('<r><a k="v"><b>1</b></a></r>')).toEqual({
            a: { '@attributes': { k: 'v' }, b: '1' },
        });
    });

    it('gives an element with attributes and no text an @attributes record', () => {
        expect(parse('<r><a k="v"></a></r>')).toEqual({ a: { '@attributes': { k: 'v' } } });
    });

    it('gives an element with attributes and text its text, as PHP does', () => {
        expect(parse('<r><a k="v">t</a></r>')).toEqual({ a: 't' });
    });

    it('leaves out namespace declarations and prefixed attributes', () => {
        expect(parse('<r xmlns="urn:a" xmlns:x="urn:b" a="1" x:b="2"><c>1</c></r>')).toEqual({
            '@attributes': { a: '1' },
            c: '1',
        });
    });

    it('still enforces the depth limit with attributes', () => {
        expect(() => new XmlParser(0).parse('<r><a k="v"><b>1</b></a></r>')).toThrow(
            SecurityException,
        );
    });
});

describe('decodeEntities', () => {
    it('decodes in one pass', () => {
        expect(decodeEntities('&amp;lt;')).toBe('&lt;');
    });

    it('keeps unknown entities and bare ampersands', () => {
        expect(decodeEntities('&nbsp; & &;')).toBe('&nbsp; & &;');
    });

    it('keeps a reference past the last code point', () => {
        expect(decodeEntities('&#x110000;')).toBe('&#x110000;');
    });

    it('decodes the last code point', () => {
        expect(decodeEntities('&#x10FFFF;')).toBe('\u{10FFFF}');
    });

    it('decodes a decimal reference with leading digits only', () => {
        expect(decodeEntities('&#10;')).toBe('\n');
    });
});

describe('normalizeMarkup', () => {
    it('keeps text without markup as it is', () => {
        expect(normalizeMarkup('<a>1</a>')).toBe('<a>1</a>');
    });

    it('escapes markup inside CDATA', () => {
        expect(normalizeMarkup('x<![CDATA[<&>]]>y')).toBe('x&lt;&amp;&gt;y');
    });

    it('removes a comment and keeps what follows', () => {
        expect(normalizeMarkup('a<!--c-->b<!--d-->e')).toBe('abe');
    });

    it('keeps an unterminated CDATA section as written', () => {
        expect(normalizeMarkup('a<![CDATA[b')).toBe('a<![CDATA[b');
    });

    it('keeps an unterminated comment as written', () => {
        expect(normalizeMarkup('a<!--b')).toBe('a<!--b');
    });

    it('keeps other <! markup as written', () => {
        expect(normalizeMarkup('a<!X>b<!--c-->d')).toBe('a<!X>bd');
    });

    it('looks for the end of a CDATA section only after it starts', () => {
        expect(normalizeMarkup(']]>x<![CDATA[a]]>b')).toBe(']]>xab');
    });

    it('does not end a CDATA section inside its opening', () => {
        expect(normalizeMarkup('<![CDATA[]]>x')).toBe('x');
    });

    it('does not end a comment inside its opening', () => {
        expect(normalizeMarkup('<!-->x-->y')).toBe('y');
    });
});

describe('parseAttributes', () => {
    it('returns null when there are no attributes', () => {
        expect(parseAttributes(' / ')).toBeNull();
    });

    it('returns null when every attribute is a namespace one', () => {
        expect(parseAttributes(' xmlns="u" xmlns:x="v"')).toBeNull();
    });

    it('reads an empty value', () => {
        expect(parseAttributes(' a=""')).toEqual({ a: '' });
    });

    it('stores a __proto__ attribute as a plain key', () => {
        const attrs = parseAttributes(' __proto__="x"') as Record<string, string>;
        expect(Object.getPrototypeOf(attrs)).toBe(Object.prototype);
        expect(Object.prototype.hasOwnProperty.call(attrs, '__proto__')).toBe(true);
    });

    it('reads names with dots, dashes and underscores', () => {
        expect(parseAttributes(' data-x="1" a.b="2" _c="3"')).toEqual({
            'data-x': '1',
            'a.b': '2',
            _c: '3',
        });
    });
});
