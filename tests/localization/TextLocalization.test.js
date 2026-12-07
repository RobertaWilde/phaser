var LocalizationManager = require('../../src/localization/LocalizationManager');
var Text = require('../../src/gameobjects/text/Text');

function createScene ()
{
    var canvas = document.createElement('canvas');
    var context = canvas.getContext('2d');
    var frame = {
        setSize: function () {},
        updateUVs: function () {},
        source: {
            resolution: 1,
            glTexture: null,
            updateSize: function () {}
        }
    };
    var texture = {
        context: context,
        get: function ()
        {
            return frame;
        },
        destroy: function () {}
    };

    return {
        sys: {
            renderer: null,
            canvas: canvas,
            queueDepthSort: function () {},
            textures: {
                addCanvas: function ()
                {
                    return texture;
                }
            }
        }
    };
}

function createText (scene, content, style)
{
    style = style || {};
    style.metrics = {
        ascent: 10,
        descent: 2,
        fontSize: 12
    };

    return new Text(scene, 0, 0, content, style);
}

describe('Localized Text rendering', function ()
{
    it('should resolve the key and set RTL direction before rendering', function ()
    {
        var manager = new LocalizationManager({
            defaultLanguage: 'en',
            autoParse: false
        });

        manager.addTranslations('ar', {
            title: 'مرحبا {name}'
        });

        var scene = createScene();
        var text = createText(scene, {
            key: 'title',
            params: { name: '张三' },
            language: 'ar',
            localization: manager
        });

        expect(manager.parsed).toBe(true);
        expect(text.style.rtl).toBe(true);
        expect(text.localizationResult.fallbackSource).toBe('ar');
        expect(text.text).toBe(manager.resolve('title', { name: '张三' }, 'ar').text);
        expect(text.text).toContain('\u2068张三\u2069');
    });

    it('should re-resolve when the language changes', function ()
    {
        var manager = new LocalizationManager({
            defaultLanguage: 'en',
            autoParse: false
        });

        manager.addTranslations('en', { title: 'Hello {name}' });
        manager.addTranslations('ar', { title: 'مرحبا {name}' });

        var text = createText(createScene(), {
            key: 'title',
            params: { name: 'World' },
            language: 'ar',
            localization: manager
        });

        text.setLanguage('en');

        expect(text.style.rtl).toBe(false);
        expect(text.localizationResult.language).toBe('en');
        expect(text.localizationResult.value).toBe('Hello World');
    });

    it('should report a missing key when binding text', function ()
    {
        var manager = new LocalizationManager({
            defaultLanguage: 'en',
            autoParse: false
        });

        manager.addTranslations('en', { known: 'Known' });

        var text = createText(createScene(), {
            key: 'not.here',
            language: 'en',
            localization: manager
        });

        expect(text.text).toBe('not.here');
        expect(text.localizationResult.missing).toBe(true);
        expect(manager.missingKeys).toContain('not.here');
    });
});
