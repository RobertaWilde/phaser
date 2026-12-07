/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var Class = require('../utils/Class');
var EventEmitter = require('eventemitter3');
var GetTextDirection = require('./GetTextDirection');
var InterpolateDetailed = require('./InterpolateDetailed');
var NormalizeLanguage = require('./NormalizeLanguage');
var ParseTemplate = require('./ParseTemplate');

var hasOwn = Object.prototype.hasOwnProperty;

var LANGUAGE_KEY_REGEX = /^[A-Za-z]{1,12}(?:-[A-Za-z0-9]{1,12})*$/;

var LANGUAGE_CODES = {
    aa: true, ab: true, af: true, ak: true, am: true, ar: true, as: true, av: true,
    ay: true, az: true, ba: true, be: true, bg: true, bh: true, bi: true, bm: true,
    bn: true, bo: true, br: true, bs: true, ca: true, ce: true, ch: true, ckb: true,
    co: true, cr: true, cs: true, cu: true, cv: true, cy: true, da: true, de: true,
    dv: true, dz: true, ee: true, el: true, en: true, eo: true, es: true, et: true,
    eu: true, fa: true, ff: true, fi: true, fil: true, fj: true, fo: true, fr: true,
    fy: true, ga: true, gd: true, gl: true, gn: true, gu: true, gv: true, ha: true,
    he: true, hi: true, ho: true, hr: true, ht: true, hu: true, hy: true, hz: true,
    ia: true, id: true, ie: true, ig: true, ii: true, ik: true, io: true, is: true,
    it: true, iu: true, iw: true, ja: true, jv: true, ka: true, kg: true, ki: true,
    kj: true, kk: true, kl: true, km: true, kn: true, ko: true, kr: true, ks: true,
    ku: true, kv: true, kw: true, ky: true, la: true, lb: true, lg: true, li: true,
    ln: true, lo: true, lt: true, lu: true, lv: true, mg: true, mh: true, mi: true,
    mk: true, ml: true, mn: true, mr: true, ms: true, mt: true, my: true, na: true,
    nb: true, nd: true, ne: true, ng: true, nl: true, nn: true, no: true, nr: true,
    nv: true, ny: true, oc: true, oj: true, om: true, or: true, os: true, pa: true,
    pi: true, pl: true, pn: true, prs: true, ps: true, pt: true, qu: true, rm: true,
    rn: true, ro: true, ru: true, sa: true, sc: true, sd: true, se: true, sg: true,
    si: true, sk: true, sl: true, sm: true, so: true, sq: true, sr: true, st: true,
    su: true, sv: true, sw: true, syr: true, ta: true, te: true, tg: true, th: true,
    ti: true, tk: true, tl: true, tn: true, to: true, tr: true, ts: true, tt: true,
    tw: true, ty: true, ug: true, uk: true, ur: true, uz: true, ve: true, vi: true,
    vo: true, wa: true, wo: true, xh: true, yi: true, yo: true, za: true, zh: true,
    zu: true
};

/**
 * Returns a high-resolution timestamp when available.
 *
 * @function Now
 * @ignore
 *
 * @return {number} The current timestamp in milliseconds.
 */
var Now = function ()
{
    if (typeof performance !== 'undefined' && performance.now)
    {
        return performance.now();
    }

    return Date.now();
};

/**
 * Checks if a value is a non-array object.
 *
 * @function IsObject
 * @ignore
 *
 * @param {*} value - The value to inspect.
 *
 * @return {boolean} `true` if the value is a plain object.
 */
var IsObject = function (value)
{
    return value !== null && typeof value === 'object' && !Array.isArray(value);
};

/**
 * Checks if a property name can be used as a language tag.
 *
 * @function IsLanguageKey
 * @ignore
 *
 * @param {string} key - The property name to inspect.
 *
 * @return {boolean} `true` if the key resembles a language tag.
 */
var IsLanguageKey = function (key)
{
    if (!LANGUAGE_KEY_REGEX.test(key))
    {
        return false;
    }

    var normalized = String(key).replace(/_/g, '-').toLowerCase();
    var primary = normalized.split('-')[0];

    return !!LANGUAGE_CODES[primary] || normalized.indexOf('-') !== -1;
};

/**
 * Converts a translation value to a string.
 *
 * @function ToTranslationValue
 * @ignore
 *
 * @param {*} value - The translation value.
 *
 * @return {string} The string value.
 */
var ToTranslationValue = function (value)
{
    if (value === undefined || value === null)
    {
        return '';
    }

    return String(value);
};

/**
 * Flattens a nested translation object into dotted keys.
 *
 * @function FlattenEntries
 * @ignore
 *
 * @param {object} entries - The entries to flatten.
 * @param {string} prefix - The current key prefix.
 * @param {object} output - The output object.
 */
var FlattenEntries = function (entries, prefix, output)
{
    if (!IsObject(entries))
    {
        return;
    }

    var keys = Object.keys(entries);

    for (var i = 0; i < keys.length; i++)
    {
        var key = keys[i];
        var value = entries[key];
        var fullKey = prefix ? prefix + '.' + key : key;

        if (IsObject(value))
        {
            if (hasOwn.call(value, 'value'))
            {
                output[fullKey] = ToTranslationValue(value.value);
            }
            else
            {
                FlattenEntries(value, fullKey, output);
            }
        }
        else if (!Array.isArray(value))
        {
            output[fullKey] = ToTranslationValue(value);
        }
    }
};

