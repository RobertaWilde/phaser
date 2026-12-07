/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

/**
 * Normalizes a BCP 47 style language tag for case-insensitive lookup.
 *
 * @function Phaser.Localization.NormalizeLanguage
 * @since 4.4.0
 *
 * @param {string} language - The language tag to normalize.
 *
 * @return {string} The normalized language tag.
 */
var NormalizeLanguage = function (language)
{
    if (language === undefined || language === null)
    {
        return '';
    }

    return String(language).replace(/_/g, '-').toLowerCase();
};

module.exports = NormalizeLanguage;
