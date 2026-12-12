import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { memo, useMemo, useState } from 'react';
import Text from './AppText';
import typography from '../theme/typography';

const VOID_TAGS = new Set(['br', 'img', 'hr']);
const BLOCK_TAGS = new Set(['div', 'p', 'ul', 'ol', 'li']);

function decodeNumericEntity(match, digits, radix) {
  const codePoint = parseInt(digits, radix);
  return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
    ? String.fromCodePoint(codePoint)
    : match;
}

function isColor(value) {
  return /^(#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]{3,20})$/i.test(value);
}

function getNativeFontFamily(value) {
  const fontFamily = String(value || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase();
  if (
    fontFamily === 'serif' ||
    /georgia|times|baskerville|garamond|merriweather|playfair|lora|spectral|vollkorn|bitter|cardo/i.test(fontFamily)
  ) {
    return 'serif';
  }
  if (fontFamily === 'monospace' || /mono|courier|inconsolata/i.test(fontFamily)) {
    return 'monospace';
  }
  return 'sans-serif';
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, '\u00a0')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (match, code) => decodeNumericEntity(match, code, 10))
    .replace(/&#x([0-9a-f]+);/gi, (match, code) => decodeNumericEntity(match, code, 16));
}

function parseInlineStyle(value) {
  const declarations = String(value || '').split(';');
  const css = {};
  declarations.forEach((declaration) => {
    const separator = declaration.indexOf(':');
    if (separator < 0) return;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const setting = declaration.slice(separator + 1).trim();
    if (setting) css[property] = setting;
  });

  const style = {};
  const color = css.color;
  if (color && isColor(color)) {
    style.color = color;
  }
  const backgroundColor = css['background-color'] || css.background;
  if (backgroundColor && isColor(backgroundColor)) {
    style.backgroundColor = backgroundColor;
  }
  if (/^(bold|[6-9]00)$/i.test(css['font-weight'] || '')) {
    style.fontWeight = 'bold';
    style.fontFamily = typography.fontFamily.bold;
  }
  if (/^italic$/i.test(css['font-style'] || '')) {
    style.fontStyle = 'italic';
  }
  if (/underline/i.test(css['text-decoration'] || '')) {
    style.textDecorationLine = 'underline';
  }
  if (/line-through/i.test(css['text-decoration'] || '')) {
    style.textDecorationLine = style.textDecorationLine
      ? 'underline line-through'
      : 'line-through';
  }
  if (['left', 'center', 'right', 'justify'].includes(css['text-align'])) {
    style.textAlign = css['text-align'];
  }
  const fontSize = /^(\d+(?:\.\d+)?)(px|pt)?$/i.exec(css['font-size'] || '');
  if (fontSize) {
    const pixels = Number(fontSize[1]) * (fontSize[2]?.toLowerCase() === 'pt' ? 1.33 : 1);
    if (pixels >= 8 && pixels <= 48) style.fontSize = pixels;
  }
  if (css['font-family']) style.fontFamily = getNativeFontFamily(css['font-family']);
  return style;
}

function getAttribute(attributes, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attributes);
  return decodeEntities(match?.[1] || match?.[2] || match?.[3] || '');
}

