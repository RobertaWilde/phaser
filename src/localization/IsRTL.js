/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var NormalizeLanguage = require('./NormalizeLanguage');

var RTL_LANGUAGES = {
    ar: true,
    arc: true,
    az: true,
    ckb: true,
    dv: true,
    fa: true,
    he: true,
    iw: true,
    khw: true,
    ks: true,
    ku: true,
    ps: true,
    sd: true,
    sw: false,
    syr: true,
    ug: true,
    ur: true,
    yi: true
};

/**
 * Checks whether the primary language subtag uses a right-to-left script.
 *
 * @function Phaser.Localization.IsRTL
 * @since 4.4.0
 *
 * @param {string} language - The language tag to check.
 *
 * @return {boolean} `true` if the language is right-to-left.
 */
var IsRTL = function (language)
{
    var normalized = NormalizeLanguage(language);

    if (!normalized)
    {
        return false;
    }

    var primary = normalized.split('-')[0];

    return !!RTL_LANGUAGES[primary];
};

module.exports = IsRTL;
