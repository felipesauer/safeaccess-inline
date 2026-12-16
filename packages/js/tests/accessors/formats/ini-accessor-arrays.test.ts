import { describe, expect, it } from 'vitest';
import { IniAccessor } from '../../../src/accessors/formats/ini-accessor.js';
import { DotNotationParser } from '../../../src/core/dot-notation-parser.js';
import { SecurityGuard } from '../../../src/security/security-guard.js';
import { SecurityParser } from '../../../src/security/security-parser.js';

function ini(raw: string): IniAccessor {
    return new IniAccessor(new DotNotationParser(new SecurityGuard(), new SecurityParser())).from(
        raw,
    );
}

describe(`${IniAccessor.name} arrays and comments`, () => {
    it('builds a list from repeated key[] lines', () => {
        expect(ini('hosts[]=a\nhosts[]=b').all()).toEqual({ hosts: ['a', 'b'] });
    });

    it('casts each list item', () => {
        expect(ini('n[]=1\nn[]=true\nn[]=x').get('n')).toEqual([1, true, 'x']);
    });

    it('builds a list inside a section', () => {
        expect(ini('[db]\nreplicas[]=r1\nreplicas[]=r2').get('db.replicas')).toEqual(['r1', 'r2']);
    });

    it('reads list items by index', () => {
        expect(ini('hosts[]=a\nhosts[]=b').get('hosts.1')).toBe('b');
    });

    it('builds a map from key[name] lines', () => {
        expect(ini('db[host]=localhost\ndb[port]=5432').get('db')).toEqual({
            host: 'localhost',
            port: 5432,
        });
    });

    it('trims spaces between the base key and the bracket', () => {
        expect(ini('db [host]=x').get('db')).toEqual({ host: 'x' });
    });

    it('keeps a list when the index is the next position', () => {
        expect(ini('l[0]=a\nl[1]=b').get('l')).toEqual(['a', 'b']);
    });

    it('replaces an existing item by index and keeps the list', () => {
        expect(ini('k[]=1\nk[]=2\nk[0]=3').get('k')).toEqual([3, 2]);
    });

    it('turns a list into a map when an index skips ahead', () => {
        expect(ini('l[]=a\nl[5]=b\nl[]=c').get('l')).toEqual({ '0': 'a', '5': 'b', '6': 'c' });
    });

    it('appends at the next integer key of a map', () => {
        expect(ini('m[k]=v\nm[]=w\nm[]=x').get('m')).toEqual({ k: 'v', '0': 'w', '1': 'x' });
    });

    it('replaces a scalar when the same key gets a list item', () => {
        expect(ini('a=1\na[]=2').get('a')).toEqual([2]);
    });

    it('drops an inline ; comment after an unquoted value', () => {
        expect(ini('port=5432 ; default').get('port')).toBe(5432);
    });

    it('cuts an unquoted value at the first ;', () => {
        expect(ini('v=a;b').get('v')).toBe('a');
    });

    it('trims the text before an inline comment', () => {
        expect(ini('greet = hello world   ; note').get('greet')).toBe('hello world');
    });

    it('keeps ; inside a double quoted value', () => {
        expect(ini('v="a;b" ; note').get('v')).toBe('a;b');
    });

    it('keeps ; inside a single quoted value', () => {
        expect(ini("v='a;b'").get('v')).toBe('a;b');
    });

    it('keeps a quoted keyword or number as a string', () => {
        const a = ini('b="true"\nn="5"');
        expect(a.get('b')).toBe('true');
        expect(a.get('n')).toBe('5');
    });

    it('keeps an unterminated quote as written', () => {
        expect(ini('v="abc').get('v')).toBe('"abc');
    });

    it('keeps a hash inside an unquoted value', () => {
        expect(ini('c=a#b').get('c')).toBe('a#b');
    });
    it('replaces a null value when the same key gets a list item', () => {
        expect(ini('a=null\na[]=1').get('a')).toEqual([1]);
    });

    it('keeps a key whose brackets are not one trailing pair', () => {
        expect(ini('a]b[]=1\nc[d]e=2').all()).toEqual({ 'a]b[]': 1, 'c[d]e': 2 });
    });

    it('appends after the largest integer key and ignores named keys', () => {
        expect(ini('m[k]=v\nm[10]=a\nm[]=b').get('m')).toEqual({ k: 'v', '10': 'a', '11': 'b' });
    });

    it('does not count keys that only contain digits as integer keys', () => {
        expect(ini('m[a1]=x\nm[1a]=y\nm[]=z').get('m')).toEqual({ a1: 'x', '1a': 'y', '0': 'z' });
    });
});