function parseHtml(html) {
  const root = { tag: 'root', children: [] };
  const stack = [root];
  const tokens = String(html || '').match(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>|[^<]+/gi) || [];

  tokens.forEach((token) => {
    if (token.startsWith('<!--')) return;
    const closing = /^<\/([a-z][\w-]*)/i.exec(token);
    if (closing) {
      const tag = closing[1].toLowerCase();
      for (let index = stack.length - 1; index > 0; index -= 1) {
        if (stack[index].tag === tag) {
          stack.length = index;
          break;
        }
      }
      return;
    }

    const opening = /^<([a-z][\w-]*)\b([^>]*)>/i.exec(token);
    if (!opening) {
      stack[stack.length - 1].children.push({
        type: 'text',
        value: decodeEntities(token).replace(/\s+/g, ' '),
      });
      return;
    }

    const tag = opening[1].toLowerCase();
    const attributes = opening[2];
    const styleAttribute = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    const colorAttribute = /\bcolor\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    const backgroundAttribute = /\bbgcolor\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    const inlineStyle = styleAttribute?.[1] || styleAttribute?.[2] || styleAttribute?.[3] || '';
    const nodeStyle = parseInlineStyle(inlineStyle);
    if (tag === 'img') {
      const imageCss = {};
      inlineStyle.split(';').forEach((declaration) => {
        const separator = declaration.indexOf(':');
        if (separator < 0) return;
        const property = declaration.slice(0, separator).trim().toLowerCase();
        const setting = declaration.slice(separator + 1).trim();
        if (setting && [
          'width',
          'height',
          'aspect-ratio',
          'object-fit',
          'margin-left',
          'margin-right',
          'border-radius',
        ].includes(property)) {
          imageCss[property] = setting;
        }
      });
      nodeStyle.width = imageCss.width;
      nodeStyle.height = imageCss.height;
      nodeStyle.aspectRatio = imageCss['aspect-ratio'];
      nodeStyle.objectFit = imageCss['object-fit'];
      nodeStyle.marginLeft = imageCss['margin-left'];
      nodeStyle.marginRight = imageCss['margin-right'];
      nodeStyle.borderRadius = imageCss['border-radius'];
    }
    const colorValue = colorAttribute?.[1] || colorAttribute?.[2] || colorAttribute?.[3];
    const backgroundValue = backgroundAttribute?.[1] || backgroundAttribute?.[2] || backgroundAttribute?.[3];
    if (colorValue && !nodeStyle.color && isColor(colorValue)) {
      nodeStyle.color = colorValue;
    }
    if (backgroundValue && !nodeStyle.backgroundColor && isColor(backgroundValue)) {
      nodeStyle.backgroundColor = backgroundValue;
    }
    if (tag === 'font') {
      const face = getAttribute(attributes, 'face');
      const legacySize = Number(getAttribute(attributes, 'size'));
      const legacyFontSizes = [10, 12, 14, 16, 18, 24, 32];
      if (face && !nodeStyle.fontFamily) nodeStyle.fontFamily = getNativeFontFamily(face);
      if (!nodeStyle.fontSize && Number.isInteger(legacySize) && legacySize >= 1 && legacySize <= legacyFontSizes.length) {
        nodeStyle.fontSize = legacyFontSizes[legacySize - 1];
      }
    }
    const node = {
      tag,
      style: nodeStyle,
      attributes: tag === 'img'
        ? {
          src: getAttribute(attributes, 'src'),
          alt: getAttribute(attributes, 'alt'),
          width: getAttribute(attributes, 'width'),
          height: getAttribute(attributes, 'height'),
          displayWidth: getAttribute(attributes, 'data-display-width'),
        }
        : null,
      children: [],
    };
    stack[stack.length - 1].children.push(node);

    if (tag === 'b' || tag === 'strong') {
      node.style.fontWeight = 'bold';
      node.style.fontFamily = typography.fontFamily.bold;
    }
    if (tag === 'i' || tag === 'em') node.style.fontStyle = 'italic';
    if (tag === 'u') node.style.textDecorationLine = 'underline';
    if (tag === 's' || tag === 'strike' || tag === 'del') node.style.textDecorationLine = 'line-through';
    if (tag === 'mark' && !node.style.backgroundColor) node.style.backgroundColor = '#fff29a';

    if (!VOID_TAGS.has(tag) && !/\/\s*>$/.test(token)) stack.push(node);
  });
  return root.children;
}

function textContent(node) {
  if (node.type === 'text') return node.value;
  if (node.tag === 'br') return '\n';
  return node.children.map(textContent).join('');
}

function getTableData(tableNode) {
  const rows = [];
  function collectRows(node) {
    if (node.tag === 'tr') {
      const cells = node.children
        .filter((child) => child.tag === 'th' || child.tag === 'td')
        .map((cell) => textContent(cell).trim());
      if (cells.length) rows.push({ cells, hasHeader: node.children.some((child) => child.tag === 'th') });
      return;
    }
    node.children.forEach(collectRows);
  }
  collectRows(tableNode);

  const headerIndex = rows.findIndex((row) => row.hasHeader);
  const selectedHeaderIndex = headerIndex >= 0 ? headerIndex : 0;
  return {
    headers: rows[selectedHeaderIndex]?.cells || [],
    rows: rows.filter((_row, index) => index !== selectedHeaderIndex).map((row) => row.cells),
  };
}

function renderInline(node, key) {
  if (node.type === 'text') return node.value;
  if (node.tag === 'br') return '\n';
  if (node.tag === 'img' || node.tag === 'hr') return null;
  return (
    <Text key={key} style={node.style}>
      {node.children.map((child, index) => renderInline(child, `${key}-${index}`))}
    </Text>
  );
}

function parseImageDimension(value, availableWidth) {
  const match = /^(\d+(?:\.\d+)?)(px|%)?$/i.exec(String(value || '').trim());
  if (!match) return null;
  const number = Number(match[1]);
  return match[2] === '%' ? (availableWidth * number) / 100 : number;
}

