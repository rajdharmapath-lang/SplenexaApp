import { ScrollView, StyleSheet, View } from 'react-native';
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
    if (pixels >= 8 && pixels <= 40) style.fontSize = pixels;
  }
  return style;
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
        value: decodeEntities(token),
      });
      return;
    }

    const tag = opening[1].toLowerCase();
    const attributes = opening[2];
    const styleAttribute = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    const colorAttribute = /\bcolor\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    const backgroundAttribute = /\bbgcolor\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    const nodeStyle = parseInlineStyle(styleAttribute?.[1] || styleAttribute?.[2] || styleAttribute?.[3]);
    const colorValue = colorAttribute?.[1] || colorAttribute?.[2] || colorAttribute?.[3];
    const backgroundValue = backgroundAttribute?.[1] || backgroundAttribute?.[2] || backgroundAttribute?.[3];
    if (colorValue && !nodeStyle.color && isColor(colorValue)) {
      nodeStyle.color = colorValue;
    }
    if (backgroundValue && !nodeStyle.backgroundColor && isColor(backgroundValue)) {
      nodeStyle.backgroundColor = backgroundValue;
    }
    const node = { tag, style: nodeStyle, children: [] };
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

function isParagraphNode(node) {
  return node.type !== 'text' && (node.tag === 'div' || node.tag === 'p');
}

function isInlineFlowNode(node) {
  if (node.type === 'text') return true;
  if (node.tag === 'table' || node.tag === 'ul' || node.tag === 'ol' || node.tag === 'li') {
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

function renderInlineFlow(nodes, textStyle) {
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
    rendered.push(renderBlock(node, `block-${index}`, textStyle));
  });
  flushFlow();
  return rendered;
}

function renderBlock(node, key, textStyle) {
  if (node.type === 'text') {
    return node.value.trim() ? (
      <Text key={key} style={[styles.paragraph, textStyle]}>{node.value}</Text>
    ) : null;
  }
  if (node.tag === 'table') {
    return <ExplanationTable key={key} table={getTableData(node)} />;
  }
  if (node.tag === 'img' || node.tag === 'hr') return null;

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

  const containsBlock = node.children.some(
    (child) => child.type !== 'text' && (BLOCK_TAGS.has(child.tag) || child.tag === 'table'),
  );
  if (containsBlock) {
    return (
      <View key={key} style={styles.block}>
        {node.children.map((child, index) => renderBlock(child, `${key}-${index}`, textStyle))}
      </View>
    );
  }
  return (
    <Text key={key} style={[styles.paragraph, textStyle, node.style]}>
      {node.children.map((child, index) => renderInline(child, `${key}-${index}`))}
    </Text>
  );
}

export default function RichExplanation({ html, fallback, textStyle, inlineBlocks = false }) {
  const nodes = parseHtml(html);
  if (!nodes.length) {
    return fallback ? <Text style={[styles.paragraph, textStyle]}>{fallback}</Text> : null;
  }
  return (
    <View style={styles.content}>
      {inlineBlocks
        ? renderInlineFlow(nodes, textStyle)
        : nodes.map((node, index) => renderBlock(node, `explanation-${index}`, textStyle))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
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