/**
 * @classdesc
 * Resolves translations through a per-language fallback chain before rendering.
 *
 * The manager builds a `key -> language -> record` table. Every record contains the
 * key, requested language, translation value, and the language that supplied the
 * value (`fallbackSource`). It also compiles placeholders once so repeated lookups do
 * not re-parse translation strings.
 *
 * Language lookup first tries the exact tag, then configured or implicit parents
 * (`zh-Hant-TW -> zh-Hant -> zh`), optional global fallbacks, and finally the default
 * language. Empty strings are treated as valid translations and never fall through.
 *
 * Missing keys are collected in `missingKeys` / `missingReports`. Placeholder count
 * mismatches are reported on each resolve result and also collected in
 * `placeholderReports`.
 *
 * @class LocalizationManager
 * @extends Phaser.Events.EventEmitter
 * @memberof Phaser.Localization
 * @constructor
 * @since 4.4.0
 *
 * @param {object} [options] - Configuration options.
 * @param {string} [options.defaultLanguage='en'] - The final language in every fallback chain.
 * @param {string} [options.language] - The initially selected language.
 * @param {(object|array)} [options.translations] - Language -> entries, or key -> language -> value.
 * @param {object} [options.table] - A key -> language -> value table.
 * @param {array} [options.records] - Records in `{ key, language, value }` form.
 * @param {(object|array|string)} [options.fallbacks] - Explicit fallback languages.
 * @param {array|string} [options.fallbackLanguages] - Global fallback languages.
 * @param {boolean} [options.bidi=true] - Isolate placeholder values for bidi-safe rendering.
 * @param {boolean} [options.autoParse=true] - Parse the supplied tables immediately.
 */
