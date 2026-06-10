import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Props {
  content: string;
}

export default function MarkdownMessage({ content }: Props) {
  return (
    <div className="message-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h2>{children}</h2>,
          h2: ({ children }) => <h2>{children}</h2>,
          h3: ({ children }) => <h3>{children}</h3>,
          h4: ({ children }) => <h4>{children}</h4>,
          h5: ({ children }) => <h5>{children}</h5>,
          h6: ({ children }) => <h6>{children}</h6>,
          table: ({ children }) => (
            <div className="md-table-wrap">
              <table>{children}</table>
            </div>
          ),
          a: ({ href, children }) => (
            <a href={sanitizeUrl(href)} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          input: (props) => <input {...props} readOnly />,
          code: ({ inline, className, children, ...props }: any) => (
            inline
              ? <code className={className} {...props}>{children}</code>
              : <pre><code className={className} {...props}>{children}</code></pre>
          ),
          p: ({ children }) => <p>{children}</p>,
        }}
      >
        {normalizeMarkdown(content || '')}
      </ReactMarkdown>
    </div>
  );
}

function sanitizeUrl(url?: string): string {
  if (!url) return '#';
  return /^https?:\/\//i.test(url) ? url : '#';
}

function normalizeMarkdown(input: string): string {
  let text = input.replace(/\r\n/g, '\n');

  // Models often emit section separators inline: "。 --- ### 二、..."
  text = text.replace(/\s*---\s*(#{1,6}\s*)/g, '\n\n---\n\n$1');

  // Recover headings glued to preceding prose. LLMs often produce:
  // "上一段。 ### 💔 一、标题" or "文字 ##### 📍 命宫".
  text = text.replace(/([^\n])\s*(#{1,6})(?=\s|[^#\s])/g, '$1\n\n$2');

  // Also handle CJK punctuation directly followed by heading markers.
  text = text.replace(/([。！？；：])\s*(#{1,6})(?=\s|[^#\s])/g, '$1\n\n$2');

  // GitHub Markdown requires a space after heading markers. Accept "###一、标题".
  text = text.replace(/^(\s{0,3}#{1,6})([^\s#])/gm, '$1 $2');

  // If a model glues a heading and a table header onto one line:
  // "### 一、基础盘面 | 四柱 | 年柱 |" -> heading + table header.
  text = text.replace(/^(#{1,6}\s+[^|\n]+?)\s+(\|.+\|)\s*$/gm, '$1\n\n$2');

  // If one heading is glued after another heading's content, split the later one.
  text = text.replace(/(#{1,6}\s+[^\n#]+?)\s+(#{1,6}\s+)/g, '$1\n\n$2');

  // Split table rows that appear after a heading or prose on the same line.
  text = text.replace(/([^\n])\s+(\|[^|\n]+(\|[^|\n]+){2,}\|)/g, '$1\n$2');

  // Split compact GFM table chunks: header |---|---| data...
  text = text.replace(/(\|[^\n|]+(?:\|[^\n|]+)+\|)\s+(\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?)/g, '$1\n$2');
  text = text.replace(/(\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?)\s+(\|[^\n|]+(?:\|[^\n|]+)+\|)/g, '$1\n$2');

  // If a table separator is glued after prose, put it on its own line.
  text = text.replace(/([^\n])\s+(\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?)$/gm, '$1\n$2');

  // Keep table rows as rows when a model places multiple rows after punctuation.
  text = text.replace(/([。；;])\s+(\|[^|\n]+(\|[^|\n]+)+\|)/g, '$1\n\n$2');

  return text.replace(/\n{3,}/g, '\n\n').trim();
}
