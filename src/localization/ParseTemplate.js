/**
 * @author       Richard Davey <rich@phaser.io>
 * @copyright    2013-2026 Phaser Studio Inc.
 * @license      {@link https://opensource.org/licenses/MIT|MIT License}
 */

var PLACEHOLDER_REGEX = /\{\{([^{}]+)\}\}|\{([^{}]+)\}|%([1-9][0-9]*\$)?[sd]/g;

/**
 * Compiles one translation value into literal and placeholder segments.
 *
 * Supported placeholder forms are `{name}`, `{{name}}`, `%s`, `%d`, and numbered
 * forms such as `%1$s`. The compiled result is reused for every lookup of that value.
 *
 * @function Phaser.Localization.ParseTemplate
 * @since 4.4.0
 *
 * @param {string} value - The translation template to parse.
 *
 * @return {object} The compiled template.
 */
var ParseTemplate = function (value)
{
    var text = String(value === undefined || value === null ? '' : value);

    if (text.indexOf('{') === -1 && text.indexOf('%') === -1)
    {
        return {
            segments: [ text ],
            placeholders: [],
            count: 0
        };
    }

    var segments = [];
    var placeholders = [];
    var position = 0;
    var sequentialIndex = 0;
    var match;

    PLACEHOLDER_REGEX.lastIndex = 0;

    while ((match = PLACEHOLDER_REGEX.exec(text)) !== null)
    {
        if (match.index > position)
        {
            segments.push(text.slice(position, match.index));
        }

        var token = match[0];
        var name = match[1] || match[2];

        if (!name)
        {
            if (match[3])
            {
                name = match[3].slice(0, -1);
            }
            else
            {
                name = String(sequentialIndex++);
            }
        }

        name = name.trim();

        if (!name)
        {
            segments.push(token);
        }
        else
        {
            segments.push({
                token: token,
                name: name
            });

            placeholders.push(name);
        }

        position = match.index + token.length;
    }

    if (position < text.length)
    {
        segments.push(text.slice(position));
    }

    return {
        segments: segments,
        placeholders: placeholders,
        count: placeholders.length
    };
};

module.exports = ParseTemplate;
