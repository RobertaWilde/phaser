/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var InterpolateDetailed = require('./InterpolateDetailed');

/**
 * Interpolates placeholder values into a translation and returns the plain string.
 *
 * @function Phaser.Localization.Interpolate
 * @since 4.4.0
 *
 * @param {string} template - The translation template.
 * @param {(object|array)} [params] - The placeholder values.
 *
 * @return {string} The interpolated string.
 */
var Interpolate = function (template, params)
{
    return InterpolateDetailed(template, params, { bidi: false }).value;
};

module.exports = Interpolate;
