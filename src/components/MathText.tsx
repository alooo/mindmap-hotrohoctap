import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathTextProps {
  text: string;
  className?: string;
}

function unescapeHtmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const html = useMemo(() => {
    if (!text) return '';
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const withDisplay = escaped.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
      try {
        return katex.renderToString(unescapeHtmlEntities(expr).trim(), {
          displayMode: true,
          throwOnError: false,
        });
      } catch {
        return expr;
      }
    });

    return withDisplay.replace(/\$([^$\n]+?)\$/g, (_, expr) => {
      try {
        return katex.renderToString(unescapeHtmlEntities(expr).trim(), {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        return expr;
      }
    });
  }, [text]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
