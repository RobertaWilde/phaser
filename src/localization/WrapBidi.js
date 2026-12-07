/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var StripBidiControls = require('./StripBidiControls');

var FIRST_STRONG_ISOLATE = '\u2068';
var POP_DIRECTIONAL_ISOLATE = '\u2069';

/**
 * Isolates a value with Unicode First Strong Isolate / Pop Directional Isolate controls.
 *
 * This keeps an interpolated value, such as Chinese text inside an Arabic sentence,
 * in a single directional run. Without isolation, the Unicode Bidirectional Algorithm
 * can move adjacent placeholders and punctuation into an unexpected visual order.
 *
 * @function Phaser.Localization.WrapBidi
 * @since 4.4.0
 *
 * @param {string} text - The value to isolate.
 *
 * @return {string} The isolated value.
 */
var WrapBidi = function (text)
{
    return FIRST_STRONG_ISOLATE + StripBidiControls(text) + POP_DIRECTIONAL_ISOLATE;
};

module.exports = WrapBidi;
