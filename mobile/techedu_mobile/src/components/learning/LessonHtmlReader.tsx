import { FontAwesome6 } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Fonts, Palette, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { loadServerUrl } from '@/services/api';

type HtmlBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; code: string }
  | { type: 'table'; rows: string[][] }
  | { type: 'image'; src: string; alt: string };

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&lsquo;|&rsquo;/gi, "'");
}

function cleanInlineText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();
}

function resolveImageUri(rawSrc: string, serverUrl: string): string {
  const src = rawSrc.trim();
  if (!src) return '';
  if (/^(https?:\/\/|data:image\/)/i.test(src)) return src;
  const base = serverUrl.replace(/\/+$/, '');
  return src.startsWith('/') ? `${base}${src}` : `${base}/${src}`;
}

export function parseHtmlToBlocks(
  rawHtml: string,
  lessonTitle?: string,
  chapterTitle?: string
): HtmlBlock[] {
  if (!rawHtml || !rawHtml.trim()) return [];

  const blocks: HtmlBlock[] = [];
  // Tokenize top-level structured elements: pre, table, ul, ol, h1-h4, img, p/div
  const tokenRegex =
    /(<pre[\s\S]*?<\/pre>|<table[\s\S]*?<\/table>|<ul[\s\S]*?<\/ul>|<ol[\s\S]*?<\/ol>|<h[1-4][^>]*>[\s\S]*?<\/h[1-4]>|<img[^>]*\/?>|<p[^>]*>[\s\S]*?<\/p>|<div[^>]*>[\s\S]*?<\/div>)/gi;

  const normalized = rawHtml.replace(/\r\n/g, '\n');
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushPlainText = (chunk: string) => {
    const cleaned = cleanInlineText(chunk);
    if (!cleaned) return;
    cleaned
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .forEach((p) => blocks.push({ type: 'paragraph', text: p }));
  };

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      pushPlainText(normalized.slice(lastIndex, match.index));
    }
    const token = match[0];
    const lower = token.toLowerCase();

    if (lower.startsWith('<pre')) {
      const code = decodeEntities(token.replace(/<[^>]+>/g, '')).trim();
      if (code) blocks.push({ type: 'code', code });
    } else if (lower.startsWith('<table')) {
      const rows: string[][] = [];
      const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let rMatch: RegExpExecArray | null;
      while ((rMatch = rowRegex.exec(token)) !== null) {
        const cells: string[] = [];
        const cellRegex = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi;
        let cMatch: RegExpExecArray | null;
        while ((cMatch = cellRegex.exec(rMatch[1])) !== null) {
          cells.push(cleanInlineText(cMatch[1]));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) blocks.push({ type: 'table', rows });
    } else if (lower.startsWith('<ul') || lower.startsWith('<ol')) {
      const ordered = lower.startsWith('<ol');
      const items: string[] = [];
      const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      let lMatch: RegExpExecArray | null;
      while ((lMatch = liRegex.exec(token)) !== null) {
        const txt = cleanInlineText(lMatch[1]);
        if (txt) items.push(txt);
      }
      if (items.length > 0) blocks.push({ type: 'list', ordered, items });
    } else if (/^<h([1-4])/i.test(lower)) {
      const levelMatch = /^<h([1-4])/i.exec(lower);
      const level = (Number(levelMatch?.[1] || 2) as 1 | 2 | 3 | 4);
      const text = cleanInlineText(token);
      if (text) blocks.push({ type: 'heading', level, text });
    } else if (lower.startsWith('<img')) {
      const srcMatch = /src=["']([^"']+)["']/i.exec(token);
      const altMatch = /alt=["']([^"']*)["']/i.exec(token);
      if (srcMatch?.[1]) {
        blocks.push({ type: 'image', src: srcMatch[1], alt: altMatch?.[1] || '' });
      }
    } else {
      // p or div: extract any nested <img> first
      const imgRegex = /<img[^>]*>/gi;
      let imgLast = 0;
      let imgMatch: RegExpExecArray | null;
      let hasImg = false;
      while ((imgMatch = imgRegex.exec(token)) !== null) {
        hasImg = true;
        if (imgMatch.index > imgLast) {
          pushPlainText(token.slice(imgLast, imgMatch.index));
        }
        const srcM = /src=["']([^"']+)["']/i.exec(imgMatch[0]);
        const altM = /alt=["']([^"']*)["']/i.exec(imgMatch[0]);
        if (srcM?.[1]) {
          blocks.push({ type: 'image', src: srcM[1], alt: altM?.[1] || '' });
        }
        imgLast = imgMatch.index + imgMatch[0].length;
      }
      if (hasImg) {
        if (imgLast < token.length) pushPlainText(token.slice(imgLast));
      } else {
        pushPlainText(token);
      }
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    pushPlainText(normalized.slice(lastIndex));
  }

  // Remove duplicated leading title or chapter title if present at the very top
  const normLesson = (lessonTitle || '').trim().toLowerCase();
  const normChapter = (chapterTitle || '').trim().toLowerCase();
  while (blocks.length > 0) {
    const first = blocks[0];
    if (first.type === 'heading' || first.type === 'paragraph') {
      const val = first.text.trim().toLowerCase();
      if (
        (normLesson && val === normLesson) ||
        (normChapter && val === normChapter)
      ) {
        blocks.shift();
        continue;
      }
    }
    break;
  }

  return blocks;
}

