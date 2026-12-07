var LocalizationManager = require('../../src/localization/LocalizationManager');
var ParseTemplate = require('../../src/localization/ParseTemplate');
var StripBidiControls = require('../../src/localization/StripBidiControls');

function createManager (options)
{
    options = options || {};
    options.defaultLanguage = options.defaultLanguage || 'en';
    options.autoParse = false;

    return new LocalizationManager(options);
}

describe('Phaser.Localization.LocalizationManager', function ()
{
    describe('fallback chain', function ()
    {
        it('should fall back to the default language and record the source', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', {
                greeting: 'Hello {name}',
                empty: ''
            });
            manager.parse();

            var result = manager.resolve('greeting', { name: 'World' }, 'ar');

            expect(result.value).toBe('Hello World');
            expect(result.language).toBe('ar');
            expect(result.fallbackSource).toBe('en');
            expect(result.fallback).toBe(true);
            expect(result.fallbackChain).toEqual([ 'ar', 'en' ]);
        });

        it('should try exact locale, parent locale, and default language', function ()
        {
            var manager = createManager();

            manager.addTranslations('zh-Hant', { title: '標題' });
            manager.addTranslations('en', { title: 'Title' });
            manager.parse();

            var result = manager.resolve('title', {}, 'zh-Hant-TW');

            expect(result.value).toBe('標題');
            expect(result.fallbackSource).toBe('zh-Hant');
            expect(result.fallbackChain).toEqual([ 'zh-Hant-TW', 'zh-Hant', 'zh', 'en' ]);
        });

        it('should honor explicit per-language fallbacks', function ()
        {
            var manager = createManager({
                fallbacks: {
                    'ar-EG': [ 'ar', 'en' ]
                }
            });

            manager.addTranslations('ar', { title: 'العنوان' });
            manager.addTranslations('en', { title: 'Title' });
            manager.parse();

            var result = manager.resolve('title', {}, 'ar-EG');

            expect(result.value).toBe('العنوان');
            expect(result.fallbackSource).toBe('ar');
            expect(result.fallbackChain).toEqual([ 'ar-EG', 'ar', 'en' ]);
        });

        it('should treat an empty string as a valid translation', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', { empty: '' });
            manager.parse();

            var result = manager.resolve('empty', {}, 'ar');

            expect(result.value).toBe('');
            expect(result.text).toBe('');
            expect(result.fallbackSource).toBe('en');
            expect(result.empty).toBe(true);
            expect(result.issues).toEqual([]);
        });
    });

    describe('key-language-value table', function ()
    {
        it('should build a table with key, language, value, and fallback source', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', { greeting: 'Hello {name}' });
            manager.parse();

            manager.resolve('greeting', { name: 'World' }, 'ar');

            var record = manager.table.greeting.ar;

            expect(record.key).toBe('greeting');
            expect(record.language).toBe('ar');
            expect(record.value).toBe('Hello {name}');
            expect(record.fallbackSource).toBe('en');
        });

        it('should accept a key -> language -> value table', function ()
        {
            var manager = createManager();

            manager.addTable({
                greeting: {
                    en: 'Hello {name}',
                    ar: 'مرحبا {name}'
                },
                menu: {
                    play: {
                        en: 'Play',
                        ar: 'لعب'
                    }
                }
            });
            manager.parse();

            expect(manager.translate('greeting', { name: 'Sam' }, 'ar')).toBe('مرحبا Sam');
            expect(manager.translate('menu.play', {}, 'ar')).toBe('لعب');
        });

        it('should compile each translation value once', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', { greeting: 'Hello {name}' });
            manager.addTranslations('ar', { greeting: 'مرحبا {name}' });
            manager.parse();

            var en = manager.getRecord('greeting', 'en');
            var ar = manager.getRecord('greeting', 'ar');

            manager.resolve('greeting', { name: 'Ada' }, 'fr');

            var enFallback = manager.getRecord('greeting', 'fr');

            expect(en.compiled).not.toBe(ar.compiled);
            expect(enFallback.compiled).toBe(en.compiled);
            expect(enFallback.fallbackSource).toBe('en');
        });
    });

    describe('placeholders', function ()
    {
        it('should report missing and extra placeholders without changing tokens', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', { message: 'Hello {first} {last}' });
            manager.parse();

            var result = manager.resolve('message', { first: 'Ada', extra: 'unused' }, 'en');

            expect(result.value).toBe('Hello Ada {last}');
            expect(result.missingPlaceholders).toEqual([ 'last' ]);
            expect(result.extraPlaceholders).toEqual([ 'extra' ]);
            expect(result.placeholders.mismatch).toBe(true);
            expect(result.issues[0].code).toBe('placeholder-count-mismatch');
            expect(manager.getPlaceholderReport().count).toBe(1);
        });

        it('should keep placeholder order when values mix Chinese and Arabic', function ()
        {
            var manager = createManager();

            manager.addTranslations('ar', {
                message: 'قبل {first} بين {second} بعد'
            });
            manager.parse();

            var result = manager.resolve('message', {
                first: '张三',
                second: '李四'
            }, 'ar');

            var plain = 'قبل 张三 بين 李四 بعد';

            expect(result.direction).toBe('rtl');
            expect(result.value).toBe(plain);
            expect(StripBidiControls(result.text)).toBe(plain);
            expect(result.text).toContain('\u2068张三\u2069');
            expect(result.text).toContain('\u2068李四\u2069');
            expect(result.text.indexOf('\u2068张三\u2069')).toBeLessThan(result.text.indexOf('\u2068李四\u2069'));
        });

        it('should detect direction for mixed RTL and LTR text', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', { cjk: '中文 English' });
            manager.addTranslations('ar', { arabic: 'العربية 中文' });
            manager.parse();

            expect(manager.resolve('cjk', {}, 'en').direction).toBe('ltr');
            expect(manager.resolve('arabic', {}, 'ar').direction).toBe('rtl');
        });

        it('should parse braces and printf placeholders', function ()
        {
            var template = ParseTemplate('A {{first}} B {second} C %1$s D %s');

            expect(template.placeholders).toEqual([ 'first', 'second', '1', '0' ]);
            expect(template.count).toBe(4);
        });
    });

    describe('missing keys', function ()
    {
        it('should return the key and report it once', function ()
        {
            var manager = createManager();

            manager.addTranslations('en', { known: 'Known' });
            manager.parse();

            var first = manager.resolve('missing.key', {}, 'en');
            var second = manager.resolve('missing.key', {}, 'en');

            expect(first.value).toBe('missing.key');
            expect(first.missing).toBe(true);
            expect(first.fallbackSource).toBeNull();
            expect(first.issues[0].code).toBe('missing-key');
            expect(second.missing).toBe(true);
            expect(manager.missingKeys).toEqual([ 'missing.key' ]);
            expect(manager.getMissingReport().count).toBe(1);
        });
    });

    describe('performance', function ()
    {
        it('should parse 10,000 keys in less than 50 ms', function ()
        {
            var manager = createManager();
            var entries = {};

            for (var i = 0; i < 10000; i++)
            {
                entries['key.' + i] = 'Value {n} ' + i;
            }

            manager.addTranslations('en', entries);

            var start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

            manager.parse();

            var elapsed = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - start;

            expect(manager.rows.length).toBe(10000);
            expect(elapsed).toBeLessThan(50);
        });
    });
});
