/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var ParseTemplate = require('./ParseTemplate');
var WrapBidi = require('./WrapBidi');

var hasOwn = Object.prototype.hasOwnProperty;

/**
 * Interpolates a parsed template and returns both plain and bidi-safe strings.
 *
 * Missing placeholders are deliberately left in the output. They are never replaced
 * with `undefined`, which keeps the token sequence intact and allows callers to see
 * exactly which parameters were omitted.
 *
 * @function Phaser.Localization.InterpolateDetailed
 * @since 4.4.0
 *
 * @param {(string|object)} template - A compiled template, or a raw template string.
 * @param {(object|array)} [params] - The placeholder values.
 * @param {object} [options] - Interpolation options.
 * @param {boolean} [options.bidi=true] - Isolate placeholder values for bidi-safe rendering.
 *
 * @return {object} The interpolation result.
 */
var InterpolateDetailed = function (template, params, options)
{
    var compiled = (typeof template === 'string') ? ParseTemplate(template) : template;
    var values = params || {};
    var useBidi = !options || options.bidi === undefined || options.bidi;

    var value = '';
    var text = '';
    var missing = [];
    var used = {};

    for (var i = 0; i < compiled.segments.length; i++)
    {
        var segment = compiled.segments[i];

        if (typeof segment === 'string')
        {
            value += segment;
            text += segment;
            continue;
        }

        var name = segment.name;
        var hasValue = hasOwn.call(values, name) && values[name] !== undefined && values[name] !== null;

        if (hasValue)
        {
            var stringValue = String(values[name]);

            used[name] = true;
            value += stringValue;
            text += useBidi ? WrapBidi(stringValue) : stringValue;
        }
        else
        {
            if (missing.indexOf(name) === -1)
            {
                missing.push(name);
            }

            value += segment.token;
            text += useBidi ? WrapBidi(segment.token) : segment.token;
        }
    }

    var provided = 0;
    var extra = [];
    var keys = Object.keys(values);

    for (var j = 0; j < keys.length; j++)
    {
        var key = keys[j];

        provided++;

        if (!used[key])
        {
            extra.push(key);
        }
    }

    var mismatch = (compiled.count !== provided) || missing.length > 0 || extra.length > 0;

    return {
        value: value,
        text: text,
        missing: missing,
        extra: extra,
        placeholderCount: compiled.count,
        providedCount: provided,
        mismatch: mismatch
    };
};

module.exports = InterpolateDetailed;