function ZoomableImage({ src, alt }: { src: string; alt?: string }) {
  const theme = useTheme();
  const [serverUrl, setServerUrl] = useState('');
  const [ratio, setRatio] = useState(16 / 9);
  const [zoomOpen, setZoomOpen] = useState(false);

  React.useEffect(() => {
    loadServerUrl().then(setServerUrl).catch(() => {});
  }, []);

  const uri = useMemo(() => resolveImageUri(src, serverUrl), [src, serverUrl]);

  React.useEffect(() => {
    if (!uri) return;
    Image.getSize(
      uri,
      (w, h) => {
        if (w > 0 && h > 0) setRatio(Math.max(0.5, Math.min(2.5, w / h)));
      },
      () => {}
    );
  }, [uri]);

  if (!uri) return null;

  return (
    <>
      <Pressable
        onPress={() => setZoomOpen(true)}
        style={[
          styles.imageWrap,
          { borderColor: theme.border, backgroundColor: theme.backgroundElement },
        ]}>
        <Image
          source={{ uri }}
          style={{ width: '100%', aspectRatio: ratio }}
          resizeMode="contain"
        />
        <View style={styles.zoomHint}>
          <FontAwesome6 name="magnifying-glass-plus" size={11} color="#FFFFFF" solid />
          <Text style={styles.zoomHintText}>Phóng to</Text>
        </View>
        {alt ? (
          <Text style={[styles.imageAlt, { color: theme.textMuted }]}>{alt}</Text>
        ) : null}
      </Pressable>

      <Modal visible={zoomOpen} transparent animationType="fade" onRequestClose={() => setZoomOpen(false)}>
        <View style={styles.lightbox}>
          <Pressable
            onPress={() => setZoomOpen(false)}
            hitSlop={12}
            style={styles.lightboxClose}>
            <FontAwesome6 name="xmark" size={20} color="#FFFFFF" solid />
          </Pressable>
          <ScrollView
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={styles.lightboxCenter}
            maximumZoomScale={3}
            minimumZoomScale={1}>
            <Image
              source={{ uri }}
              style={{ width: '94%', aspectRatio: ratio }}
              resizeMode="contain"
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

export function LessonHtmlReader({
  content,
  lessonTitle,
  chapterTitle,
}: {
  content: string;
  lessonTitle?: string;
  chapterTitle?: string;
}) {
  const theme = useTheme();
  const blocks = useMemo(
    () => parseHtmlToBlocks(content, lessonTitle, chapterTitle),
    [content, lessonTitle, chapterTitle]
  );

  if (blocks.length === 0) {
    return (
      <Text style={[styles.paragraph, { color: theme.textMuted }]}>
        Bài học này chưa có nội dung văn bản chi tiết.
      </Text>
    );
  }

  return (
    <View style={styles.reader}>
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          const fontSize =
            block.level === 1 ? 21 : block.level === 2 ? 18.5 : block.level === 3 ? 16.5 : 15.5;
          return (
            <Text
              key={`h-${idx}`}
              style={[
                styles.heading,
                {
                  color: theme.ink,
                  fontSize,
                  lineHeight: fontSize + 7,
                  marginTop: idx === 0 ? 0 : 8,
                },
              ]}>
              {block.text}
            </Text>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <Text key={`p-${idx}`} style={[styles.paragraph, { color: theme.text }]}>
              {block.text}
            </Text>
          );
        }

        if (block.type === 'list') {
          return (
            <View key={`l-${idx}`} style={styles.list}>
              {block.items.map((item, i) => (
                <View key={`li-${i}`} style={styles.listRow}>
                  <Text style={[styles.listMarker, { color: Palette.primary }]}>
                    {block.ordered ? `${i + 1}.` : '•'}
                  </Text>
                  <Text style={[styles.listText, { color: theme.text }]}>{item}</Text>
                </View>
              ))}
            </View>
          );
        }

        if (block.type === 'code') {
          return (
            <ScrollView
              key={`c-${idx}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={[styles.codeBox, { borderColor: theme.border }]}>
              <Text style={[styles.codeText, { fontFamily: Fonts?.mono }]}>{block.code}</Text>
            </ScrollView>
          );
        }

        if (block.type === 'table') {
          return (
            <ScrollView
              key={`t-${idx}`}
              horizontal
              showsHorizontalScrollIndicator
              style={[styles.tableWrap, { borderColor: theme.border }]}>
              <View>
                {block.rows.map((row, rIdx) => (
                  <View
                    key={`tr-${rIdx}`}
                    style={[
                      styles.tableRow,
                      rIdx === 0 && { backgroundColor: theme.surfaceSoft },
                      rIdx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                    ]}>
                    {row.map((cell, cIdx) => (
                      <View
                        key={`td-${cIdx}`}
                        style={[
                          styles.tableCell,
                          cIdx > 0 && { borderLeftWidth: 1, borderLeftColor: theme.border },
                        ]}>
                        <Text
                          style={[
                            styles.tableCellText,
                            { color: theme.text },
                            rIdx === 0 && { fontWeight: '700', color: theme.ink },
                          ]}>
                          {cell}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          );
        }

        if (block.type === 'image') {
          return <ZoomableImage key={`img-${idx}`} src={block.src} alt={block.alt} />;
        }

        return null;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  reader: {
    gap: 12,
  },
  heading: {
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  paragraph: {
    fontFamily: 'Lexend',
    fontSize: 15.5,
    lineHeight: 25,
  },
  list: {
    gap: 8,
    paddingLeft: 4,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  listMarker: {
    fontFamily: 'Lexend',
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 24,
    minWidth: 16,
  },
  listText: {
    flex: 1,
    fontFamily: 'Lexend',
    fontSize: 15.5,
    lineHeight: 24,
  },
  codeBox: {
    backgroundColor: '#18181B',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 14,
  },
  codeText: {
    color: '#F4F4F5',
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 20,
  },
  tableWrap: {
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  tableRow: {
    flexDirection: 'row',
  },
  tableCell: {
    minWidth: 120,
    maxWidth: 240,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tableCellText: {
    fontFamily: 'Lexend',
    fontSize: 13.5,
    lineHeight: 19,
  },
  imageWrap: {
    borderRadius: Radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  zoomHint: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(17,17,17,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  zoomHintText: {
    color: '#FFFFFF',
    fontFamily: 'Lexend',
    fontSize: 11,
    fontWeight: '600',
  },
  imageAlt: {
    fontFamily: 'Lexend',
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
});
