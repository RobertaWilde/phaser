/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var IsRTL = require('./IsRTL');

/**
 * Counts the number of strong right-to-left and left-to-right characters in a string.
 *
 * @function CountStrongCharacters
 * @ignore
 *
 * @param {string} text - The text to inspect.
 *
 * @return {object} An object containing `rtl` and `ltr` counts.
 */
function CountStrongCharacters (text)
{
    var rtl = 0;
    var ltr = 0;

    for (var i = 0; i < text.length; i++)
    {
        var code = text.charCodeAt(i);

        if (
            (code >= 0x0590 && code <= 0x05FF) ||
            (code >= 0x0700 && code <= 0x074F) ||
            (code >= 0x0780 && code <= 0x07BF) ||
            (code >= 0x07C0 && code <= 0x08FF) ||
            (code >= 0xFB1D && code <= 0xFDFF) ||
            (code >= 0xFE70 && code <= 0xFEFF)
        )
        {
            rtl++;
        }
        else if (
            (code >= 0x0041 && code <= 0x005A) ||
            (code >= 0x0061 && code <= 0x007A) ||
            (code >= 0x00C0 && code <= 0x024F) ||
            (code >= 0x0370 && code <= 0x03FF) ||
            (code >= 0x0400 && code <= 0x052F) ||
            (code >= 0x0900 && code <= 0x0DFF) ||
            (code >= 0x10A0 && code <= 0x10FF) ||
            (code >= 0x1100 && code <= 0x11FF) ||
            (code >= 0x2E80 && code <= 0x9FFF) ||
            (code >= 0xA960 && code <= 0xA97F) ||
            (code >= 0xAC00 && code <= 0xD7FF) ||
            (code >= 0xF900 && code <= 0xFAFF)
        )
        {
            ltr++;
        }
    }

    return {
        rtl: rtl,
        ltr: ltr
    };
}

/**
 * Determines the base direction of a string, optionally using the locale as a hint.
 *
 * A supplied language tag defines the base direction: right-to-left languages produce
 * `rtl`, and all other languages produce `ltr`. When no locale is supplied, strong
 * character counts decide the direction.
 *
 * @function Phaser.Localization.GetTextDirection
 * @since 4.4.0
 *
 * @param {string} text - The text to inspect.
 * @param {string} [language] - An optional language tag used as a direction hint.
 *
 * @return {string} Either `rtl` or `ltr`.
 */
var GetTextDirection = function (text, language)
{
    if (language)
    {
        return IsRTL(language) ? 'rtl' : 'ltr';
    }

    var counts = CountStrongCharacters(String(text === undefined || text === null ? '' : text));

    return (counts.rtl > counts.ltr) ? 'rtl' : 'ltr';
};

module.exports = GetTextDirection;
