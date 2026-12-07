/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var CONTROL_REGEX = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Removes explicit Unicode bidirectional control characters from a string.
 *
 * Dynamic values are sanitized before they are isolated so they cannot override the
 * direction of the surrounding translated text.
 *
 * @function Phaser.Localization.StripBidiControls
 * @since 4.4.0
 *
 * @param {string} text - The string to sanitize.
 *
 * @return {string} The string without explicit bidi controls.
 */
var StripBidiControls = function (text)
{
    return String(text === undefined || text === null ? '' : text).replace(CONTROL_REGEX, '');
};

module.exports = StripBidiControls;