var LocalizationManager = new Class({

    Extends: EventEmitter,

    initialize:

    function LocalizationManager (options)
    {
        EventEmitter.call(this);

        if (typeof options === 'string')
        {
            options = {
                defaultLanguage: options,
                translations: arguments[1]
            };
        }
        else if (Array.isArray(options))
        {
            options = {
                records: options
            };
        }
        else if (!options)
        {
            options = {};
        }
        else
        {
            var optionKeys = Object.keys(options);
            var isConfig = false;

            for (var o = 0; o < optionKeys.length; o++)
            {
                if (
                    optionKeys[o] === 'defaultLanguage' ||
                    optionKeys[o] === 'defaultLocale' ||
                    optionKeys[o] === 'language' ||
                    optionKeys[o] === 'locale' ||
                    optionKeys[o] === 'translations' ||
                    optionKeys[o] === 'table' ||
                    optionKeys[o] === 'records' ||
                    optionKeys[o] === 'entries' ||
                    optionKeys[o] === 'fallbacks' ||
                    optionKeys[o] === 'fallbackLanguages' ||
                    optionKeys[o] === 'fallbackLanguage' ||
                    optionKeys[o] === 'autoParse' ||
                    optionKeys[o] === 'bidi'
                )
                {
                    isConfig = true;
                    break;
                }
            }

            if (!isConfig)
            {
                options = {
                    translations: options
                };
            }
        }

        /**
         * The default language, used as the final fallback.
         *
         * @name Phaser.Localization.LocalizationManager#defaultLanguage
         * @type {?string}
         * @since 4.4.0
         */
        var defaultLanguage = options.defaultLanguage || options.defaultLocale || options.fallbackLanguage;

        if (!defaultLanguage && IsObject(options.translations))
        {
            var translationKeys = Object.keys(options.translations);

            if (translationKeys.length > 0 && IsLanguageKey(translationKeys[0]))
            {
                defaultLanguage = translationKeys[0];
            }
        }

        this.defaultLanguage = defaultLanguage || 'en';

        /**
         * The currently selected language.
         *
         * @name Phaser.Localization.LocalizationManager#language
         * @type {string}
         * @since 4.4.0
         */
        this.language = options.language || options.locale || this.defaultLanguage;

        /**
         * Whether placeholder values are isolated for bidi-safe rendering.
         *
         * @name Phaser.Localization.LocalizationManager#bidi
         * @type {boolean}
         * @default true
         * @since 4.4.0
         */
        this.bidi = (options.bidi === undefined) ? true : !!options.bidi;

        /**
         * The compiled key -> language -> record table.
         *
         * @name Phaser.Localization.LocalizationManager#table
         * @type {object}
         * @since 4.4.0
         */
        this.table = {};

        /**
         * Flat access to every compiled record.
         *
         * @name Phaser.Localization.LocalizationManager#rows
         * @type {array}
         * @since 4.4.0
         */
        this.rows = [];

        /**
         * All source languages, in registration order.
         *
         * @name Phaser.Localization.LocalizationManager#languages
         * @type {string[]}
         * @since 4.4.0
         */
        this.languages = [];

        /**
         * Missing key reports.
         *
         * @name Phaser.Localization.LocalizationManager#missingReports
         * @type {array}
         * @since 4.4.0
         */
        this.missingReports = [];

        /**
         * Unique missing keys, in first-report order.
         *
         * @name Phaser.Localization.LocalizationManager#missingKeys
         * @type {string[]}
         * @since 4.4.0
         */
        this.missingKeys = [];

        /**
         * Missing reports grouped by key.
         *
         * @name Phaser.Localization.LocalizationManager#missingByKey
         * @type {object}
         * @since 4.4.0
         */
        this.missingByKey = {};

        /**
         * Placeholder mismatch reports.
         *
         * @name Phaser.Localization.LocalizationManager#placeholderReports
         * @type {array}
         * @since 4.4.0
         */
        this.placeholderReports = [];

        /**
         * The duration of the most recent table parse, in milliseconds.
         *
         * @name Phaser.Localization.LocalizationManager#lastParseDuration
         * @type {number}
         * @since 4.4.0
         */
        this.lastParseDuration = 0;

        /**
         * Whether the compiled table is up-to-date.
         *
         * @name Phaser.Localization.LocalizationManager#parsed
         * @type {boolean}
         * @since 4.4.0
         */
        this.parsed = false;

        this._dirty = true;
        this._sources = {};
        this._sourceOrder = [];
        this._keyOrder = [];
        this._keys = {};
        this._fallbackChains = {};
        this._fallbackChainKeys = {};
        this._templateCache = {};
        this._missingSeen = {};
        this._placeholderSeen = {};
        this._explicitFallbacks = {};
        this._globalFallbacks = [];
        this._displayNames = {};

        this._rememberLanguage(this.defaultLanguage);
        this._rememberLanguage(this.language);

        this._setFallbackOptions(options);

        if (options.records)
        {
            this.addRecords(options.records);
        }

        if (options.translations)
        {
            this.addTranslationsObject(options.translations);
        }

        if (options.table)
        {
            this.addTable(options.table);
        }

        if (options.entries)
        {
            this.addTranslations(this.language, options.entries);
        }

        if (options.autoParse !== false && this._keyOrder.length > 0)
        {
            this.parse();
        }
    },

    /**
     * Sets explicit and global fallback options.
     *
     * @method Phaser.Localization.LocalizationManager#_setFallbackOptions
     * @private
     * @since 4.4.0
     *
     * @param {object} options - The configuration options.
     */
    _setFallbackOptions: function (options)
    {
        var fallbacks = options.fallbacks;

        if (Array.isArray(fallbacks) || typeof fallbacks === 'string')
        {
            this._globalFallbacks = this._normalizeLanguageList(fallbacks);
        }
        else if (IsObject(fallbacks))
        {
            var keys = Object.keys(fallbacks);

            for (var i = 0; i < keys.length; i++)
            {
                var key = NormalizeLanguage(keys[i]);
                this._rememberLanguage(keys[i]);
                this._explicitFallbacks[key] = this._normalizeLanguageList(fallbacks[keys[i]]);
            }
        }

        if (options.fallbackLanguages)
        {
            this._globalFallbacks = this._globalFallbacks.concat(this._normalizeLanguageList(options.fallbackLanguages));
        }

        if (options.fallbackLanguage)
        {
            this._globalFallbacks = this._globalFallbacks.concat(this._normalizeLanguageList(options.fallbackLanguage));
        }

        this._dedupeList(this._globalFallbacks);
    },

    /**
     * Normalizes a single language or array of languages.
     *
     * @method Phaser.Localization.LocalizationManager#_normalizeLanguageList
     * @private
     * @since 4.4.0
     *
     * @param {(string|array)} languages - The language or languages.
     *
     * @return {string[]} The normalized languages.
     */
    _normalizeLanguageList: function (languages)
    {
        var list = Array.isArray(languages) ? languages : [ languages ];
        var output = [];

        for (var i = 0; i < list.length; i++)
        {
            var normalized = NormalizeLanguage(list[i]);

            if (normalized)
            {
                this._rememberLanguage(list[i]);
                output.push(normalized);
            }
        }

        return output;
    },

    /**
     * Remembers the original display form of a language tag and its parents.
     *
     * @method Phaser.Localization.LocalizationManager#_rememberLanguage
     * @private
     * @since 4.4.0
     *
     * @param {string} language - The language tag.
     */
    _rememberLanguage: function (language)
    {
        if (!language)
        {
            return;
        }

        var display = String(language);
        var normalized = NormalizeLanguage(display);

        if (!normalized)
        {
            return;
        }

        if (!this._displayNames[normalized])
        {
            this._displayNames[normalized] = display;
        }

        var parts = display.split('-');

        while (parts.length > 1)
        {
            parts.pop();

            var parentDisplay = parts.join('-');
            var parent = NormalizeLanguage(parentDisplay);

            if (parent && !this._displayNames[parent])
            {
                this._displayNames[parent] = parentDisplay;
            }
        }
    },

    /**
     * Removes duplicate entries from an array in place.
     *
     * @method Phaser.Localization.LocalizationManager#_dedupeList
     * @private
     * @since 4.4.0
     *
     * @param {string[]} list - The list to deduplicate.
     */
    _dedupeList: function (list)
    {
        var seen = {};
        var output = [];

        for (var i = 0; i < list.length; i++)
        {
            var value = list[i];

            if (value && !seen[value])
            {
                seen[value] = true;
                output.push(value);
            }
        }

        list.length = 0;

        for (var j = 0; j < output.length; j++)
        {
            list.push(output[j]);
        }
    },

    /**
     * Registers a source language and merges translation entries into it.
     *
     * @method Phaser.Localization.LocalizationManager#addLanguage
     * @since 4.4.0
     *
     * @param {string} language - The language tag.
     * @param {object} entries - The translations for this language.
     *
     * @return {this} This Localization Manager.
     */
    addLanguage: function (language, entries)
    {
        var normalized = NormalizeLanguage(language);

        if (!normalized)
        {
            return this;
        }

        var source = this._sources[normalized];

        if (!source)
        {
            source = {
                name: String(language),
                entries: {}
            };

            this._rememberLanguage(language);
            this._sources[normalized] = source;
            this._sourceOrder.push(normalized);
            this.languages.push(String(language));
        }

        var flattened = {};

        FlattenEntries(entries || {}, '', flattened);

        var keys = Object.keys(flattened);

        for (var i = 0; i < keys.length; i++)
        {
            this._addKey(keys[i]);
            source.entries[keys[i]] = flattened[keys[i]];
        }

        this._invalidate();

        return this;
    },

    /**
     * Alias for `addLanguage`.
     *
     * @method Phaser.Localization.LocalizationManager#addTranslations
     * @since 4.4.0
     *
     * @param {string} language - The language tag.
     * @param {object} entries - The translations for this language.
     *
     * @return {this} This Localization Manager.
     */
    addTranslations: function (language, entries)
    {
        if (IsObject(language) && entries === undefined)
        {
            return this.addTranslationsObject(language);
        }

        return this.addLanguage(language, entries);
    },

    /**
     * Loads a language -> entries object, or a key -> language table.
     *
     * @method Phaser.Localization.LocalizationManager#load
     * @since 4.4.0
     *
     * @param {object} translations - The translations to load.
     *
     * @return {this} This Localization Manager.
     */
    load: function (translations)
    {
        this.addTranslationsObject(translations);

        return this.parse();
    },

    /**
     * Clears the current translations and loads a new set.
     *
     * @method Phaser.Localization.LocalizationManager#setTranslations
     * @since 4.4.0
     *
     * @param {object} translations - The translations to load.
     *
     * @return {this} This Localization Manager.
     */
    setTranslations: function (translations)
    {
        this.clear();

        return this.load(translations);
    },

    /**
     * Adds a language -> entries object, or auto-detects a key -> language table.
     *
     * @method Phaser.Localization.LocalizationManager#addTranslationsObject
     * @since 4.4.0
     *
     * @param {object} translations - The translations object.
     *
     * @return {this} This Localization Manager.
     */
    addTranslationsObject: function (translations)
    {
        if (!IsObject(translations))
        {
            return this;
        }

        var keys = Object.keys(translations);
        var containsDefault = false;
        var allTopLanguages = keys.length > 0;
        var allChildrenLanguages = keys.length > 0;
        var defaultNormalized = NormalizeLanguage(this.defaultLanguage);
        var currentNormalized = NormalizeLanguage(this.language);

        for (var i = 0; i < keys.length; i++)
        {
            var topNormalized = NormalizeLanguage(keys[i]);

            if (topNormalized === defaultNormalized || topNormalized === currentNormalized)
            {
                containsDefault = true;
            }

            if (!IsLanguageKey(keys[i]) || !IsObject(translations[keys[i]]))
            {
                allTopLanguages = false;
            }

            if (!IsObject(translations[keys[i]]))
            {
                allChildrenLanguages = false;
                continue;
            }

            var childKeys = Object.keys(translations[keys[i]]);

            if (childKeys.length === 0)
            {
                allChildrenLanguages = false;
            }

            for (var c = 0; c < childKeys.length; c++)
            {
                if (
                    typeof translations[keys[i]][childKeys[c]] === 'object' ||
                    !IsLanguageKey(childKeys[c])
                )
                {
                    allChildrenLanguages = false;
                    break;
                }
            }
        }

        var keyTable = allChildrenLanguages && !containsDefault;
        var languageObject = allTopLanguages && (!allChildrenLanguages || containsDefault);

        if (keyTable)
        {
            return this.addTable(translations);
        }

        if (languageObject)
        {
            for (var j = 0; j < keys.length; j++)
            {
                this.addLanguage(keys[j], translations[keys[j]]);
            }

            return this;
        }

        if (keys.length > 0 && typeof translations[keys[0]] === 'string')
        {
            return this.addLanguage(this.language, translations);
        }

        return this.addTable(translations);
    },

    /**
     * Adds a key -> language -> value table. Nested key objects are flattened with dots.
     *
     * @method Phaser.Localization.LocalizationManager#addTable
     * @since 4.4.0
     *
     * @param {object} table - The table to add.
     *
     * @return {this} This Localization Manager.
     */
    addTable: function (table)
    {
        if (IsObject(table))
        {
            this._addTableNode(table, '');
        }

        return this;
    },

    /**
     * Recursively walks a key -> language table.
     *
     * @method Phaser.Localization.LocalizationManager#_addTableNode
     * @private
     * @since 4.4.0
     *
     * @param {object} node - The table node.
     * @param {string} path - The current key path.
     */
    _addTableNode: function (node, path)
    {
        if (!IsObject(node))
        {
            return;
        }

        if (hasOwn.call(node, 'value') && typeof node.value !== 'object')
        {
            if (path)
            {
                this.addTranslation(path, this.language, ToTranslationValue(node.value));
            }

            return;
        }

        var keys = Object.keys(node);
        var primitiveKeys = [];
        var languageKeys = [];

        for (var i = 0; i < keys.length; i++)
        {
            var key = keys[i];

            if (typeof node[key] !== 'object' || node[key] === null)
            {
                primitiveKeys.push(key);

                if (IsLanguageKey(key))
                {
                    languageKeys.push(key);
                }
            }
        }

        if (path && primitiveKeys.length > 0 && languageKeys.length === primitiveKeys.length)
        {
            for (var j = 0; j < languageKeys.length; j++)
            {
                this.addTranslation(path, languageKeys[j], ToTranslationValue(node[languageKeys[j]]));
            }

            return;
        }

        for (var k = 0; k < keys.length; k++)
        {
            var childKey = keys[k];
            var child = node[childKey];
            var fullKey = path ? path + '.' + childKey : childKey;

            if (IsObject(child))
            {
                this._addTableNode(child, fullKey);
            }
            else if (!Array.isArray(child))
            {
                this.addTranslation(fullKey, this.language, ToTranslationValue(child));
            }
        }
    },

    /**
     * Adds one translation for an exact language.
     *
     * @method Phaser.Localization.LocalizationManager#addTranslation
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {string} language - The source language.
     * @param {string} value - The translation value.
     *
     * @return {this} This Localization Manager.
     */
    addTranslation: function (key, language, value)
    {
        language = language || this.defaultLanguage || this.language;

        if (!key || !language)
        {
            return this;
        }

        var normalized = NormalizeLanguage(language);
        var source = this._sources[normalized];

        if (!source)
        {
            source = {
                name: String(language),
                entries: {}
            };

            this._rememberLanguage(language);
            this._sources[normalized] = source;
            this._sourceOrder.push(normalized);
            this.languages.push(String(language));
        }

        this._addKey(String(key));
        source.entries[String(key)] = ToTranslationValue(value);

        this._invalidate();

        return this;
    },

    /**
     * Adds an array of `{ key, language, value }` records.
     *
     * @method Phaser.Localization.LocalizationManager#addRecords
     * @since 4.4.0
     *
     * @param {array} records - The records to add.
     *
     * @return {this} This Localization Manager.
     */
    addRecords: function (records)
    {
        if (!Array.isArray(records))
        {
            return this;
        }

        for (var i = 0; i < records.length; i++)
        {
            var record = records[i];

            if (record && record.key && record.language)
            {
                this.addTranslation(record.key, record.language, record.value);
            }
        }

        return this;
    },

    /**
     * Removes one translation.
     *
     * @method Phaser.Localization.LocalizationManager#removeTranslation
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {string} language - The source language.
     *
     * @return {this} This Localization Manager.
     */
    removeTranslation: function (key, language)
    {
        var source = this._sources[NormalizeLanguage(language)];

        if (source && hasOwn.call(source.entries, key))
        {
            delete source.entries[key];
            this._invalidate();
        }

        return this;
    },

    /**
     * Tracks a translation key in insertion order.
     *
     * @method Phaser.Localization.LocalizationManager#_addKey
     * @private
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     */
    _addKey: function (key)
    {
        if (!this._keys[key])
        {
            this._keys[key] = true;
            this._keyOrder.push(key);
        }
    },

    /**
     * Marks the compiled table as stale.
     *
     * @method Phaser.Localization.LocalizationManager#_invalidate
     * @private
     * @since 4.4.0
     */
    _invalidate: function ()
    {
        this._dirty = true;
        this._fallbackChains = {};
        this._fallbackChainKeys = {};
        this._templateCache = {};
    },

    /**
     * Sets the active language.
     *
     * @method Phaser.Localization.LocalizationManager#setLanguage
     * @since 4.4.0
     *
     * @param {string} language - The new active language.
     *
     * @return {this} This Localization Manager.
     */
    setLanguage: function (language)
    {
        if (language)
        {
            this.language = String(language);
            this._rememberLanguage(this.language);
        }

        return this;
    },

    /**
     * Returns the active language.
     *
     * @method Phaser.Localization.LocalizationManager#getLanguage
     * @since 4.4.0
     *
     * @return {string} The active language.
     */
    getLanguage: function ()
    {
        return this.language;
    },

    /**
     * Alias for `getLanguage`.
     *
     * @method Phaser.Localization.LocalizationManager#getLocale
     * @since 4.4.0
     *
     * @return {string} The active language.
     */
    getLocale: function ()
    {
        return this.language;
    },

    /**
     * Alias for `setLanguage`.
     *
     * @method Phaser.Localization.LocalizationManager#setLocale
     * @since 4.4.0
     *
     * @param {string} language - The new active language.
     *
     * @return {this} This Localization Manager.
     */
    setLocale: function (language)
    {
        return this.setLanguage(language);
    },

    /**
     * Sets the default language and invalidates the compiled table.
     *
     * @method Phaser.Localization.LocalizationManager#setDefaultLanguage
     * @since 4.4.0
     *
     * @param {string} language - The new default language.
     *
     * @return {this} This Localization Manager.
     */
    setDefaultLanguage: function (language)
    {
        if (language)
        {
            this.defaultLanguage = String(language);
            this._rememberLanguage(this.defaultLanguage);
            this._invalidate();
        }

        return this;
    },

    /**
     * Returns the default language.
     *
     * @method Phaser.Localization.LocalizationManager#getDefaultLanguage
     * @since 4.4.0
     *
     * @return {string} The default language.
     */
    getDefaultLanguage: function ()
    {
        return this.defaultLanguage;
    },

    /**
     * Returns the display name for a normalized language.
     *
     * @method Phaser.Localization.LocalizationManager#_getDisplayLanguage
     * @private
     * @since 4.4.0
     *
     * @param {string} normalized - The normalized language tag.
     *
     * @return {string} The display language.
     */
    _getDisplayLanguage: function (normalized)
    {
        var source = this._sources[normalized];

        if (source)
        {
            return source.name;
        }

        return this._displayNames[normalized] || normalized;
    },

    /**
     * Builds and caches a language's fallback chain.
     *
     * @method Phaser.Localization.LocalizationManager#getFallbackChain
     * @since 4.4.0
     *
     * @param {string} [language] - The language to build a chain for. Defaults to the active language.
     *
     * @return {string[]} The language fallback chain.
     */
    getFallbackChain: function (language)
    {
        this._rememberLanguage(language || this.language);

        var normalized = NormalizeLanguage(language || this.language);

        if (this._fallbackChains[normalized])
        {
            return this._fallbackChains[normalized].slice();
        }

        var output = [];
        var seen = {};
        var _this = this;

        var add = function (tag, includeParents)
        {
            if (!tag || seen[tag])
            {
                return;
            }

            seen[tag] = true;
            output.push(_this._getDisplayLanguage(tag));

            if (includeParents)
            {
                var parts = tag.split('-');

                while (parts.length > 1)
                {
                    parts.pop();

                    var parent = parts.join('-');

                    if (parent && !seen[parent])
                    {
                        seen[parent] = true;
                        output.push(_this._getDisplayLanguage(parent));
                    }
                }
            }
        };

        add(normalized, false);

        var explicit = this._explicitFallbacks[normalized];

        if (explicit)
        {
            for (var i = 0; i < explicit.length; i++)
            {
                add(explicit[i], true);
            }
        }
        else
        {
            var parts = normalized.split('-');

            while (parts.length > 1)
            {
                parts.pop();

                var parent = parts.join('-');

                if (parent && !seen[parent])
                {
                    seen[parent] = true;
                    output.push(this._getDisplayLanguage(parent));
                }
            }
        }

        for (var j = 0; j < this._globalFallbacks.length; j++)
        {
            add(this._globalFallbacks[j], true);
        }

        if (this.defaultLanguage)
        {
            add(NormalizeLanguage(this.defaultLanguage), true);
        }

        this._fallbackChains[normalized] = output;

        var chainKeys = [];

        for (var k = 0; k < output.length; k++)
        {
            chainKeys.push(NormalizeLanguage(output[k]));
        }

        this._fallbackChainKeys[normalized] = chainKeys;

        return output.slice();
    },

    /**
     * Finds the first source language in a chain that contains a key.
     *
     * @method Phaser.Localization.LocalizationManager#_findTranslation
     * @private
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {string[]} chain - The normalized fallback chain.
     *
     * @return {?object} The matching source and value.
     */
    _findTranslation: function (key, chain)
    {
        for (var i = 0; i < chain.length; i++)
        {
            var normalized = chain[i];
            var source = this._sources[normalized];

            if (source && hasOwn.call(source.entries, key))
            {
                return {
                    source: source,
                    language: normalized,
                    value: source.entries[key]
                };
            }
        }

        return null;
    },

    /**
     * Returns all target languages that should be compiled by `parse`.
     *
     * @method Phaser.Localization.LocalizationManager#_getTargetLanguages
     * @private
     * @since 4.4.0
     *
     * @return {string[]} The target languages.
     */
    _getTargetLanguages: function ()
    {
        var output = [];
        var seen = {};

        var add = function (language)
        {
            var normalized = NormalizeLanguage(language);

            if (normalized && !seen[normalized])
            {
                seen[normalized] = true;
                output.push(normalized);
            }
        };

        for (var i = 0; i < this._sourceOrder.length; i++)
        {
            add(this._sourceOrder[i]);
        }

        add(this.defaultLanguage);
        add(this.language);

        return output;
    },

    /**
     * Builds one compiled record.
     *
     * @method Phaser.Localization.LocalizationManager#_buildRecord
     * @private
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {string} normalizedLanguage - The requested language.
     *
     * @return {object} The compiled record.
     */
    _buildRecord: function (key, normalizedLanguage)
    {
        var language = this._getDisplayLanguage(normalizedLanguage);
        var chain = this._fallbackChains[normalizedLanguage];
        var chainKeys = this._fallbackChainKeys[normalizedLanguage];

        if (!chain || !chainKeys)
        {
            this.getFallbackChain(language);
            chain = this._fallbackChains[normalizedLanguage] || [];
            chainKeys = this._fallbackChainKeys[normalizedLanguage] || [];
        }

        var translation = this._findTranslation(key, chainKeys);
        var value = key;
        var sourceLanguage = null;
        var missing = true;

        if (translation)
        {
            value = translation.value;
            sourceLanguage = translation.source.name;
            missing = false;
        }

        var compiled;

        if (hasOwn.call(this._templateCache, value))
        {
            compiled = this._templateCache[value];
        }
        else
        {
            compiled = ParseTemplate(value);
            this._templateCache[value] = compiled;
        }

        var record = {
            key: key,
            language: language,
            value: value,
            fallbackSource: sourceLanguage,
            sourceLanguage: sourceLanguage,
            fallback: sourceLanguage !== null && NormalizeLanguage(sourceLanguage) !== normalizedLanguage,
            fallbackChain: chain,
            direction: GetTextDirection(value, language),
            missing: missing,
            empty: value === '',
            placeholders: compiled.placeholders.slice(),
            placeholderCount: compiled.count,
            compiled: compiled
        };

        if (missing)
        {
            this._recordMissing(key, language, chain);
        }

        return record;
    },

    /**
     * Parses the current source tables into the key -> language -> record table.
     *
     * @method Phaser.Localization.LocalizationManager#parse
     * @since 4.4.0
     *
     * @return {this} This Localization Manager.
     */
    parse: function ()
    {
        var start = Now();
        var targets = this._getTargetLanguages();
        var table = {};
        var rows = [];

        for (var i = 0; i < this._keyOrder.length; i++)
        {
            var key = this._keyOrder[i];
            var keyTable = {};

            for (var j = 0; j < targets.length; j++)
            {
                var record = this._buildRecord(key, targets[j]);

                keyTable[targets[j]] = record;
                rows.push(record);
            }

            table[key] = keyTable;
        }

        this.table = table;
        this.rows = rows;
        this.parsed = true;
        this._dirty = false;
        this.lastParseDuration = Now() - start;

        this.emit('parsed', this, this.lastParseDuration);

        return this;
    },

    /**
     * Alias for `parse`.
     *
     * @method Phaser.Localization.LocalizationManager#parseTable
     * @since 4.4.0
     *
     * @return {this} This Localization Manager.
     */
    parseTable: function ()
    {
        return this.parse();
    },

    /**
     * Resolves a key through the fallback chain and interpolates placeholders.
     *
     * The returned object contains both `value` (plain text) and `text` (bidi-safe
     * text intended for rendering). `fallbackSource` identifies the language that
     * supplied the value.
     *
     * @method Phaser.Localization.LocalizationManager#resolve
     * @since 4.4.0
     *
     * @param {(string|object)} key - The translation key, or an options object.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     * @param {object} [options] - Resolution options.
     *
     * @return {object} The resolved translation.
     */
    resolve: function (key, params, language, options)
    {
        if (IsObject(key) && hasOwn.call(key, 'key'))
        {
            options = key;
            language = key.language || key.locale;
            params = key.params || key.values;
            key = key.key;
        }

        if (this._dirty)
        {
            this.parse();
        }

        key = String(key);
        language = language || this.language;

        this._rememberLanguage(language);

        var normalized = NormalizeLanguage(language);
        var record = this.table[key] && this.table[key][normalized];

        if (!record)
        {
            record = this._buildRecord(key, normalized);

            if (!this.table[key])
            {
                this.table[key] = {};
            }

            this.table[key][normalized] = record;
        }

        var bidi = this.bidi;

        if (options && options.bidi !== undefined)
        {
            bidi = !!options.bidi;
        }

        var detail = InterpolateDetailed(record.compiled, params || {}, { bidi: bidi });
        var issues = [];

        if (record.missing)
        {
            issues.push({
                code: 'missing-key',
                key: record.key,
                language: record.language,
                fallbackChain: record.fallbackChain
            });
        }

        if (detail.mismatch)
        {
            var placeholderIssue = {
                code: 'placeholder-count-mismatch',
                key: record.key,
                language: record.language,
                missing: detail.missing,
                extra: detail.extra,
                expected: detail.placeholderCount,
                provided: detail.providedCount
            };

            issues.push(placeholderIssue);
            this._recordPlaceholderMismatch(record, placeholderIssue);
        }

        return {
            key: record.key,
            language: record.language,
            value: detail.value,
            text: detail.text,
            fallbackSource: record.fallbackSource,
            sourceLanguage: record.sourceLanguage,
            fallback: record.fallback,
            fallbackChain: record.fallbackChain.slice(),
            direction: record.direction,
            missing: record.missing,
            empty: record.empty && detail.value.length === 0,
            placeholderCount: detail.placeholderCount,
            providedCount: detail.providedCount,
            missingPlaceholders: detail.missing.slice(),
            extraPlaceholders: detail.extra.slice(),
            placeholders: {
                total: detail.placeholderCount,
                provided: detail.providedCount,
                missing: detail.missing.slice(),
                extra: detail.extra.slice(),
                mismatch: detail.mismatch
            },
            issues: issues
        };
    },

    /**
     * Resolves a key and returns only the display-ready (bidi-safe) string.
     *
     * @method Phaser.Localization.LocalizationManager#translateText
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     *
     * @return {string} The bidi-safe translation.
     */
    translateText: function (key, params, language)
    {
        return this.resolve(key, params, language).text;
    },

    /**
     * Resolves a key and returns the plain interpolated string.
     *
     * @method Phaser.Localization.LocalizationManager#translate
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     *
     * @return {string} The plain translation.
     */
    translate: function (key, params, language)
    {
        return this.resolve(key, params, language).value;
    },

    /**
     * Alias for `translate`.
     *
     * @method Phaser.Localization.LocalizationManager#get
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     *
     * @return {string} The plain translation.
     */
    get: function (key, params, language)
    {
        return this.translate(key, params, language);
    },

    /**
     * Alias for `translateText`.
     *
     * @method Phaser.Localization.LocalizationManager#getText
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     *
     * @return {string} The bidi-safe translation.
     */
    getText: function (key, params, language)
    {
        return this.translateText(key, params, language);
    },

    /**
     * Alias for `translate`.
     *
     * @method Phaser.Localization.LocalizationManager#t
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     *
     * @return {string} The plain translation.
     */
    t: function (key, params, language)
    {
        return this.translate(key, params, language);
    },

    /**
     * Alias for `translate`.
     *
     * @method Phaser.Localization.LocalizationManager#format
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {(object|array)} [params] - The placeholder values.
     * @param {string} [language] - The language to resolve in.
     *
     * @return {string} The plain translation.
     */
    format: function (key, params, language)
    {
        return this.translate(key, params, language);
    },

    /**
     * Returns a raw compiled record for a key and language.
     *
     * @method Phaser.Localization.LocalizationManager#getRecord
     * @since 4.4.0
     *
     * @param {string} key - The translation key.
     * @param {string} [language] - The language. Defaults to the active language.
     *
     * @return {?object} The compiled record, or `null`.
     */
    getRecord: function (key, language)
    {
        if (!this.parsed || this._dirty)
        {
            this.parse();
        }

        var normalized = NormalizeLanguage(language || this.language);
        var keyTable = this.table[key];

        return (keyTable && keyTable[normalized]) ? keyTable[normalized] : null;
    },

    /**
     * Returns the compiled key -> language -> record table.
     *
     * @method Phaser.Localization.LocalizationManager#getTable
     * @since 4.4.0
     *
     * @return {object} The compiled table.
     */
    getTable: function ()
    {
        if (this._dirty)
        {
            this.parse();
        }

        return this.table;
    },

    /**
     * Returns the flat list of compiled records.
     *
     * @method Phaser.Localization.LocalizationManager#getRows
     * @since 4.4.0
     *
     * @return {array} The compiled records.
     */
    getRows: function ()
    {
        if (this._dirty)
        {
            this.parse();
        }

        return this.rows;
    },

    /**
     * Adds a missing key report, avoiding duplicates.
     *
     * @method Phaser.Localization.LocalizationManager#_recordMissing
     * @private
     * @since 4.4.0
     *
     * @param {string} key - The missing key.
     * @param {string} language - The requested language.
     * @param {string[]} chain - The attempted fallback chain.
     */
    _recordMissing: function (key, language, chain)
    {
        var id = NormalizeLanguage(language) + '\u0000' + key;

        if (this._missingSeen[id])
        {
            return;
        }

        this._missingSeen[id] = true;

        var report = {
            code: 'missing-key',
            key: key,
            language: language,
            fallbackChain: chain.slice()
        };

        this.missingReports.push(report);

        if (this.missingKeys.indexOf(key) === -1)
        {
            this.missingKeys.push(key);
        }

        if (!this.missingByKey[key])
        {
            this.missingByKey[key] = {
                key: key,
                languages: [],
                entries: []
            };
        }

        this.missingByKey[key].languages.push(language);
        this.missingByKey[key].entries.push(report);

        this.emit('missingkey', report, this);
    },

    /**
     * Returns a summary of missing keys.
     *
     * @method Phaser.Localization.LocalizationManager#getMissingReport
     * @since 4.4.0
     *
     * @return {object} The missing key report.
     */
    getMissingReport: function ()
    {
        return {
            count: this.missingReports.length,
            keys: this.missingKeys.slice(),
            entries: this.missingReports.slice(),
            missing: this.missingReports.slice(),
            byKey: this.missingByKey
        };
    },

    /**
     * Returns the unique missing keys.
     *
     * @method Phaser.Localization.LocalizationManager#getMissingKeys
     * @since 4.4.0
     *
     * @return {string[]} The missing keys.
     */
    getMissingKeys: function ()
    {
        return this.missingKeys.slice();
    },

    /**
     * Alias for `getMissingReport`.
     *
     * @method Phaser.Localization.LocalizationManager#getMissingKeyReport
     * @since 4.4.0
     *
     * @return {object} The missing key report.
     */
    getMissingKeyReport: function ()
    {
        return this.getMissingReport();
    },

    /**
     * Clears the missing key report.
     *
     * @method Phaser.Localization.LocalizationManager#clearMissingReport
     * @since 4.4.0
     *
     * @return {this} This Localization Manager.
     */
    clearMissingReport: function ()
    {
        this.missingReports = [];
        this.missingKeys = [];
        this.missingByKey = {};
        this._missingSeen = {};

        return this;
    },

    /**
     * Records a placeholder mismatch, avoiding duplicates for the same key/language.
     *
     * @method Phaser.Localization.LocalizationManager#_recordPlaceholderMismatch
     * @private
     * @since 4.4.0
     *
     * @param {object} record - The compiled record.
     * @param {object} issue - The placeholder issue.
     */
    _recordPlaceholderMismatch: function (record, issue)
    {
        var id = NormalizeLanguage(record.language) + '\u0000' + record.key;

        if (this._placeholderSeen[id])
        {
            return;
        }

        this._placeholderSeen[id] = true;
        this.placeholderReports.push(issue);
        this.emit('placeholdermismatch', issue, this);
    },

    /**
     * Returns placeholder mismatch reports.
     *
     * @method Phaser.Localization.LocalizationManager#getPlaceholderReport
     * @since 4.4.0
     *
     * @return {object} The placeholder mismatch report.
     */
    getPlaceholderReport: function ()
    {
        return {
            count: this.placeholderReports.length,
            entries: this.placeholderReports.slice()
        };
    },

    /**
     * Clears placeholder mismatch reports.
     *
     * @method Phaser.Localization.LocalizationManager#clearPlaceholderReport
     * @since 4.4.0
     *
     * @return {this} This Localization Manager.
     */
    clearPlaceholderReport: function ()
    {
        this.placeholderReports = [];
        this._placeholderSeen = {};

        return this;
    },

    /**
     * Clears all translations and reports.
     *
     * @method Phaser.Localization.LocalizationManager#clear
     * @since 4.4.0
     *
     * @return {this} This Localization Manager.
     */
    clear: function ()
    {
        this.table = {};
        this.rows = [];
        this.languages = [];
        this._sources = {};
        this._sourceOrder = [];
        this._keyOrder = [];
        this._keys = {};
        this._fallbackChains = {};
        this._fallbackChainKeys = {};
        this._templateCache = {};
        this._displayNames = {};
        this._rememberLanguage(this.defaultLanguage);
        this._rememberLanguage(this.language);
        this._dirty = true;
        this.parsed = false;
        this.clearMissingReport();
        this.clearPlaceholderReport();

        return this;
    },

    /**
     * Destroys this Localization Manager.
     *
     * @method Phaser.Localization.LocalizationManager#destroy
     * @since 4.4.0
     */
    destroy: function ()
    {
        this.clear();
        this.removeAllListeners();
    }

});

module.exports = LocalizationManager;
