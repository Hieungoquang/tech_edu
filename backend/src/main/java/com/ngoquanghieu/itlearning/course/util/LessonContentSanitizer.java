package com.ngoquanghieu.itlearning.course.util;

import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Sanitizes lesson HTML and uploaded SVG content to prevent XSS while preserving
 * rich instructional formatting (headings, paragraphs, lists, tables, figures, images).
 */
public final class LessonContentSanitizer {

    private static final Pattern BODY_PATTERN =
            Pattern.compile("<body[^>]*>(.*?)</body>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern DANGEROUS_BLOCKS =
            Pattern.compile("(?is)<(script|style|head|noscript|object|embed|applet|form|textarea|button|svg)[^>]*>.*?</\\1>");
    private static final Pattern DANGEROUS_VOID_TAGS =
            Pattern.compile("(?i)<(script|style|meta|link|base|object|embed|applet|input|button)[^>]*?/?>");
    private static final Pattern IFRAME_PATTERN =
            Pattern.compile("(?is)<iframe[^>]*>.*?</iframe>|<iframe[^>]*?/?>");
    private static final Pattern SAFE_IFRAME_SRC =
            Pattern.compile("(?i)src\\s*=\\s*[\"']https://(?:www\\.)?(?:youtube\\.com/embed/|youtube-nocookie\\.com/embed/|player\\.vimeo\\.com/video/|drive\\.google\\.com/file/)[^\"']*[\"']");
    private static final Pattern EVENT_HANDLER_ATTR =
            Pattern.compile("(?i)\\s+on[a-z]+\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s>]+)");
    private static final Pattern DANGEROUS_URI_ATTR =
            Pattern.compile("(?i)(href|src|xlink:href|poster|action)\\s*=\\s*([\"'])\\s*(?:javascript:|vbscript:|data:(?!image/(?:png|jpeg|jpg|gif|webp);base64,))[^\"']*\\2");
    private static final Pattern DANGEROUS_URI_UNQUOTED =
            Pattern.compile("(?i)(href|src|xlink:href)\\s*=\\s*(?:javascript:|vbscript:|data:text/html)[^\\s>]*");

    // SVG-specific sanitizer patterns
    private static final Pattern SVG_DANGEROUS_BLOCKS =
            Pattern.compile("(?is)<(script|foreignObject|iframe|object|embed|audio|video|animate|set)[^>]*>.*?</\\1>");
    private static final Pattern SVG_DANGEROUS_VOID =
            Pattern.compile("(?i)<(script|foreignObject|iframe|object|embed|link|meta|use[^>]+href\\s*=\\s*[\"']https?:)[^>]*?/?>");
    private static final Pattern XML_STYLESHEET =
            Pattern.compile("(?i)<\\?xml-stylesheet[^>]*\\?>");

    private LessonContentSanitizer() {}

    public static String sanitizeLessonHtml(String raw) {
        if (raw == null) return "";
        String html = raw.trim();
        if (html.isEmpty()) return "";

        Matcher bodyMatcher = BODY_PATTERN.matcher(html);
        if (bodyMatcher.find()) {
            html = bodyMatcher.group(1).trim();
        }

        html = html.replaceAll("(?i)<!doctype[^>]*>", "");
        html = html.replaceAll("(?i)</?(?:html|head|body)[^>]*>", "");
        html = DANGEROUS_BLOCKS.matcher(html).replaceAll("");
        html = DANGEROUS_VOID_TAGS.matcher(html).replaceAll("");

        // Keep only trusted video/document iframes
        Matcher iframeMatcher = IFRAME_PATTERN.matcher(html);
        StringBuffer sb = new StringBuffer();
        while (iframeMatcher.find()) {
            String tag = iframeMatcher.group();
            if (SAFE_IFRAME_SRC.matcher(tag).find()) {
                iframeMatcher.appendReplacement(sb, Matcher.quoteReplacement(tag));
            } else {
                iframeMatcher.appendReplacement(sb, "");
            }
        }
        iframeMatcher.appendTail(sb);
        html = sb.toString();

        // Strip inline JS event handlers (onclick, onerror, onload, etc.)
        html = EVENT_HANDLER_ATTR.matcher(html).replaceAll("");
        // Neutralize javascript:/vbscript:/dangerous data: URIs
        html = DANGEROUS_URI_ATTR.matcher(html).replaceAll("$1=$2#$2");
        html = DANGEROUS_URI_UNQUOTED.matcher(html).replaceAll("$1=\"#\"");

        return html.trim();
    }

    public static byte[] sanitizeSvg(byte[] rawBytes) {
        if (rawBytes == null || rawBytes.length == 0) return new byte[0];
        String svg = new String(rawBytes, StandardCharsets.UTF_8);
        if (svg.startsWith("\uFEFF")) svg = svg.substring(1);

        svg = XML_STYLESHEET.matcher(svg).replaceAll("");
        svg = SVG_DANGEROUS_BLOCKS.matcher(svg).replaceAll("");
        svg = SVG_DANGEROUS_VOID.matcher(svg).replaceAll("");
        svg = EVENT_HANDLER_ATTR.matcher(svg).replaceAll("");
        svg = DANGEROUS_URI_ATTR.matcher(svg).replaceAll("$1=$2#$2");
        svg = DANGEROUS_URI_UNQUOTED.matcher(svg).replaceAll("$1=\"#\"");

        return svg.trim().getBytes(StandardCharsets.UTF_8);
    }

    public static boolean isValidImageContent(byte[] bytes, String ext) {
        if (bytes == null || bytes.length < 4 || ext == null) return false;
        String lower = ext.toLowerCase();
        switch (lower) {
            case ".png":
                return (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47;
            case ".jpg":
            case ".jpeg":
                return (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF;
            case ".webp":
                return bytes.length >= 12
                        && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                        && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            case ".svg":
                String text = new String(bytes, StandardCharsets.UTF_8).toLowerCase();
                return text.contains("<svg");
            default:
                return false;
        }
    }
}