function parseAspectRatio(value) {
  const match = /^(\d+(?:\.\d+)?)\s*(?:\/|:)\s*(\d+(?:\.\d+)?)$/.exec(String(value || '').trim());
  if (!match) return null;
  const ratio = Number(match[1]) / Number(match[2]);
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}

function RichImage({ node, availableWidth, imageKey }) {
  const [naturalAspectRatio, setNaturalAspectRatio] = useState(null);
  const { src, alt, width: attributeWidth, height: attributeHeight } = node.attributes || {};
  if (!src || availableWidth <= 0) return null;

  const savedDisplayWidth = parseImageDimension(node.attributes?.displayWidth, availableWidth);
  const requestedWidth = savedDisplayWidth
    ?? (String(node.style.width || '').trim().endsWith('%')
      ? availableWidth
      : parseImageDimension(node.style.width, availableWidth))
    ?? parseImageDimension(attributeWidth, availableWidth)
    ?? availableWidth;
  const width = Math.max(1, Math.min(availableWidth, requestedWidth));
  const explicitHeight = parseImageDimension(node.style.height, availableWidth)
    ?? parseImageDimension(attributeHeight, availableWidth);
  const ratio = parseAspectRatio(node.style.aspectRatio)
    ?? (explicitHeight ? width / explicitHeight : naturalAspectRatio)
    ?? 1.5;
  const marginLeft = node.style.marginLeft;
  const marginRight = node.style.marginRight;
  const hasExplicitAlignment = marginLeft !== undefined || marginRight !== undefined;
  const alignSelf = marginLeft === 'auto' && marginRight === 'auto'
    ? 'center'
    : marginLeft === 'auto'
      ? 'flex-end'
      : hasExplicitAlignment
        ? 'flex-start'
        : 'center';
  const borderRadius = parseImageDimension(node.style.borderRadius, availableWidth);

  return (
    <Image
      key={imageKey}
      source={{ uri: src }}
      accessibilityLabel={alt || 'Question image'}
      resizeMode={node.style.objectFit === 'cover' ? 'cover' : 'contain'}
      onLoad={({ nativeEvent }) => {
        const source = nativeEvent?.source;
        if (source?.width > 0 && source?.height > 0) {
          setNaturalAspectRatio(source.width / source.height);
        }
      }}
      style={{
        width,
        height: explicitHeight || width / ratio,
        alignSelf,
        marginTop: 8,
        marginBottom: 8,
        borderRadius: borderRadius || 0,
      }}
    />
  );
}

function isParagraphNode(node) {
  return node.type !== 'text' && (node.tag === 'div' || node.tag === 'p');
}

function isInlineFlowNode(node) {
  if (node.type === 'text') return true;
  if (node.tag === 'img' || node.tag === 'table' || node.tag === 'ul' || node.tag === 'ol' || node.tag === 'li') {
    return false;
  }
  return node.children.every(isInlineFlowNode);
}

function needsParagraphSpace(previous, current) {
  if (!isParagraphNode(previous) || !isParagraphNode(current)) return false;
  const previousText = textContent(previous);
  const currentText = textContent(current);
  const nextText = currentText.trimStart();
  return Boolean(
    previousText.trim() &&
    nextText &&
    !/\s$/.test(previousText) &&
    !/^\s/.test(currentText) &&
    !/^[,.;:!?%)\]}]/.test(nextText),
  );
}

function renderFlowNode(node, key) {
  if (node.type === 'text') return node.value;
  if (node.tag === 'br') return '\n';
  if (node.tag === 'img' || node.tag === 'hr') return null;
  return (
    <Text key={key} style={node.style}>
      {renderFlowChildren(node.children, key)}
    </Text>
  );
}

function renderFlowChildren(nodes, key) {
  return nodes.flatMap((node, index) => [
    index > 0 && needsParagraphSpace(nodes[index - 1], node) ? ' ' : null,
    renderFlowNode(node, `${key}-${index}`),
  ]);
}

function containsBlockContent(node) {
  if (node.type === 'text') return false;
  return BLOCK_TAGS.has(node.tag) ||
    node.tag === 'table' ||
    node.tag === 'img' ||
    node.children.some(containsBlockContent);
}

function ExplanationTable({ table }) {
  if (!table.headers.length) return null;
  const columnCount = Math.max(
    table.headers.length,
    ...table.rows.map((row) => row.length),
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tableScroll}>
      <View style={styles.table}>
        <View style={[styles.tableRow, styles.tableHeader]}>
          {table.headers.map((header, index) => (
            <Text key={`${index}-${header}`} style={[styles.tableCell, styles.tableHeaderText]}>
              {header}
            </Text>
          ))}
        </View>
        {table.rows.map((row, rowIndex) => (
          <View
            key={`row-${rowIndex}`}
            style={[styles.tableRow, rowIndex === table.rows.length - 1 && styles.tableLastRow]}
          >
            {Array.from({ length: columnCount }, (_value, cellIndex) => (
              <Text key={`cell-${cellIndex}`} style={styles.tableCell}>
                {row[cellIndex] || ''}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function renderInlineFlow(nodes, textStyle, availableWidth) {
  const rendered = [];
  let flowNodes = [];

  function flushFlow() {
    if (!flowNodes.length) return;
    const key = `flow-${rendered.length}`;
    rendered.push(
      <Text key={key} style={[styles.paragraph, textStyle]}>
        {renderFlowChildren(flowNodes, key)}
      </Text>,
    );
    flowNodes = [];
  }

  nodes.forEach((node, index) => {
    if (node.type === 'text' && !node.value.trim()) return;
    if (isInlineFlowNode(node)) {
      flowNodes.push(node);
      return;
    }
    flushFlow();
    rendered.push(renderBlock(node, `block-${index}`, textStyle, availableWidth));
  });
  flushFlow();
  return rendered;
}

function renderBlock(node, key, textStyle, availableWidth) {
  if (node.type === 'text') {
    return node.value.trim() ? (
      <Text key={key} style={[styles.paragraph, textStyle]}>{node.value}</Text>
    ) : null;
  }
  if (node.tag === 'table') {
    return <ExplanationTable key={key} table={getTableData(node)} />;
  }
  if (node.tag === 'img') {
    return <RichImage key={key} node={node} availableWidth={availableWidth} imageKey={key} />;
  }
  if (node.tag === 'hr') return null;

  if (node.tag === 'ul' || node.tag === 'ol') {
    const items = node.children.filter((child) => child.tag === 'li');
    return (
      <View key={key} style={styles.list}>
        {items.map((item, index) => (
          <View key={`${key}-${index}`} style={styles.listItem}>
            <Text style={styles.listMarker}>{node.tag === 'ol' ? `${index + 1}.` : '•'}</Text>
            <Text style={[styles.paragraph, textStyle, styles.listText, item.style]}>
              {item.children.map((child, childIndex) => renderInline(child, `${key}-${index}-${childIndex}`))}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  if (node.children.some(containsBlockContent)) {
    return (
      <View key={key} style={styles.block}>
        {node.children.map((child, index) => renderBlock(child, `${key}-${index}`, textStyle, availableWidth))}
      </View>
    );
  }
  return (
    <Text key={key} style={[styles.paragraph, textStyle, node.style]}>
      {node.children.map((child, index) => renderInline(child, `${key}-${index}`))}
    </Text>
  );
}

function RichExplanation({ html, fallback, textStyle, inlineBlocks = false }) {
  const nodes = useMemo(() => parseHtml(html), [html]);
  const [contentWidth, setContentWidth] = useState(0);
  if (!nodes.length) {
    return fallback ? <Text style={[styles.paragraph, textStyle]}>{fallback}</Text> : null;
  }
  return (
    <View
      style={styles.content}
      onLayout={({ nativeEvent }) => {
        const nextWidth = nativeEvent.layout.width;
        setContentWidth((currentWidth) => (currentWidth === nextWidth ? currentWidth : nextWidth));
      }}
    >
      {inlineBlocks
        ? renderInlineFlow(nodes, textStyle, contentWidth)
        : nodes.map((node, index) => renderBlock(node, `explanation-${index}`, textStyle, contentWidth))}
    </View>
  );
}

export default memo(RichExplanation);

const styles = StyleSheet.create({
  content: {
    width: '100%',
    gap: 5,
  },
  block: {
    gap: 5,
  },
  paragraph: {
    color: '#25316F',
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.fontFamily.regular,
  },
  list: {
    gap: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  listMarker: {
    color: '#25316F',
    fontSize: 15,
    lineHeight: 23,
    fontFamily: typography.fontFamily.semiBold,
  },
  listText: {
    flex: 1,
  },
  tableScroll: {
    marginTop: 8,
  },
  table: {
    minWidth: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(16,22,107,0.16)',
    borderRadius: 12,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(16,22,107,0.12)',
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  tableHeader: {
    backgroundColor: 'rgba(0,201,232,0.16)',
  },
  tableLastRow: {
    borderBottomWidth: 0,
  },
  tableCell: {
    flex: 1,
    minWidth: 90,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#25316F',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.fontFamily.regular,
  },
  tableHeaderText: {
    fontFamily: typography.fontFamily.semiBold,
  },
});
